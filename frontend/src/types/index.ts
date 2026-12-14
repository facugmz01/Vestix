// ─── AUTH ────────────────────────────────────────────────────────────────
export interface LoginDto { email: string; password: string; }
export interface LoginResponse {
  message: string;
  user?: AuthUser;
  mfaRequired?: boolean;
  mfaToken?: string;
}
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: string;
  branchId?: string;
  permissions: Permission[];
  mfaEnabled?: boolean;
}
export interface UpdateProfileDto {
  fullName?: string;
  email?: string;
  phone?: string;
}
export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}
export interface MfaSetupResponse {
  secret: string;
  otpauthUrl: string;
  qrCode: string;
}
export interface MfaEnableResponse {
  success: boolean;
  message: string;
  backupCodes: string[];
}
export interface Permission { action: string; subject: string; }

export interface CustomRole {
  id: string;
  name: string;
  description?: string;
  isSystem: boolean;
  permissions: Permission[];
  userCount?: number;
  createdAt?: string;
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  isActive: boolean;
  isMain: boolean;
  settings: {
    taxId?: string;
    posReceiptHeader?: string;
    posReceiptFooter?: string;
  };
  userCount?: number;
  createdAt: string;
}

export type WarehouseType = 'RETAIL' | 'STORAGE' | 'TRANSIT';

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  branchId: string;
  type: WarehouseType;
  address?: string;
  isActive: boolean;
  createdAt: string;
  branchName?: string;
}

export type StorageLocationType = 'AREA' | 'RACK' | 'SHELF' | 'BIN';

export interface StorageLocation {
  id: string;
  code: string;
  name?: string;
  warehouseId: string;
  type: StorageLocationType;
  barcode?: string;
  isActive: boolean;
  createdAt: string;
  warehouseName?: string;
  branchName?: string;
}

export type CashRegisterStatus = 'OPEN' | 'CLOSED';

export interface CashRegister {
  id: string;
  name: string;
  code?: string;
  branchId: string;
  isActive: boolean;
  status: CashRegisterStatus;
  currentOperatorId?: string;
  createdAt: string;
  branchName?: string;
  operatorName?: string;
  treasuryAccountId?: string | null;
  treasuryAccountName?: string | null;
}

export interface SystemUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  branchId?: string;
  branchName?: string;
  isActive: boolean;
  createdAt: string;
}

// ─── CATALOG ─────────────────────────────────────────────────────────────
export interface Category {
  id: string;
  name: string;
  parentId?: string | null;
  code?: string;
  parent?: { id: string; name: string } | null;
}
export interface Brand    { id: string; name: string; }
export interface Attribute {
  id: string;
  name: string;
  values: AttributeValue[];
}
export interface AttributeValue {
  id: string;
  attributeId: string;
  value: string;
}

export type ProductType = 'SINGLE' | 'VARIABLE' | 'COMBO';

export interface ProductComboLine {
  id?: string;
  parentProductId?: string;
  childVariantId: string;
  quantity: number;
  childVariant?: ProductVariant;
  productName?: string;
  variantSku?: string;
  basePrice?: number;
}

export interface Product {
  id: string; 
  name: string; 
  baseSku?: string;
  description?: string;
  categoryId: string; 
  brandId?: string;
  brand?: Brand;
  
  type: ProductType;
  manageBatches: boolean;
  isVariable: boolean; // Deprecated
  costPrice: number;
  
  basePrice?: number;
  taxRate?: number;
  variants?: ProductVariant[];
  comboLines?: ProductComboLine[];
  isActive: boolean; 
  isPublished: boolean;
  images: string[]; 
  metadata?: Record<string, any>;
  createdAt: string;
  totalStock?: number;
  totalPhysical?: number;
  totalReserved?: number;
  priceRange?: {
    minPrice: number;
    maxPrice: number;
    minCost: number;
    maxCost: number;
  };
}

export interface ProductVariant {
  id: string; 
  productId: string; 
  sku: string; 
  barcode?: string;
  size?: string; 
  color?: string; 
  costPrice: number;
  basePrice: number; 
  isActive: boolean;
  attributes?: Record<string, string>;
  imageUrl?: string;
  product?: Product;
  stock?: {
    physical: number;
    reserved: number;
    available: number;
  };
  priceListEntries?: Array<{ priceListId: string; overridePrice: number }>;
}

