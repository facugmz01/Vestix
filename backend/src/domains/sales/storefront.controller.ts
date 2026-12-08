import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Query,
  Req,
  UseGuards,
  ForbiddenException,
  BadRequestException,
  HttpCode,
  HttpStatus,
  Logger,
  Patch,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { Request } from 'express';
import { CheckoutOrchestrator } from './checkout.orchestrator';
import { SalesService } from './sales.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { MercadoPagoService } from './mercadopago.service';
import { InventoryService } from '../logistics/inventory.service';
import { StorefrontAuthGuard } from './storefront-auth.guard';
import { StorefrontOptionalAuthGuard } from './storefront-optional-auth.guard';
import { SettingsService } from '../../modules/settings/settings.service';
import { ShippingService } from '../shipping/shipping.service';
import { NotificationTriggersService } from '../notifications/notification-triggers.service';
import { normalizeWhatsAppPhone } from '../notifications/utils/phone.util';
import { resolveStorefrontBaseUrl } from './storefront-url.util';
import * as crypto from 'crypto';
import { StorefrontAnalyticsService } from './storefront-analytics.service';

// Fixed shipping rates
const SHIPPING_RATES = {
  SHIPPING: 3500,
  PICKUP: 0,
} as const;

@Controller('storefront')
export class StorefrontController {
  private readonly logger = new Logger(StorefrontController.name);

  constructor(
    private readonly checkoutOrchestrator: CheckoutOrchestrator,
    private readonly salesService: SalesService,
    private readonly prisma: PrismaService,
    private readonly mercadoPagoService: MercadoPagoService,
    private readonly inventoryService: InventoryService,
    private readonly settingsService: SettingsService,
    private readonly shippingService: ShippingService,
    private readonly notificationTriggers: NotificationTriggersService,
    private readonly storefrontAnalytics: StorefrontAnalyticsService,
  ) {}

  @Post('analytics')
  @HttpCode(HttpStatus.ACCEPTED)
  async recordAnalytics(@Body() dto: any, @Req() req: Request) {
    if (!dto || !['storefront_visit', 'product_view'].includes(dto.type) || typeof dto.visitorId !== 'string' || dto.visitorId.length > 80) {
      return { accepted: false };
    }
    const header = (...names: string[]) => {
      for (const name of names) {
        const value = req.headers[name]?.toString().split(',')[0].trim();
        if (value && value.length <= 120) return value;
      }
      return undefined;
    };
    const userAgent = req.headers['user-agent'] || '';
    const agent = userAgent.toString().toLowerCase();
    const device = /bot|crawler|spider|preview/i.test(agent) ? 'bot' : /mobile|android|iphone|ipad/i.test(agent) ? 'mobile' : 'desktop';
    const rawReferrer = typeof dto.referrer === 'string' ? dto.referrer : '';
    let referrer: string | undefined;
    try { referrer = rawReferrer ? new URL(rawReferrer).hostname.slice(0, 120) : undefined; } catch { referrer = undefined; }
    await this.storefrontAnalytics.record({
      visitorId: dto.visitorId.slice(0, 80),
      type: dto.type,
      productId: dto.type === 'product_view' && typeof dto.productId === 'string' && dto.productId.length <= 80 ? dto.productId : undefined,
      country: header('cf-ipcountry', 'x-vercel-ip-country'),
      region: header('cf-region', 'x-vercel-ip-country-region'),
      city: header('cf-ipcity', 'x-vercel-ip-city'),
      referrer,
      device,
    });
    return { accepted: true };
  }

  /**
   * GET /storefront/manifest.json
   * Returns a dynamic PWA manifest based on the system settings.
   */
  @Get('manifest.json')
  async getManifest() {
    const pwa = await this.settingsService.getPwaSettings();

    return {
      short_name: pwa.appShortName || 'VentaWeb',
      name: pwa.appName || 'VentaWeb - ERP & Tienda',
      description: 'Sistema ERP y Tienda Online',
      icons: [
        {
          src: pwa.iconUrl || '/favicon.svg',
          type: pwa.iconUrl?.endsWith('.png') ? 'image/png' : 'image/svg+xml',
          sizes: '192x192 512x512',
          purpose: 'any maskable'
        }
      ],
      start_url: '/',
      display: 'standalone',
      background_color: pwa.backgroundColor || '#ffffff',
      theme_color: pwa.themeColor || '#3b82f6',
      orientation: 'portrait-primary',
    };
  }

