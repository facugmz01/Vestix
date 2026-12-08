import { get, post, patch, del, apiClient, upload } from './client';
import { cleanParams } from './requestUtils';
import type { PurchaseOrder, PagedResponse, Supplier, ProductVariant } from '@/types';

export interface PurchaseFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  supplierId?: string;
}

export interface CreatePurchaseOrderDto {
  supplierId: string;
  destinationWarehouseId: string;
  expectedDeliveryDate?: string;
  discountAmount?: number;
  shippingCost?: number;
  notes?: string;
  lines: {
    variantId: string;
    orderedQuantity: number;
    unitCost: number;
    discountAmount?: number;
  }[];
}

export interface UpdatePurchaseOrderDto {
  destinationWarehouseId?: string;
  expectedDeliveryDate?: string;
  discountAmount?: number;
  shippingCost?: number;
  notes?: string;
  lines?: {
    variantId: string;
    orderedQuantity: number;
    unitCost: number;
    discountAmount?: number;
  }[];
}

export interface ReceivePurchaseDto {
  lines: { variantId: string; receivedQuantity: number }[];
}

export interface IssuePurchaseDto {
  paymentAccountId?: string;
  paymentAmount?: number;
  paymentReference?: string;
  notes?: string;
}

export interface RegisterPurchasePaymentDto {
  paymentAccountId: string;
  amount: number;
  paymentReference?: string;
  notes?: string;
}

export const purchasesApi = {
  scanDocument: async (file: File): Promise<{ documentType: string; supplier: string | null; documentNumber: string | null; ocrText?: string; lines: { description: string; sku: string | null; quantity: number; unitCost: number | null; brand: string | null; category: string | null }[] }> => {
    return upload('/purchasing/scan-document', file);
  },
  getOrders: (filters?: PurchaseFilters) =>
    get<PagedResponse<PurchaseOrder>>('/purchasing/orders', { params: cleanParams(filters ?? {}) }),

  getOrder: (id: string) =>
    get<PurchaseOrder>(`/purchasing/orders/${id}`),

  createOrder: (dto: CreatePurchaseOrderDto) =>
    post<PurchaseOrder>('/purchasing/orders', dto),

  updateOrder: (id: string, dto: UpdatePurchaseOrderDto) =>
    patch<PurchaseOrder>(`/purchasing/orders/${id}`, dto),

  issueOrder: (id: string, dto: IssuePurchaseDto = {}) =>
    post<PurchaseOrder>(`/purchasing/orders/${id}/issue`, dto),

  registerPayment: (id: string, dto: RegisterPurchasePaymentDto) =>
    post<PurchaseOrder>(`/purchasing/orders/${id}/payments`, dto),

  receiveOrder: (id: string, dto: ReceivePurchaseDto) =>
    post<{ status: string; discrepancy: boolean }>(`/purchasing/orders/${id}/receive`, dto),

  bulkImportPurchases: (rows: any[], updateStock: boolean, paymentResolution: string, warehouseId: string) =>
    post<{ success: boolean; createdCount: number; errorCount: number; errors: string[] }>('/purchasing/bulk-import', { rows, updateStock, paymentResolution, warehouseId }),

  cancelOrder: (id: string) =>
    post<PurchaseOrder>(`/purchasing/orders/${id}/cancel`, {}),

  removeOrder: (id: string) =>
    del<void>(`/purchasing/orders/${id}`),

  getSuppliers: () =>
    get<PagedResponse<Supplier>>('/suppliers'),

  searchCatalog: (query: string, filters?: { categoryId?: string; brandId?: string }) =>
    get<ProductVariant[]>('/pos/catalog/search', {
      params: cleanParams({ q: query, ...filters }),
    }),

  processDirect: (data: unknown) =>
    post<unknown>('/purchasing/direct', data),

  autoReplenish: () =>
    post<{ message: string; ordersCreated: number }>('/purchasing/auto-replenish'),
};