// ─── INVENTORY ───────────────────────────────────────────────────────────
export interface StockLevel {
  variantId: string;
  warehouseId: string;
  branchId: string;
  physicalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
}
export interface InventoryMovement {
  id: string;
  variantId: string;
  type: string;
  quantity: number;
  unitCost?: number;
  referenceId: string;
  branchId: string;
  createdAt: string;
  sourceWarehouseId?: string | null;
  destinationWarehouseId?: string | null;
}

export type TransferStatus = 'DRAFT' | 'IN_TRANSIT' | 'COMPLETED' | 'CANCELLED';

export interface TransferLine {
  variantId: string;
  quantity: number;
  receivedQuantity?: number;
  variantSku?: string;
  productName?: string;
}

export interface StockTransfer {
  id: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  status: TransferStatus;
  lines: TransferLine[];
  trackingNumber?: string;
  dispatchedAt?: string;
  receivedAt?: string;
  createdAt: string;
  updatedAt: string;
  sourceWarehouseName?: string;
  destinationWarehouseName?: string;
}

// ─── PURCHASING ──────────────────────────────────────────────────────────
export type POStatus = 'DRAFT'|'ISSUED'|'PARTIALLY_RECEIVED'|'COMPLETED'|'CANCELLED';
export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierName?: string;
  supplier?: { companyName?: string; name?: string };
  status: POStatus;
  lines: POLine[];
  totalAmount: number;
  paidAmount?: number;
  discountAmount?: number;
  shippingCost?: number;
  notes?: string;
  destinationWarehouseId?: string;
  expectedDeliveryDate?: string;
  createdAt: string;
}
export interface POLine {
  id: string;
  variantId: string;
  variantSku?: string;
  productName?: string;
  orderedQuantity: number;
  receivedQuantity: number;
  unitCost: number;
  discountAmount?: number;
  totalAmount?: number;
}

export type ReceiptStatus = 'DRAFT' | 'DISPUTED' | 'VALIDATED';

export interface GoodsReceiptLine {
  id: string;
  poLineItemId: string;
  variantId: string;
  expectedQuantity: number;
  receivedQuantity: number;
  difference: number;
  notes?: string;
  variantSku?: string;
  productName?: string;
}

export interface GoodsReceipt {
  id: string;
  purchaseOrderId: string;
  destinationWarehouseId: string;
  receivedByUserId: string;
  status: ReceiptStatus;
  lines: GoodsReceiptLine[];
  createdAt: string;
  updatedAt: string;
}

// ─── SALES ───────────────────────────────────────────────────────────────
export type PaymentMethod = 'CASH'|'CREDIT_CARD'|'CUSTOMER_CREDIT'|'STORE_CREDIT'|'BANK_TRANSFER'|'MULTIPLE'|'QR_MERCADOPAGO';
export interface PaymentMethodEntity { id: string; name: string; type: string; isActive: boolean; }
export type OrderSource   = 'POS'|'ECOMMERCE'|'BACKOFFICE';
export type SaleOrderStatus = 'QUOTATION' | 'QUOTE' | 'PENDING_PAYMENT' | 'CONFIRMED' | 'COMPLETED' | 'READY_FOR_PICKUP' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface SaleOrder {
  id: string; branchId: string; warehouseId?: string | null; source: OrderSource; status: SaleOrderStatus;
  customerId?: string; customerName?: string;
  customer?: { fullName?: string; phone?: string | null; email?: string | null; taxId?: string; taxCondition?: string };
  lines: OrderLineItem[];
  payments?: SaleOrderPayment[];
  subtotal: number; cartDiscountTotal: number; grandTotal: number;
  afipInvoiceId?: string;
  issueInvoice?: boolean;
  invoicingStatus?: 'NOT_REQUESTED' | 'PENDING' | 'INVOICED' | 'FAILED';
  invoices?: ElectronicInvoice[];
  paymentMethod: PaymentMethod; createdAt: string; syncedAt?: string;
  shippingMethodId?: string | null;
  shippingMethodName?: string | null;
  shippingCost?: number;
  shippingAddress?: {
    fullName?: string;
    phone?: string | null;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
  } | null;
  fulfillment?: {
    id: string;
    status: string;
    trackingNumber?: string | null;
    courierName?: string | null;
    delivery?: { status?: string; dispatchedAt?: string | null } | null;
  } | null;
}
export interface SaleOrderPayment {
  id: string;
  amount: number;
  referenceId?: string | null;
  paymentMethod?: { type: string; name?: string };
}
export interface OrderLineItem {
  id: string; variantId: string; variantSku?: string; productName?: string;
  historicalSku?: string | null; historicalName?: string | null;
  quantity: number; basePrice: number; discountAmount: number; finalPrice: number;
  variant?: { sku?: string; product?: { name?: string } | null } | null;
}