  /**
   * GET /storefront/settings
   * Returns the public configuration for the storefront, including payment and shipping methods.
   */
  @Get('settings')
  async getSettings() {
    const storefront = await this.settingsService.getStorefrontSettings();
    const general = await this.settingsService.getGeneralSettings();
    const pwa = await this.settingsService.getPwaSettings();

    // Fetch allowed payment methods details
    let paymentMethods = [];
    if (storefront.allowedPaymentMethods?.length > 0) {
      paymentMethods = await this.prisma.paymentMethod.findMany({
        where: { id: { in: storefront.allowedPaymentMethods }, isActive: true },
        select: { id: true, name: true, type: true }
      });
    }

    return {
      ...storefront,
      storefrontTheme: 'editorial',
      hidePrices: Boolean(storefront.hidePrices),
      whatsappNumber: storefront.whatsappNumber || storefront.whatsapp || '',
      whatsappMessageTemplate:
        storefront.whatsappMessageTemplate || 'Hola, quiero consultar el precio de {product_name} (SKU: {sku})',
      companyInfo: {
        companyName: general.companyName || '',
        legalName: general.legalName || '',
        taxId: general.taxId || '',
        address: general.address || '',
        city: general.city || '',
        province: general.province || '',
        country: general.country || '',
        phone: general.phone || '',
        email: general.email || '',
        website: general.website || '',
      },
      pwa,
      paymentMethods,
    };
  }

