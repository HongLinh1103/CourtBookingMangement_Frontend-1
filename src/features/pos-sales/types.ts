import type { PaginationMetadata } from '@/types/api';

export interface PagedResult<T> {
  items: T[];
  metadata: PaginationMetadata | null;
}

export interface ProductCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  productCode: string;
  categoryId: string;
  categoryName: string;
  sku: string;
  barcode: string | null;
  name: string;
  unit: string;
  defaultCostPrice: number | null;
  defaultSellingPrice: number;
  trackInventory: boolean;
  isActive: boolean;
  description?: string | null;
  updatedAt?: string;
  supplierName?: string | null;
}

export interface ProductCategoryDetail extends ProductCategory {
  createdAt: string;
  updatedAt: string;
}

export interface CustomerLookup {
  id: string;
  fullName: string;
  email: string | null;
  phoneNumber: string;
  isGuest: boolean;
  isActive: boolean;
  membershipLevelName: string | null;
}

export interface BranchProduct {
  isActive: boolean;
  productCode: string;
  productId: string;
  categoryId: string;
  categoryName: string;
  sku: string;
  barcode: string | null;
  name: string;
  unit: string;
  trackInventory: boolean;
  sellingPrice: number;
  costPrice: number | null;
  defaultCostPrice: number | null;
  isAvailableForSale: boolean;
  displayOrder: number;
  supplierName?: string | null;
}

export interface InventoryBalance {
  productId: string;
  sku: string;
  barcode: string | null;
  productName: string;
  categoryName: string;
  unit: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface StockMovement {
  orderCode: string | null;
  productCode: string;
  supplierName?: string | null;
  unit: string;
  isDraft: boolean;
  categoryName: string;
  unitCost: number | null;
  id: string;
  productId: string;
  sku: string;
  productName: string;
  movementType: string;
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  notes: string | null;
  createdAt: string;
}

export interface GoodsReceipt {
  id: string;
  receiptCode: string;
  supplierName: string | null;
  supplierReference: string | null;
  status: string;
  totalCost: number;
  createdAt: string;
  notes: string | null;
  items?: Array<{
    productId: string;
    sku: string;
    productName: string;
    categoryName: string;
    productCode: string;
    unit: string;
    quantity: number;
    unitCost: number;
    lineTotal: number;
  }>;
}

export interface InvoiceSnapshot {
  id: string;
  branchId: string;
  salesOrderId: string;
  invoiceNumber: string;
  branchName: string;
  branchAddress: string | null;
  branchPhone: string | null;
  customerName: string | null;
  customerPhone: string | null;
  cashierName: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethodCode: string;
  paymentStatus: string;
  issuedAt: string;
  items: Array<{
    sku: string;
    productName: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export interface SalesOrderListItem {
  id: string;
  branchId: string;
  orderCode: string;
  customerName: string | null;
  status: string;
  totalAmount: number;
  paidAmount: number;
  paymentMethodCode: string;
  paymentStatus: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  createdAt: string;
}

export interface SalesOrder extends SalesOrderListItem {
  customerId: string | null;
  bookingId: string | null;
  subtotalAmount: number;
  discountAmount: number;
  notes: string | null;
  completedAt: string | null;
  items: Array<{
    productId: string;
    sku: string;
    productName: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export interface SalesReport {
  from: string;
  to: string;
  completedOrderCount: number;
  grossSales: number;
  refunds: number;
  netSales: number;
  dailySales: Array<{
    date: string;
    orderCount: number;
    grossSales: number;
    refunds: number;
  }>;
  topProducts: Array<{
    productId: string;
    sku: string;
    productName: string;
    quantitySold: number;
    grossSales: number;
  }>;
}

export interface CheckoutRequest {
  customerId?: string;
  bookingId?: string;
  paymentMethodCode: 'CASH' | 'MOMO' | 'BANK_TRANSFER';
  cashTendered?: number;
  expectedTransferAmount?: number;
  notes?: string;
  items: Array<{ productId: string; quantity: number }>;
}

export interface PosTransferQr {
  amount: number;
  paymentCode: string;
  qrUrl: string;
  bankCode: string;
  bankAccountNumber: string;
  accountHolderName: string;
}

export interface PosTransferStatus {
  status: 'PENDING' | 'COMPLETED' | 'REVIEW';
  order?: SalesOrder | null;
}