export type ReturnStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ReturnAction = 'REFUND' | 'EXCHANGE' | 'STORE_CREDIT';
export type ItemCondition = 'SELLABLE' | 'DAMAGED' | 'DEFECTIVE';

export interface ReturnItem {
  id: string;
  orderLineId: string;
  variantId: string;
  variantSku?: string;
  quantity: number;
  condition: ItemCondition;
  reason: string;
  refundAmount: number;
}

export interface SaleReturn {
  id: string;
  saleOrderId: string;
  branchId: string;
  customerId?: string;
  customerName?: string;
  status: ReturnStatus;
  action: ReturnAction;
  items: ReturnItem[];
  totalRefundAmount: number;
  createdAt: string;
  resolvedAt?: string;
}

// ─── FULFILLMENT ─────────────────────────────────────────────────────────
export type OrderStatus = 'PENDING_PAYMENT'|'PAID'|'PICKING'|'PACKED'|'SHIPPED'|'DELIVERED'|'CANCELLED';
export interface OrderFulfillment {
  id: string; orderId: string; status: OrderStatus;
  trackingNumber?: string; courierName?: string; 
  shippedAt?: string; deliveredAt?: string;
}

// ─── RESERVATIONS ────────────────────────────────────────────────────────
export type ReservationStatus = 'ACTIVE' | 'CONSUMED' | 'EXPIRED' | 'RELEASED';

export interface ReservationLine {
  id: string;
  variantId: string;
  variantSku?: string;
  quantity: number;
}

export interface StockReservation {
  id: string;
  branchId: string;
  customerId?: string;
  customerName?: string;
  status: ReservationStatus;
  lines: ReservationLine[];
  expiresAt: string;
  createdAt: string;
  notes?: string;
}

// ─── PRICING ─────────────────────────────────────────────────────────────
export interface PriceList {
  id: string;
  name: string;
  code: string;
  currency: string;
  type: 'BASE' | 'MODIFIER';
  modifierPercentage?: number;
  isPercentageBased?: boolean;
  percentageDiscount?: number | null;
  margin?: number;
  isActive: boolean;
  isDefault?: boolean;
  createdAt: string;
}

export interface PriceListItem {
  id: string;
  priceListId: string;
  variantId: string;
  overridePrice: number;
  hasEntry?: boolean;
  variantSku?: string;
  variantName?: string;
  basePrice?: number;
}

export type PromotionType = 'PERCENTAGE_DISCOUNT' | 'FIXED_DISCOUNT' | 'BOGO' | 'BULK_DISCOUNT' | 'CART_TOTAL_DISCOUNT' | 'CATEGORY_DISCOUNT';
export interface Promotion {
  id: string;
  name: string;
  description?: string;
  type: PromotionType;
  value: number;
  startDate: string;
  endDate?: string;
  isActive: boolean;
  applicableTo: {
    type: 'ALL' | 'CATEGORY' | 'BRAND' | 'PRODUCT';
    ids?: string[];
  };
  conflictsWith?: string[]; // promotion IDs it conflicts with
  createdAt: string;
}

// ─── CUSTOMERS ───────────────────────────────────────────────────────────
export type CustomerType = 'INDIVIDUAL'|'BUSINESS';
export type CustomerTaxCondition = 'RESPONSABLE_INSCRIPTO' | 'MONOTRIBUTO' | 'EXENTO' | 'CONSUMIDOR_FINAL';
export type CustomerSource = 'ADMIN' | 'STOREFRONT' | 'POS' | 'IMPORT';
export interface Customer {
  id: string; type: CustomerType; fullName: string;
  source?: CustomerSource;
  taxId?: string; taxCondition?: CustomerTaxCondition | string;
  email?: string; phone?: string;
  creditLimit?: number;
  usedCredit?: number;
  creditBalance?: number;
  credit: { limit: number; used: number; available: number; balance?: number; onHold: boolean; };
  priceListId?: string;
  createdAt: string;
}