  /**
   * POST /storefront/checkout
   * Creates the order in the ERP (inventory deduction, etc.).
   * Returns the order + a MercadoPago init_point URL for payment.
   */
  @Post('checkout')
  @UseGuards(StorefrontOptionalAuthGuard)
  async checkout(@Body() dto: any, @Req() req: Request) {
    const storefront = await this.settingsService.getStorefrontSettings();
    if (storefront.hidePrices) {
      throw new BadRequestException(
        'El checkout no está disponible en modo catálogo. Por favor realice su consulta vía WhatsApp.',
      );
    }

    // If authenticated via storefront token, use that customer
    const reqUser = (req as any).user;
    let customerId: string | null = reqUser?.customerId || null;

    // If authenticated, optionally enrich profile from checkout data
    if (customerId && dto.customerInfo) {
      const existing = await this.prisma.customer.findUnique({ where: { id: customerId } });
      if (existing) {
        const patch: Record<string, string | null> = {};
        const checkoutName = `${dto.customerInfo.firstName || ''} ${dto.customerInfo.lastName || ''}`.trim();
        if (checkoutName && (!existing.fullName || existing.fullName.startsWith('Cliente +'))) {
          patch.fullName = checkoutName;
        }
        if (dto.customerInfo.email && !existing.email) {
          patch.email = this.normalizeEmail(dto.customerInfo.email);
        }
        if (dto.customerInfo.phone && !existing.phone) {
          patch.phone = this.normalizePhone(dto.customerInfo.phone);
        }
        if (dto.customerInfo.documentNumber && !existing.taxId) {
          patch.taxId = dto.customerInfo.documentNumber.trim() || null;
        }
        if (Object.keys(patch).length > 0) {
          await this.prisma.customer.update({ where: { id: customerId }, data: patch });
        }
      }
    }

    // If no authenticated customer, look up or create by phone/email/taxId (guest checkout)
    if (!customerId && dto.customerInfo) {
      const checkoutEmail = this.normalizeEmail(dto.customerInfo.email || '');
      const checkoutPhone = this.normalizePhone(dto.customerInfo.phone || '');
      const checkoutTaxId = dto.customerInfo.documentNumber?.trim() || null;

      // Prefer email match so a later storefront login with the same email
      // reuses this customer (and "Mis pedidos" finds the order).
      let customer = checkoutEmail
        ? await this.prisma.customer.findFirst({
            where: { email: { equals: checkoutEmail, mode: 'insensitive' } },
            orderBy: { createdAt: 'asc' },
          })
        : null;

      if (!customer && checkoutPhone) {
        const phoneConditions: any[] = [{ phone: checkoutPhone }];
        const digits = String(dto.customerInfo.phone).replace(/\D/g, '');
        if (digits && digits !== checkoutPhone) {
          phoneConditions.push({ phone: digits });
        }
        const byPhone = await this.prisma.customer.findFirst({
          where: { OR: phoneConditions },
          orderBy: { createdAt: 'asc' },
        });
        // Only reuse a phone match when it doesn't belong to a different email.
        // Otherwise a later login with the checkout email would miss these orders.
        const byPhoneEmail = this.normalizeEmail(byPhone?.email || '');
        if (byPhone && (!checkoutEmail || !byPhoneEmail || byPhoneEmail === checkoutEmail)) {
          customer = byPhone;
        }
      }

      if (!customer && checkoutTaxId) {
        const byTaxId = await this.prisma.customer.findFirst({
          where: { taxId: checkoutTaxId },
          orderBy: { createdAt: 'asc' },
        });
        const byTaxEmail = this.normalizeEmail(byTaxId?.email || '');
        if (byTaxId && (!checkoutEmail || !byTaxEmail || byTaxEmail === checkoutEmail)) {
          customer = byTaxId;
        }
      }

      if (!customer) {
        // If we skipped a phone/taxId match because it belongs to another email,
        // do not reuse those unique/shared identifiers on the new guest row.
        let phoneForCreate = checkoutPhone;
        if (phoneForCreate) {
          const phoneOwner = await this.prisma.customer.findFirst({
            where: { phone: phoneForCreate },
            select: { id: true },
          });
          if (phoneOwner) phoneForCreate = null;
        }
        let taxIdForCreate = checkoutTaxId;
        if (taxIdForCreate) {
          const taxOwner = await this.prisma.customer.findFirst({
            where: { taxId: taxIdForCreate },
            select: { id: true },
          });
          if (taxOwner) taxIdForCreate = null;
        }

        customer = await this.prisma.customer.create({
          data: {
            fullName: `${dto.customerInfo.firstName || ''} ${dto.customerInfo.lastName || ''}`.trim() || 'Cliente Web',
            email: checkoutEmail,
            phone: phoneForCreate,
            taxId: taxIdForCreate,
            type: 'INDIVIDUAL',
            source: 'STOREFRONT',
          },
        });
      } else {
        // Enrich profile with checkout data when fields are still empty.
        // Always keep the checkout email when the matched row has none, so
        // OTP login by email can reclaim these guest orders later.
        const patch: Record<string, string | null> = {};
        const checkoutName = `${dto.customerInfo.firstName || ''} ${dto.customerInfo.lastName || ''}`.trim();
        if (checkoutName && (!customer.fullName || customer.fullName.startsWith('Cliente +'))) {
          patch.fullName = checkoutName;
        }
        if (checkoutEmail && !customer.email) patch.email = checkoutEmail;
        else if (checkoutEmail && customer.email && this.normalizeEmail(customer.email) !== customer.email) {
          patch.email = this.normalizeEmail(customer.email);
        }
        if (checkoutPhone && !customer.phone) patch.phone = checkoutPhone;
        if (checkoutTaxId && !customer.taxId) patch.taxId = checkoutTaxId;
        if (customer.source === 'ADMIN' || !customer.source) {
          // leave ADMIN as-is if they already existed in backoffice
        } else if (customer.source !== 'STOREFRONT') {
          patch.source = 'STOREFRONT';
        }
        if (Object.keys(patch).length > 0) {
          customer = await this.prisma.customer.update({
            where: { id: customer.id },
            data: patch,
          });
        }
      }

      customerId = customer.id;
    }

    const branch = await this.prisma.branch.findFirst({ where: { isMain: true } });
    if (!branch) throw new Error('No se encontró la sucursal principal.');
    const warehouse = await this.prisma.warehouse.findFirst({ where: { branchId: branch.id } });

    const shippingMethods = storefront.shippingMethods || [];
    const selectedShipping = shippingMethods.find(m => m.id === dto.shippingInfo?.method);
    const shippingCost = selectedShipping ? selectedShipping.price : 0;
    const shippingMethodLabel = selectedShipping ? selectedShipping.type : 'PICKUP';

    const paymentMethodId = dto.paymentMethod; // It should be the ID of the PaymentMethod now
    const selectedPaymentMethod = await this.prisma.paymentMethod.findUnique({ where: { id: paymentMethodId } });

    if (!selectedPaymentMethod) {
      throw new Error('Método de pago no válido.');
    }

    if (MercadoPagoService.isMercadoPagoPaymentMethod(selectedPaymentMethod.type)) {
      await this.mercadoPagoService.ensureConfigured();
    }

    const orderId = dto.id || crypto.randomUUID();

    // Record the order in the ERP (status: PENDING_PAYMENT).
    // E-commerce never auto-requests ARCA; admin emits later from backoffice.
    const saleOrderDto = {
      id: orderId,
      branchId: branch.id,
      warehouseId: warehouse?.id || null,
      source: 'ECOMMERCE' as any,
      customerId,
      paymentMethod: selectedPaymentMethod.type as any, // CASH | CREDIT_CARD | BANK_TRANSFER
      paymentAccountId: null,
      status: 'PENDING_PAYMENT',
      issueInvoice: false,
      lines: dto.cartLines.map((l: any) => ({
        variantId: l.variantId,
        quantity: l.quantity,
        unitPriceOverride: l.price,
      })),
    };

    const order = await this.checkoutOrchestrator.processCheckout(saleOrderDto);

    const customerName = dto.customerInfo
      ? `${dto.customerInfo.firstName || ''} ${dto.customerInfo.lastName || ''}`.trim() || 'Cliente Web'
      : 'Cliente Web';

    await this.shippingService.persistCheckoutShipping(orderId, {
      shippingCost,
      shippingMethodId: dto.shippingInfo?.method,
      shippingMethodName: selectedShipping?.name,
      shippingType: selectedShipping?.type || shippingMethodLabel,
      customerName,
      customerPhone: dto.customerInfo?.phone,
      address: dto.shippingInfo?.address,
      city: dto.shippingInfo?.city,
      state: dto.shippingInfo?.state,
      zipCode: dto.shippingInfo?.zipCode,
    });

    const updatedOrder = await this.salesService.getOrderById(orderId);

    // Checkout Pro via Mercado Pago for online card/wallet payments
    if (MercadoPagoService.isMercadoPagoPaymentMethod(selectedPaymentMethod.type)) {
      const storeBase = resolveStorefrontBaseUrl(req);

      const { initPoint, preferenceId } = await this.mercadoPagoService.createPreference({
        externalReference: orderId,
        items: dto.cartLines.map((l: any) => ({
          id: l.variantId,
          title: l.name || `Producto (${l.variantId.slice(0, 8)})`,
          quantity: l.quantity,
          unit_price: l.price,
        })),
        payer: dto.customerInfo ? {
          name: `${dto.customerInfo.firstName || ''} ${dto.customerInfo.lastName || ''}`.trim(),
          email: dto.customerInfo.email,
        } : undefined,
        shippingCost,
        backUrls: {
          success: `${storeBase}/checkout/success?orderId=${orderId}`,
          failure: `${storeBase}/checkout/failure?orderId=${orderId}`,
          pending: `${storeBase}/checkout/pending?orderId=${orderId}`,
        },
      });

      return {
        ...updatedOrder,
        payment: {
          method: 'MERCADOPAGO',
          initPoint,
          preferenceId,
          shippingCost,
          shippingMethod: shippingMethodLabel,
        },
      };
    }

    // For non-MP payments (CASH, BANK_TRANSFER, etc.)
    void this.notificationTriggers.onSaleCompleted(orderId);

    const bankTransfer =
      selectedPaymentMethod.type === 'BANK_TRANSFER'
        ? {
            transferCbu: storefront.transferCbu || '',
            transferAlias: storefront.transferAlias || '',
            transferHolderName: storefront.transferHolderName || '',
            transferBankName: storefront.transferBankName || '',
          }
        : undefined;

    return {
      ...updatedOrder,
      payment: {
        method: selectedPaymentMethod.type,
        shippingCost,
        shippingMethod: shippingMethodLabel,
        ...(bankTransfer ? { bankTransfer } : {}),
      },
    };
  }

