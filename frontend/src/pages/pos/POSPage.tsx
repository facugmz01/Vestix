import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { posApi } from '@/api/pos.api';
import { treasuryApi } from '@/api/treasury.api';
import { queryKeys } from '@/api/queryKeys';
import { useAuthStore } from '@/store/auth.store';

import { usePosStore } from '@/features/pos/store/usePosStore';
import { useInterfaceStore } from '@/store/interface.store';
import { usePosCheckout } from '@/features/pos/hooks/usePosCheckout';
import { usePosOffline } from '@/features/pos/hooks/usePosOffline';
import type { PosCatalogFilters } from '@/features/pos/hooks/usePosOffline';
import { priceListsApi } from '@/api/priceLists.api';
import { useDexieSync } from '@/hooks/useDexieSync';
import { useSyncEngine } from '@/hooks/useSyncEngine';
import { useOfflineQueueStore } from '@/store/offlineQueue.store';
import { usePosKeyboard } from '@/features/pos/hooks/usePosKeyboard';

import styles from './POSPage.module.css';
import { POSHeader } from '@/features/pos/components/POSHeader';
import { POSProductGrid } from '@/features/pos/components/POSProductGrid';
import { POSCart } from '@/features/pos/components/POSCart';
import { POSModals } from '@/features/pos/components/POSModals';
import { PosVariantPickerModal } from '@/features/pos/components/PosVariantPickerModal';
import { PosShiftSalesDrawer } from '@/features/pos/components/PosShiftSalesDrawer';

import type { PosPaymentMethodId } from '@/features/pos/constants/posPaymentMethods';
import { computePosAmountDue } from '@/features/pos/utils/posRedemption';
import { loyaltyApi } from '@/api/loyalty.api';
import { settingsApi } from '@/api/settings.api';
import { ShoppingBag, ShoppingCart } from 'lucide-react';
import type { ProductVariant } from '@/types';