// ─── SUPPLIERS ───────────────────────────────────────────────────────────
export interface Supplier {
  id: string; companyName: string; contactName?: string;
  taxId?: string; email?: string;
  account: { balance: number; currency: string; };
  createdAt: string;
}

export type NotificationChannel = 'EMAIL' | 'SMS' | 'WHATSAPP' | 'PUSH';
export type NotificationDeliveryStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED' | 'BOUNCED';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'ACCESS' | 'APPROVE' | 'REJECT' | 'ISSUE' | 'CANCEL';

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  action: AuditAction;
  module: string;
  entityType: string;
  entityId?: string;
  description: string;
  ipAddress?: string;
  changes?: Record<string, { before: unknown; after: unknown }>;
  createdAt: string;
}

export interface EntityTraceEntry {
  id: string;
  action: AuditAction;
  module: string;
  description: string;
  userName: string;
  createdAt: string;
  changes?: Record<string, { before: unknown; after: unknown }>;
}

export type BackupStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
export type BackupType = 'MANUAL' | 'RESTORE';

export interface BackupJob {
  id: string;
  filename: string | null;
  filePath: string | null;
  fileSize: number | null;
  format: string;
  status: BackupStatus;
  type: BackupType;
  description: string | null;
  error: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdById: string | null;
  createdByEmail: string | null;
  createdAt: string;
  updatedAt: string;
}

export type IntegrationStatus = 'ACTIVE' | 'INACTIVE' | 'ERROR' | 'PENDING_CONFIG';
export type IntegrationProvider =
  | 'MERCADOPAGO'
  | 'MERCADOLIBRE'
  | 'AFIP'
  | 'WHATSAPP'
  | 'WHATSAPP_TWILIO'
  | 'SENDGRID'
  | 'WOOCOMMERCE'
  | 'SHOPIFY'
  | 'GENERIC_WEBHOOK';

export interface Integration {
  id: string;
  provider: IntegrationProvider;
  name: string;
  description: string;
  status: IntegrationStatus;
  lastSyncAt?: string;
  config: Record<string, string>;
  webhookUrl?: string;
  webhookUrls?: { label: string; url: string }[];
  createdAt: string;
}

export interface WebhookLog {
  id: string;
  integrationId: string;
  direction: 'INBOUND' | 'OUTBOUND';
  event: string;
  statusCode?: number;
  responseTime?: number; // ms
  success: boolean;
  payload?: string; // JSON string, truncated
  errorMessage?: string;
  createdAt: string;
}

// ─── NOTIFICATIONS ────────────────────────────────────────────────────────
export type NotificationEvent =
  | 'SALE_CONFIRMED'
  | 'ORDER_SHIPPED'
  | 'ORDER_DELIVERED'
  | 'DELIVERY_ARRIVED'
  | 'DELIVERY_OTP'
  | 'PAYMENT_RECEIVED'
  | 'PURCHASE_ORDER_ISSUED'
  | 'GOODS_RECEIPT_RECEIVED'
  | 'LOW_STOCK_ALERT'
  | 'SHIFT_CLOSING_DISCREPANCY'
  | 'TRANSFER_DISPATCHED'
  | 'TRANSFER_RECEIVED'
  | 'INVOICE_ISSUED'
  | 'RETURN_APPROVED'
  | 'OVERDUE_CURRENT_ACCOUNT'
  | 'MANUAL_CURRENT_ACCOUNT_STATEMENT'
  | 'MANUAL_SALE_RECEIPT'
  | 'WELCOME_CUSTOMER'
  | 'OTP_CODE';