  /**
   * GET /storefront/my-orders
   * Protected — filters by authenticated customer.
   */
  @Get('my-orders')
  @UseGuards(StorefrontAuthGuard)
  async getMyOrders(
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
    @Req() req: Request,
  ) {
    const reqUser = (req as any).user;
    const customerId = reqUser.customerId;

    const pageNum = parseInt(page) || 1;
    const sizeNum = parseInt(pageSize) || 15;
    const skip = (pageNum - 1) * sizeNum;

    const [data, total] = await Promise.all([
      this.prisma.saleOrder.findMany({
        where: { source: 'ECOMMERCE', customerId },
        skip,
        take: sizeNum,
        orderBy: { createdAt: 'desc' },
        include: {
          lines: true,
          customer: true,
          shippingAddress: true,
          fulfillment: { include: { delivery: true } },
        },
      }),
      this.prisma.saleOrder.count({
        where: { source: 'ECOMMERCE', customerId },
      }),
    ]);

    return {
      data: data.map(order => ({
        ...order,
        customerName: order.customer?.fullName || 'Consumidor Final',
        trackingStatus: this.shippingService.resolveStorefrontStatus(
          order.status,
          order.fulfillment?.status,
        ),
        trackingNumber: order.fulfillment?.trackingNumber,
        courierName: order.fulfillment?.courierName,
        dispatchedAt: order.fulfillment?.delivery?.dispatchedAt,
      })),
      total,
      page: pageNum,
      pageSize: sizeNum,
    };
  }