export default function POSPage() {
  const interfaceVersion = useInterfaceStore(state => state.version);
  const isRedesign = interfaceVersion === 'redesign';
  useEffect(() => {
    const root = document.documentElement;
    if (isRedesign) root.dataset.posInterface = 'redesign';
    else delete root.dataset.posInterface;
    return () => { delete root.dataset.posInterface; };
  }, [isRedesign]);
  const { user } = useAuthStore();
  const currentBranchId = user?.branchId || '';
  const location = useLocation();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const cart = usePosStore(state => state.cart);
  const giftCardAmount = usePosStore(state => state.giftCardAmount);
  const loyaltyPointsToRedeem = usePosStore(state => state.loyaltyPointsToRedeem);

  const { data: loyaltySettings } = useQuery({
    queryKey: queryKeys.loyalty.settings(),
    queryFn: () => loyaltyApi.getSettings(),
  });

  const { data: systemSettings } = useQuery({
    queryKey: queryKeys.settings.get(),
    queryFn: () => settingsApi.getSettings(),
    staleTime: 300_000,
  });

  const cartDiscountPct = usePosStore(state => state.cartDiscountPct);
  const selectedCustomerId = usePosStore(state => state.selectedCustomerId);
  const suspendedSales = usePosStore(state => state.suspendedSales);
  const favoriteVariantIds = usePosStore(state => state.favoriteVariantIds);
  const lastSaleSnapshot = usePosStore(state => state.lastSaleSnapshot);
  const shiftSalesDrawerOpen = usePosStore(state => state.shiftSalesDrawerOpen);
  const setPaymentModalOpen = usePosStore(s => s.setPaymentModalOpen);
  const setQrModalOpen = usePosStore(s => s.setQrModalOpen);
  const setShiftSalesDrawerOpen = usePosStore(s => s.setShiftSalesDrawerOpen);
  const addVariantWithRecent = usePosStore(s => s.addVariantWithRecent);
  const duplicateLastSale = usePosStore(s => s.duplicateLastSale);
  const resumeSale = usePosStore(s => s.resumeSale);

  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethodId>('CASH');
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const [issueInvoice, setIssueInvoice] = useState(false);
  const [variantPickerOpen, setVariantPickerOpen] = useState(false);
  const [variantPickerOptions, setVariantPickerOptions] = useState<ProductVariant[]>([]);
  const [catalogFilters, setCatalogFilters] = useState<PosCatalogFilters>({});
  const [mobilePanel, setMobilePanel] = useState<'catalog' | 'cart'>('catalog');

  const { data: priceListsData } = useQuery({
    queryKey: ['pos', 'price-lists'],
    queryFn: () => priceListsApi.getPriceLists({ pageSize: 100, isActive: true }),
    staleTime: 300_000,
    placeholderData: previous => previous,
  });

  useEffect(() => {
    if (systemSettings?.invoicing?.autoIssueOnSale !== undefined) {
      setIssueInvoice(Boolean(systemSettings.invoicing.autoIssueOnSale));
    }
  }, [systemSettings]);

  const {
    isOnline,
    isCatalogSyncing,
    lastCatalogSync,
    catalogCount,
    forceCatalogSync,
  } = useDexieSync(currentBranchId);

  const { forceSync } = useSyncEngine();
  const queueSyncing = useOfflineQueueStore(s => s.operations.some(o => o.status === 'SYNCING'));
  const isSyncing = isCatalogSyncing || queueSyncing;

  const {
    gridProducts,
    searchResults,
    lookupBarcode,
    invalidateCatalogQueries,
  } = usePosOffline(currentBranchId, selectedCustomerId, search, catalogFilters);

  const handleForceCatalogSync = useCallback(async (full?: boolean) => {
    const result = await forceCatalogSync(full);
    await invalidateCatalogQueries();
    return result;
  }, [forceCatalogSync, invalidateCatalogQueries]);

  // After background Dexie sync finishes, refresh the grid so an empty API
  // browse can fall back to the local catalog cache.
  useEffect(() => {
    if (catalogCount > 0 && !isCatalogSyncing) {
      void invalidateCatalogQueries();
    }
  }, [catalogCount, isCatalogSyncing, invalidateCatalogQueries]);

  const { data: activeShift, isLoading: isShiftLoading } = useQuery({
    queryKey: ['shifts', 'active'],
    queryFn: () => treasuryApi.getActiveShift(),
  });

  const { data: registersData } = useQuery({
    queryKey: queryKeys.pos.registers(currentBranchId),
    queryFn: () => posApi.getAvailableRegisters(currentBranchId),
    enabled: !isShiftLoading && !activeShift,
  });

  const { data: cartCalculation } = useQuery({
    queryKey: ['pos', 'calculate', cart, cartDiscountPct, selectedCustomerId],
    queryFn: () => posApi.calculateCart({
      lines: cart.map(i => ({
        variantId: i.variant.id,
        quantity: i.qty,
        discountPct: i.discountPct,
      })),
      cartDiscountPct,
      customerId: selectedCustomerId || undefined,
    }),
    enabled: cart.length > 0 && isOnline,
    staleTime: 5_000,
  });

  useEffect(() => {
    const loadCartId = (location.state as { loadCartId?: string } | null)?.loadCartId;
    if (!loadCartId) return;

    const suspended = suspendedSales.find(s => s.id === loadCartId);
    if (suspended) {
      resumeSale(suspended.id);
      toast.success('Venta suspendida retomada');
    } else {
      lookupBarcode(loadCartId)
        .then(results => {
          if (results?.length === 1) {
            addVariantWithRecent(results[0]);
            toast.success('Producto agregado al carrito');
          } else if (results && results.length > 1) {
            setVariantPickerOptions(results);
            setVariantPickerOpen(true);
          } else {
            toast.error('No se encontró el producto o venta');
          }
        })
        .catch(() => toast.error('Error al cargar desde escáner'));
    }

    navigate('/pos', { replace: true, state: {} });
  }, [location.state]);

  const globalDiscountType = usePosStore(s => s.globalDiscountType);
  const globalDiscountValue = usePosStore(s => s.globalDiscountValue);

  const totalItems = cart.reduce((acc, item) => acc + item.qty, 0);
  const clientSubtotal = cart.reduce((acc, item) => {
    const base = item.customUnitPrice ?? item.variant.basePrice;
    return acc + (base * item.qty);
  }, 0);

  const clientLineDiscounts = cart.reduce((acc, item) => {
    const base = item.customUnitPrice ?? item.variant.basePrice;
    const gross = base * item.qty;
    if (item.discountType === 'FIXED') {
      return acc + Math.min(gross, item.discountValue || 0);
    }
    const pct = item.discountType === 'PERCENTAGE' ? (item.discountValue || 0) : (item.discountPct || 0);
    return acc + (gross * (pct / 100));
  }, 0);

  const clientTotalAfterLines = Math.max(0, clientSubtotal - clientLineDiscounts);
  let clientGlobalDiscount = 0;
  if (globalDiscountType === 'FIXED') {
    clientGlobalDiscount = Math.min(clientTotalAfterLines, globalDiscountValue || 0);
  } else {
    const pct = globalDiscountValue || cartDiscountPct || 0;
    clientGlobalDiscount = clientTotalAfterLines * (pct / 100);
  }

  const subtotal = clientSubtotal;
  const lineDiscounts = clientLineDiscounts;
  const globalDiscount = clientGlobalDiscount;
  const grandTotal = Math.max(0, clientTotalAfterLines - clientGlobalDiscount);
  const loyaltyDiscount = loyaltyPointsToRedeem * (loyaltySettings?.redeemValuePerPoint ?? 1);
  const amountDue = computePosAmountDue(
    grandTotal,
    giftCardAmount,
    loyaltyPointsToRedeem,
    loyaltySettings?.redeemValuePerPoint ?? 1,
  );
  const appliedPromotions = cartCalculation?.appliedPromotions;

  const checkoutMutation = usePosCheckout(activeShift, currentBranchId);

  const handleCheckoutPayment = useCallback(async (method: PosPaymentMethodId) => {
    if (cart.length === 0) return;
    setPaymentMethod(method);
    usePosStore.getState().setPaymentSplits([]);
    usePosStore.getState().setPaymentReference('');

    if (method === 'QR_MERCADOPAGO') {
      if (!isOnline) {
        toast.error('QR Mercado Pago requiere conexión a internet');
        return;
      }
      setQrModalOpen(true);
      setIsGeneratingQr(true);
      try {
        const res = await posApi.generateQrOrder(amountDue, 'Cobro Vestix POS');
        usePosStore.getState().setQrModalOpen(true, res.qrData, res.orderId);
      } catch {
        toast.error('Error al generar QR de cobro');
        usePosStore.getState().setQrModalOpen(true, null);
      } finally {
        setIsGeneratingQr(false);
      }
    } else if (method === 'MULTIPLE') {
      usePosStore.getState().setMixedPaymentModalOpen(true);
    } else {
      setPaymentModalOpen(true);
    }
  }, [cart.length, amountDue, isOnline, setPaymentModalOpen, setQrModalOpen]);

  const handleSearchEnter = useCallback(() => {
    if (!searchResults || searchResults.length === 0) return;
    if (searchResults.length === 1) {
      addVariantWithRecent(searchResults[0]);
      setSearch('');
      toast.success('Producto agregado');
    } else {
      setVariantPickerOptions(searchResults);
      setVariantPickerOpen(true);
    }
  }, [searchResults, addVariantWithRecent]);

  const handleFavoriteSlot = useCallback((index: number) => {
    const variantId = favoriteVariantIds[index];
    if (!variantId || !gridProducts) return;
    const variant = gridProducts.find(p => p.id === variantId);
    if (variant) {
      addVariantWithRecent(variant);
      toast.success('Favorito agregado');
    }
  }, [favoriteVariantIds, gridProducts, addVariantWithRecent]);

  const handleDuplicateLastSale = useCallback(() => {
    if (duplicateLastSale()) {
      toast.success('Última venta duplicada en el carrito');
    } else {
      toast.error('No hay venta anterior para duplicar');
    }
  }, [duplicateLastSale]);

  usePosKeyboard({
    onFocusSearch: () => searchInputRef.current?.focus(),
    onQuickCash: () => {
      if (cart.length > 0) handleCheckoutPayment('CASH');
    },
    onDuplicateLastSale: handleDuplicateLastSale,
    onFavoriteSlot: handleFavoriteSlot,
    onEscape: () => setSearch(''),
  });

  const handleConfirmCheckout = (
    status: 'CONFIRMED' | 'QUOTATION',
    fiscalOptions?: {
      invoiceType?: string;
      fiscalCustomerData?: {
        taxId?: string;
        docType?: 'CUIT' | 'CUIL' | 'DNI';
        businessName?: string;
        taxCondition?: string;
        fiscalAddress?: string;
      };
    },
  ) => {
    checkoutMutation.mutate({
      status,
      grandTotal,
      amountDue,
      subtotal,
      cartDiscountTotal: Math.max(0, globalDiscount),
      paymentMethod,
      issueInvoice,
      invoiceType: fiscalOptions?.invoiceType,
      fiscalCustomerData: fiscalOptions?.fiscalCustomerData,
    });
  };

  if (isShiftLoading) {
    return <div className={styles.loadingState}>Cargando estado de caja...</div>;
  }

  return (
    <div className={styles.layout} data-interface={isRedesign ? 'redesign' : 'classic'}>
      <POSHeader
        redesign={isRedesign}
        branchId={currentBranchId}
        isOnline={isOnline}
        isSyncing={isSyncing}
        lastCatalogSync={lastCatalogSync}
        catalogCount={catalogCount}
        onForceSync={async () => { await forceSync(); }}
        onForceCatalogSync={handleForceCatalogSync}
        search={search}
        setSearch={setSearch}
        searchInputRef={searchInputRef}
        onSearchEnter={handleSearchEnter}
        onDuplicateLastSale={handleDuplicateLastSale}
        hasLastSale={!!lastSaleSnapshot?.cart.length}
      />

      <div className={styles.main} data-mobile-panel={mobilePanel}>
        <div className={styles.mobilePosTabs} role="group" aria-label="Vista del punto de venta">
          <button type="button" aria-pressed={mobilePanel === 'catalog'} className={mobilePanel === 'catalog' ? styles.mobilePosTabActive : ''} onClick={() => setMobilePanel('catalog')}>
            <ShoppingBag size={17} /> Productos
          </button>
          <button type="button" aria-pressed={mobilePanel === 'cart'} className={mobilePanel === 'cart' ? styles.mobilePosTabActive : ''} onClick={() => setMobilePanel('cart')}>
            <ShoppingCart size={17} /> Venta <span className={styles.mobileCartCount}>{totalItems}</span>
          </button>
        </div>
        <POSProductGrid
          redesign={isRedesign}
          shiftOpen={!!activeShift}
          products={gridProducts}
          searchResults={searchResults}
          search={search}
          filters={catalogFilters}
          priceLists={priceListsData?.data ?? []}
          onFiltersChange={setCatalogFilters}
        />

        <POSCart
          redesign={isRedesign}
          subtotal={subtotal}
          grandTotal={grandTotal}
          amountDue={amountDue}
          giftCardAmount={giftCardAmount}
          loyaltyDiscount={loyaltyDiscount}
          lineDiscounts={lineDiscounts}
          globalDiscount={globalDiscount}
          totalItems={totalItems}
          isOffline={!isOnline}
          catalogCount={catalogCount}
          appliedPromotions={appliedPromotions}
          onCheckoutQuotation={() => handleConfirmCheckout('QUOTATION')}
          onCheckoutPayment={handleCheckoutPayment}
        />
      </div>

      <POSModals
        grandTotal={grandTotal}
        amountDue={amountDue}
        paymentMethod={paymentMethod}
        isGeneratingQr={isGeneratingQr}
        onConfirmCheckout={handleConfirmCheckout}
        isCheckoutLoading={checkoutMutation.isPending}
        activeShift={activeShift}
        registersData={registersData}
        isShiftLoading={isShiftLoading}
        issueInvoice={issueInvoice}
        setIssueInvoice={setIssueInvoice}
      />

      <PosVariantPickerModal
        open={variantPickerOpen}
        variants={variantPickerOptions}
        onSelect={v => { addVariantWithRecent(v); setSearch(''); }}
        onClose={() => setVariantPickerOpen(false)}
      />

      <PosShiftSalesDrawer
        open={shiftSalesDrawerOpen}
        shiftId={activeShift?.id}
        onClose={() => setShiftSalesDrawerOpen(false)}
      />
    </div>
  );
}