export interface NotificationTemplate {
  id: string;
  name: string;
  event: NotificationEvent;
  channel: NotificationChannel;
  subject?: string;         // Email subject line
  body: string;             // May contain {{variables}}
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationLog {
  id: string;
  templateId?: string;
  templateName?: string;
  event: NotificationEvent;
  channel: NotificationChannel;
  recipient: string;        // Email/Phone
  referenceId?: string;     // SaleOrder, PO, etc.
  status: NotificationDeliveryStatus;
  errorMessage?: string;
  sentAt?: string;
  deliveredAt?: string;
  createdAt: string;
}

// ─── FINANCE ─────────────────────────────────────────────────────────────
export type AccountType = 'CASH'|'BANK'|'CREDIT_CARD'|'EXPENSE'|'REVENUE';
export interface FinancialAccount {
  id: string; name: string; type: AccountType;
  currency: string; balance: number; branchId?: string; isActive: boolean;
}

export type MovementDocumentType = 'INVOICE' | 'RECEIPT' | 'DEBIT_NOTE' | 'CREDIT_NOTE';
export type MovementStatus = 'PENDING' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE';

export interface CurrentAccountMovement {
  id: string;
  accountId: string;
  date: string;
  documentType: MovementDocumentType;
  referenceId: string;
  description: string;
  debit: number;
  credit: number;
  balanceAfter: number;
  dueDate?: string;
  status?: MovementStatus;
  financialAccountId?: string | null;
  financialAccount?: {
    id: string;
    name: string;
    type: string;
    currency?: string;
  } | null;
}

export interface CurrentAccount {
  id: string;
  entityId: string;
  entityName: string;
  entityType: 'CUSTOMER' | 'SUPPLIER';
  balance: number;
  creditBalance?: number;
  currency: string;
  creditLimit?: number;
  overdueAmount: number;
  lastMovementDate?: string;
  phone?: string | null;
  email?: string | null;
}

export type ShiftStatus = 'OPEN' | 'CLOSED';

export interface CashShift {
  id: string;
  accountId: string;
  accountName?: string;
  openedByUserId: string;
  openedByUserName?: string;
  closedByUserId?: string;
  status: ShiftStatus;
  openingBalance: number;
  expectedClosingBalance?: number;
  actualClosingBalance?: number;
  difference?: number;
  openedAt: string;
  closedAt?: string;
}

export interface TreasuryMovement {
  id: string;
  shiftId: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  concept: string;
  createdAt: string;
  operatorName?: string;
}

export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
export type PaymentMethodType = 'CASH' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'BANK_TRANSFER' | 'STORE_CREDIT' | 'MIXED';

export interface PaymentLine {
  method: PaymentMethodType;
  amount: number;
  reference?: string;
}

export interface PaymentRecord {
  id: string;
  referenceId: string; // SaleOrderId or InvoiceId
  amount: number;
  status: PaymentStatus;
  lines: PaymentLine[];
  customerName?: string;
  createdAt: string;
  completedAt?: string;
  gatewayUrl?: string; // For online redirects
}

export type InvoiceStatus = 'PENDING' | 'ISSUED' | 'FAILED' | 'CANCELLED';
export type InvoiceType = 'FACTURA_A' | 'FACTURA_B' | 'FACTURA_C' | 'NOTA_CREDITO_A' | 'NOTA_CREDITO_B';

export interface FiscalAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface ElectronicInvoice {
  id: string;
  saleOrderId: string;
  type: InvoiceType;
  status: InvoiceStatus;
  // Fiscal data
  receiverName: string;
  receiverDocType: 'CUIT' | 'CUIL' | 'DNI';
  receiverDocNumber: string;
  receiverIvaCondition: string;
  receiverAddress?: FiscalAddress;
  // AFIP response
  cae?: string;
  caeDueDate?: string;
  afipCode?: string;
  afipMessage?: string;
  // Amounts
  subtotal: number;
  vatAmount: number;
  total: number;
  // Metadata
  issuedAt?: string;
  createdAt: string;
  pdfUrl?: string;
}

// ─── REPORTS ─────────────────────────────────────────────────────────────
export interface DashboardSummary {
  generatedAt: string;
  today: {
    revenue: number;
    orders: number;
    avgOrderValue: number;
    units?: number;
    hourlySales?: { hour: number; revenue: number; orders: number; units: number }[];
    openCashShift?: boolean;
    cashInDrawers: number;
    purchasesTotal?: number;
    supplierPayments?: number;
  };
  thisMonth: {
    revenue: number;
    orders: number;
    grossMarginPct: number;
    purchasesTotal?: number;
    purchasesPaid?: number;
    purchasesDebt?: number;
    cashIncome?: number;
    cashExpenses?: number;
    netCash?: number;
  };
  supplierPayableBalance?: number;
  topSellers: TopSellingVariant[];
  lowStockAlerts: LowStockAlert[];
  lowStockSizeRun?: {
    productId: string;
    productName: string;
    color: string | null;
    warehouseName: string | null;
    branchName: string | null;
    variants: { variantId: string; sku: string; size: string; availableQuantity: number; reorderPoint: number }[];
  } | null;
  pendingOrders: number;
}
export interface TopSellingVariant {
  variantId: string; name: string; sku: string;
  totalUnitsSold: number; totalRevenue: number;
}
export interface LowStockAlert {
  variantId: string; sku: string; name: string;
  productId?: string; size?: string | null; color?: string | null;
  branchId: string; availableQuantity: number; reorderPoint: number;
}
export interface SalesSummaryReport {
  period: { from: string; to: string; };
  totalOrders: number; totalRevenue: number;
  totalDiscounts: number; netRevenue: number; averageOrderValue: number;
  byPaymentMethod: { method: string; count: number; amount: number }[];
  byChannel: Record<string, number>;
}

// ─── POS CART (local) ────────────────────────────────────────────────────
export interface CartLine {
  variantId: string; categoryId: string;
  sku: string; name: string; color?: string; size?: string;
  basePrice: number; quantity: number;
}

// ─── PAGINATION ──────────────────────────────────────────────────────────
export interface PagedResponse<T> { data: T[]; total: number; page: number; pageSize: number; }

// ─── EXPENSES & OPERATIONAL OUTFLOWS ───────────────────────────────────────
export interface ExpenseCategory {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  parentId?: string | null;
  parent?: ExpenseCategory | null;
  children?: ExpenseCategory[];
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  _count?: { expenses: number };
}

export type ExpenseStatus = 'PAID' | 'PENDING' | 'CANCELLED';
export type ExpenseOriginType = 'CASH_SHIFT' | 'FINANCIAL_ACCOUNT';

export interface Expense {
  id: string;
  expenseCategoryId: string;
  expenseCategory: ExpenseCategory;
  amount: number;
  currency: string;
  date: string;
  description: string;
  notes?: string | null;
  receiptNumber?: string | null;
  voucherUrl?: string | null;
  status: ExpenseStatus;
  cashShiftId?: string | null;
  cashShift?: {
    id: string;
    cashRegister?: { id: string; name: string; code: string; branch?: { name: string } };
    openedByUser?: { id: string; fullName?: string; email: string };
  } | null;
  financialAccountId?: string | null;
  financialAccount?: {
    id: string;
    name: string;
    type: string;
    currency: string;
  } | null;
  createdById: string;
  createdBy: {
    id: string;
    fullName?: string;
    email: string;
  };
  branchId?: string | null;
  branch?: {
    id: string;
    name: string;
    code: string;
  } | null;
  financialTransactionId?: string | null;
  financialTransaction?: {
    id: string;
    type: string;
    amount: number;
    referenceId: string;
  } | null;
  createdAt: string;
  updatedAt?: string;
}

export interface ExpenseCategorySummary {
  id: string;
  name: string;
  code: string;
  total: number;
  count: number;
  percentage: number;
}

export interface ExpenseSummary {
  totalAmount: number;
  count: number;
  byCategory: ExpenseCategorySummary[];
  byOrigin: {
    cashTotal: number;
    bankTotal: number;
  };
  topCategory?: ExpenseCategorySummary | null;
}

// ─── ACCOUNT ADJUSTMENTS & RECONCILIATION ──────────────────────────────────
export type AccountAdjustmentType = 'INCOME_SURPLUS' | 'EXPENSE_DEFICIT' | 'RECONCILIATION';

export interface AccountAdjustment {
  id: string;
  financialAccountId: string;
  financialAccount?: FinancialAccount;
  previousBalance: number;
  adjustedBalance: number;
  difference: number;
  type: AccountAdjustmentType;
  reason: string;
  approvedById: string;
  approvedBy?: {
    id: string;
    fullName?: string;
    email: string;
  };
  financialTransactionId?: string | null;
  financialTransaction?: {
    id: string;
    type: string;
    amount: number;
    referenceId: string;
  } | null;
  createdAt: string;
}