  /**
   * GET /storefront/my-orders/:id
   * Protected — validates ownership.
   */
  @Get('my-orders/:id')
  @UseGuards(StorefrontAuthGuard)
  async getMyOrder(@Param('id') id: string, @Req() req: Request) {
    const reqUser = (req as any).user;
    const customerId = reqUser.customerId;

    const order = await this.salesService.getOrderById(id);
    if (!order) throw new ForbiddenException('Pedido no encontrado.');
    if (order.customerId !== customerId) {
      throw new ForbiddenException('No tenés permiso para ver este pedido.');
    }

    const fullOrder = await this.prisma.saleOrder.findUnique({
      where: { id: order.id },
      include: {
        lines: true,
        customer: true,
        shippingAddress: true,
        fulfillment: { include: { delivery: true } },
      },
    });

    return {
      ...fullOrder,
      customerName: fullOrder?.customer?.fullName || 'Consumidor Final',
      trackingStatus: this.shippingService.resolveStorefrontStatus(
        fullOrder?.status,
        fullOrder?.fulfillment?.status,
      ),
    };
  }

  /**
   * POST /storefront/webhooks/mercadopago
   * Receives payment status notifications from MercadoPago.
   * Updates the order status from PENDING_PAYMENT to COMPLETED or CANCELLED.
   */
  @Post('webhooks/mercadopago')
  @HttpCode(HttpStatus.OK)
  async mercadoPagoWebhook(@Body() body: any, @Req() req: Request) {
    this.logger.log(`[MercadoPago Webhook] Received: ${JSON.stringify(body)}`);

    const type = body?.type || body?.action;
    const resourceId = body?.data?.id || body?.resource;

    if (!type || !resourceId) {
      return { received: true };
    }

    // Verify webhook signature if MP_WEBHOOK_SECRET is set
    const signatureResult = await this.mercadoPagoService.verifyWebhookSignature(
      req.headers as Record<string, string | string[] | undefined>,
      resourceId,
    );

    if (!signatureResult.valid) {
      this.logger.warn(`[MercadoPago Webhook] ${signatureResult.error}`);
      return { received: false, error: signatureResult.error };
    }

    // Only process payment events
    if (type === 'payment' || type === 'payment.updated') {
      try {
        // Fetch payment details from MercadoPago
        const payment = await this.mercadoPagoService.fetchPayment(resourceId);
        if (!payment) {
          this.logger.warn('[MercadoPago Webhook] No access token or payment fetch failed');
          return { received: true };
        }
        const orderId = payment.external_reference;
        const status = payment.status; // approved, pending, rejected, etc.

        if (!orderId) {
          this.logger.warn('[MercadoPago Webhook] No external_reference in payment');
          return { received: true };
        }

        this.logger.log(`[MercadoPago Webhook] Payment ${resourceId} → Order ${orderId} → Status: ${status}`);

        // Map MercadoPago status to ERP order status
        if (status === 'approved') {
          const order = await this.prisma.saleOrder.findUnique({
            where: { id: orderId },
          });

          if (order && order.status === 'PENDING_PAYMENT') {
            await this.checkoutOrchestrator.confirmPayment(orderId, String(resourceId));

            if (order.source === 'ECOMMERCE') {
              await this.shippingService.markFulfillmentPaid(orderId);
              // Notify customer that their e-commerce payment was confirmed
              void this.notificationTriggers.onStorefrontPaymentConfirmed(orderId);
            }

            this.logger.log(`[MercadoPago Webhook] ✓ Order ${orderId} confirmed and customer notified.`);
          }
        } else if (status === 'rejected' || status === 'cancelled') {
          const order = await this.prisma.saleOrder.findUnique({
            where: { id: orderId },
          });

          if (order && order.status === 'PENDING_PAYMENT') {
            await this.checkoutOrchestrator.cancelOrder(orderId);
            this.logger.log(`[MercadoPago Webhook] ✗ Order ${orderId} marked as CANCELLED and reservations released.`);
          }
        }
      } catch (err: any) {
        this.logger.error(`[MercadoPago Webhook] Error processing payment: ${err.message}`);
      }
    }

    return { received: true };
  }

  /**
   * PATCH /storefront/orders/:id/payment-receipt
   * Allows a customer to upload a bank transfer receipt image/PDF.
   * The order must belong to the authenticated customer OR be identifiable by orderId (for guest orders).
   */
  @Patch('orders/:id/payment-receipt')
  @UseInterceptors(
    FileInterceptor('receipt', {
      storage: diskStorage({
        destination: './uploads/receipts',
        filename: (_req, file, cb) => {
          const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `receipt-${unique}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (_req, file, cb) => {
        const allowed = /\/(jpg|jpeg|png|webp|pdf)$/;
        if (!file.mimetype.match(allowed)) {
          return cb(new Error('Solo se permiten imágenes o PDF') as any, false);
        }
        cb(null, true);
      },
    }),
  )
  async uploadPaymentReceipt(
    @Param('id') orderId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { buyerTaxId?: string; notes?: string },
    @Req() req: Request,
  ) {
    if (!file) throw new Error('No se adjuntó ningún archivo.');

    const order = await this.prisma.saleOrder.findUnique({ where: { id: orderId } });
    if (!order) throw new Error('Pedido no encontrado.');

    const receiptUrl = `/uploads/receipts/${file.filename}`;

    await this.prisma.saleOrder.update({
      where: { id: orderId },
      data: {
        paymentReceiptUrl: receiptUrl,
        ...(body.notes ? { paymentReceiptNotes: body.notes } : {}),
        ...(body.buyerTaxId ? { payerTaxId: body.buyerTaxId } : {}),
      } as any,
    });

    // Notify store admin about the new receipt
    void this.notificationTriggers.onBankTransferReceiptUploaded(orderId);

    return { success: true, receiptUrl };
  }

  private normalizeEmail(raw: string): string | null {
    const email = raw.trim().toLowerCase();
    if (!email || !email.includes('@') || !email.includes('.')) return null;
    return email;
  }

  private normalizePhone(raw: string): string | null {
    return normalizeWhatsAppPhone(raw);
  }
}
