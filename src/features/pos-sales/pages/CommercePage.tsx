import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  Download,
  Loader2,
  Minus,
  Package,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { paths } from '@/app/router/paths';
import { ManagementEmptyState } from '@/components/management/ManagementEmptyState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthorization } from '@/features/auth/authorization';
import { queryClient } from '@/lib/query-client';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { PERMISSIONS as P } from '@/shared/constants/permissions';
import { posSalesApi } from '../api';
import { PosOrdersPanel } from '../components/PosOrdersPanel';
import { PosWorkspaceHeader, PosWorkspaceTabs } from '../components/PosWorkspaceShell';
import { formatSalesPaymentMethod } from '../sales-payment-methods';
import type { BranchProduct, CheckoutRequest, CustomerLookup, PosTransferQr, SalesOrder } from '../types';

type CommerceTab = 'pos' | 'orders';

const tabs: Array<{ id: CommerceTab; label: string; icon: typeof ShoppingCart }> = [
  { id: 'pos', label: 'Bán hàng', icon: ShoppingCart },
  { id: 'orders', label: 'Đơn hàng & báo cáo', icon: BarChart3 },
];

const queryKeys = {
  products: (branchId: string) => ['pos-sales', 'products', branchId] as const,
  catalog: ['pos-sales', 'catalog'] as const,
  inventory: (branchId: string) => ['pos-sales', 'inventory', branchId] as const,
  orders: (branchId: string) => ['pos-sales', 'orders', branchId] as const,
};

const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 transition-all outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:opacity-60';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-600';

const currency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
const amount = (value: number) => currency.format(value);

const errorMessage = (error: unknown) => {
  if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
    return 'Bạn không có quyền truy cập dữ liệu hoặc chi nhánh này.';
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const message = error.message;
    if (typeof message === 'string') return message;
  }
  return 'Đã xảy ra lỗi. Vui lòng thử lại.';
};

const notifyError = (error: unknown) => toast.error('Không thể hoàn tất', errorMessage(error));

const ErrorPanel = ({ error, retry }: { error: unknown; retry: () => void }) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm"
  >
    <div className="grid size-12 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
      <AlertTriangle aria-hidden className="size-6" />
    </div>
    <p className="text-sm font-medium text-slate-700">{errorMessage(error)}</p>
    <Button type="button" size="sm" variant="outline" className="min-h-11 rounded-xl" onClick={retry}>
      <RefreshCw aria-hidden className="size-4" />
      <span>Thử lại</span>
    </Button>
  </div>
);

function getQuickCashOptions(total: number): number[] {
  if (total <= 0) return [];
  const candidates = new Set<number>([total]);
  const presets = [20_000, 50_000, 100_000, 200_000, 500_000];
  for (const preset of presets) {
    if (preset > total) candidates.add(preset);
  }
  if (total > 500_000) {
    const rounded100k = Math.ceil(total / 100_000) * 100_000;
    if (rounded100k > total) candidates.add(rounded100k);
  }
  return [...candidates].slice(0, 4);
}

const CommercePage = () => {
  const { hasPermission, hasAnyPermission } = useAuthorization();
  const canViewOrders = hasAnyPermission([P.SALES_VIEW, P.SALES_REPORT_VIEW]);
  const availableTabs = tabs.filter((tab) => tab.id === 'pos' || canViewOrders);
  const [searchParams] = useSearchParams();
  const [branchId, setBranchId] = useState(() => localStorage.getItem('pos-sales.branchId') ?? '');
  const activeTab = searchParams.get('tab') === 'orders' && canViewOrders ? 'orders' : 'pos';

  const handleBranchChange = (nextBranchId: string) => {
    setBranchId(nextBranchId);
    localStorage.setItem('pos-sales.branchId', nextBranchId);
  };

  return (
    <div className="pos-workspace min-w-0 space-y-4 py-4 sm:py-5">
      <PosWorkspaceHeader
        title="POS / Bán hàng"
        description="Lập đơn, thu tiền và theo dõi đơn bán hàng theo chi nhánh."
        icon={ShoppingCart}
        branchId={branchId}
        onBranchChange={handleBranchChange}
      />

      <PosWorkspaceTabs
        ariaLabel="Chức năng POS"
        stretch
        compact
        tabs={availableTabs.map(({ id, label, icon }) => ({
          id,
          label,
          icon,
          to: id === 'pos' ? paths.posSales : `${paths.posSales}?tab=${id}`,
          active: activeTab === id,
        }))}
      />

      {activeTab === 'pos' && !hasPermission(P.SALES_VIEW) ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold text-amber-900 shadow-sm"
        >
          <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <p>
            Tài khoản chưa có quyền Bán hàng (sales.view). Hãy liên hệ quản trị viên để được cấp quyền.
          </p>
        </div>
      ) : !branchId ? (
        <ManagementEmptyState
          icon={<Building2 aria-hidden className="size-7" />}
          title="Chưa chọn chi nhánh"
          description="Vui lòng chọn chi nhánh đang thao tác ở thanh tiêu đề phía trên để bắt đầu bán hàng hoặc xem báo cáo."
        />
      ) : (
        <>
          {activeTab === 'pos' && <PosPanel key={branchId} branchId={branchId} />}
          {activeTab === 'orders' && (
            <PosOrdersPanel
              key={branchId}
              branchId={branchId}
              canViewOrders={hasPermission(P.SALES_VIEW)}
              canViewReport={hasPermission(P.SALES_REPORT_VIEW)}
            />
          )}
        </>
      )}
    </div>
  );
};

const PosPanel = ({ branchId }: { branchId: string }) => {
  const { hasPermission } = useAuthorization();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartProductSnapshots, setCartProductSnapshots] = useState<Record<string, BranchProduct>>({});
  const transferStorageKey = `pos-transfer:${branchId}`;
  const [savedTransfer, setSavedTransfer] = useState<PosTransferQr | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(transferStorageKey) ?? 'null') as PosTransferQr | null;
    } catch {
      return null;
    }
  });
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK_TRANSFER'>(
    savedTransfer ? 'BANK_TRANSFER' : 'CASH',
  );
  const [transferRequest, setTransferRequest] = useState<CheckoutRequest | null>(null);
  const [transferRevision, setTransferRevision] = useState(0);
  const [cashInput, setCashInput] = useState('');
  const [completedChange, setCompletedChange] = useState<number | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerLookup | null>(null);
  const [activeCustomerIndex, setActiveCustomerIndex] = useState(-1);
  const [bookingId, setBookingId] = useState('');
  const [notes, setNotes] = useState('');
  const [completedOrder, setCompletedOrder] = useState<SalesOrder | null>(null);
  const [completedOrderBranchId, setCompletedOrderBranchId] = useState<string | null>(null);
  const [invoicePreviewUrl, setInvoicePreviewUrl] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: queryKeys.products(branchId),
    queryFn: () => posSalesApi.getBranchProducts(branchId, true),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.catalog,
    queryFn: () => posSalesApi.getCategories(true),
  });
  const inventoryQuery = useQuery({
    queryKey: queryKeys.inventory(branchId),
    queryFn: () => posSalesApi.getInventory(branchId),
  });
  const customerQuery = useQuery({
    queryKey: ['pos-sales', 'customer-search', debouncedCustomerSearch],
    queryFn: () => posSalesApi.searchCustomers(debouncedCustomerSearch),
    enabled: hasPermission(P.CUSTOMER_VIEW) && debouncedCustomerSearch.trim().length >= 2 && !selectedCustomer,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedCustomerSearch(customerSearch.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [customerSearch]);

  useEffect(
    () => () => {
      if (invoicePreviewUrl) URL.revokeObjectURL(invoicePreviewUrl);
    },
    [invoicePreviewUrl],
  );

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const categories = categoriesQuery.data ?? [];
  const stockByProduct = useMemo(
    () => new Map((inventoryQuery.data?.items ?? []).map((item) => [item.productId, item])),
    [inventoryQuery.data],
  );

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesSearch = `${product.name} ${product.sku} ${product.barcode ?? ''}`
        .toLowerCase()
        .includes(normalizedSearch);
      return matchesSearch && (!categoryId || product.categoryId === categoryId);
    });
  }, [products, search, categoryId]);

  const cartProducts: BranchProduct[] = Object.entries(cart).flatMap(([productId, quantity]) => {
    if (quantity <= 0) return [];
    const product =
      products.find((candidate) => candidate.productId === productId) ?? cartProductSnapshots[productId];
    return product ? [product] : [];
  });
  const customerOptions = customerQuery.data?.items ?? [];
  const estimatedTotal =
    cartProducts.reduce(
      (sum, product) => sum + Math.round(product.sellingPrice * (cart[product.productId] ?? 0) * 100),
      0,
    ) / 100;
  const cashTendered = Number(cashInput);
  const hasEnoughCash =
    cashInput.trim() !== '' &&
    Number.isFinite(cashTendered) &&
    cashTendered >= estimatedTotal &&
    cashTendered <= 9_999_999_999.99 &&
    /^\d+(\.\d{1,2})?$/.test(cashInput);
  const cartQuantity = cartProducts.reduce((sum, product) => sum + (cart[product.productId] ?? 0), 0);
  const quickCashOptions = useMemo(() => getQuickCashOptions(estimatedTotal), [estimatedTotal]);

  const hasInsufficientTrackedStock = cartProducts.some((product) => {
    if (!product.trackInventory) return false;
    return (cart[product.productId] ?? 0) > (stockByProduct.get(product.productId)?.availableQuantity ?? 0);
  });
  const hasUnavailableCartProduct = cartProducts.some(
    (product) => !products.some((currentProduct) => currentProduct.productId === product.productId),
  );
  const orderItems = cartProducts
    .map((product) => ({
      productId: product.productId,
      quantity: cart[product.productId] ?? 0,
    }))
    .sort((a, b) => a.productId.localeCompare(b.productId));

  const isCash = paymentMethod === 'CASH';
  const canRequestQr =
    !isCash &&
    hasPermission(P.SALES_CREATE) &&
    orderItems.length > 0 &&
    !hasInsufficientTrackedStock &&
    !hasUnavailableCartProduct &&
    !productsQuery.isLoading &&
    !inventoryQuery.isLoading;

  const transferQuery = useQuery({
    queryKey: ['pos-sales', 'transfer-qr', branchId, transferRevision],
    queryFn: ({ signal }) => posSalesApi.getTransferQr(branchId, transferRequest!, signal),
    enabled: !isCash && !!transferRequest,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const qrResult = !isCash && transferRequest ? transferQuery.data : null;
  const transfer = qrResult ?? savedTransfer;

  useEffect(() => {
    if (!qrResult) return;
    sessionStorage.setItem(transferStorageKey, JSON.stringify(qrResult));
    setSavedTransfer(qrResult);
  }, [qrResult, transferStorageKey]);

  const transferStatus = useQuery({
    queryKey: ['pos-sales', 'transfer-status', branchId, transfer?.paymentCode],
    queryFn: ({ signal }) => posSalesApi.getTransferStatus(branchId, transfer!.paymentCode, signal),
    enabled: !!transfer,
    refetchInterval: (query) => (!query.state.data || query.state.data.status === 'PENDING' ? 2000 : false),
    refetchIntervalInBackground: true,
  });
  const paidTransfer = transferStatus.data?.order;
  const transferInProgress = !!(transferRequest || savedTransfer);

  const completeOrder = useCallback(
    (order: SalesOrder, orderBranchId: string, cash?: number) => {
      setCompletedChange(cash == null ? null : cash - order.totalAmount);
      if (orderBranchId === branchId) {
        setCart({});
        setCartProductSnapshots({});
        setCustomerSearch('');
        setSelectedCustomer(null);
        setBookingId('');
        setNotes('');
        setCashInput('');
        setPaymentMethod('CASH');
        setTransferRequest(null);
        setSavedTransfer(null);
        sessionStorage.removeItem(transferStorageKey);
      }
      setCompletedOrder(order);
      setCompletedOrderBranchId(orderBranchId);
      setInvoicePreviewUrl(null);
      toast.success('Thanh toán thành công', `Mã đơn ${order.orderCode}`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.products(orderBranchId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory(orderBranchId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders(orderBranchId) });
      void queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'branch-products', orderBranchId] });
      void queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'inventory', orderBranchId] });
      void queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'movements', orderBranchId] });
      void queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'orders', orderBranchId] });
      void queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'report', orderBranchId] });
      void queryClient.invalidateQueries({ queryKey: ['business-statistics', 'report'] });
      void queryClient.invalidateQueries({ queryKey: ['business-statistics', 'sales-details'] });
    },
    [branchId, transferStorageKey],
  );

  useEffect(() => {
    if (transfer && paidTransfer) completeOrder(paidTransfer, branchId);
  }, [branchId, completeOrder, paidTransfer, transfer]);

  const checkoutMutation = useMutation({
    mutationFn: ({ orderBranchId, input }: { orderBranchId: string; input: CheckoutRequest }) =>
      posSalesApi.checkout(orderBranchId, input),
    onSuccess: (order, { orderBranchId, input }) =>
      completeOrder(order, orderBranchId, input.cashTendered),
    onError: (error, { orderBranchId }) => {
      const code =
        error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
          ? error.code
          : '';
      if (code === 'Sales.InsufficientCash') {
        toast.error(
          'Tiền khách đưa chưa đủ',
          'Giá bán có thể đã thay đổi. Hãy kiểm tra lại tổng tiền.',
        );
        void queryClient.invalidateQueries({ queryKey: queryKeys.products(orderBranchId) });
        return;
      }
      if (code === 'Sales.InsufficientStock' || code === 'Sales.ProductNotAvailable') {
        toast.error(
          'Số lượng tồn kho đã thay đổi',
          'Giỏ hàng vẫn được giữ nguyên. Tồn kho và danh sách sản phẩm đang được làm mới để bạn kiểm tra lại.',
        );
        void queryClient.invalidateQueries({ queryKey: queryKeys.inventory(orderBranchId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.products(orderBranchId) });
        return;
      }
      notifyError(error);
    },
  });

  const setQuantity = (product: BranchProduct, quantity: number) => {
    const stock = stockByProduct.get(product.productId);
    const max = product.trackInventory ? (stock?.availableQuantity ?? 0) : 999_999_999;
    setCart((current) => {
      const next = { ...current };
      if (quantity <= 0) delete next[product.productId];
      else next[product.productId] = Math.min(quantity, max);
      return next;
    });
    setCartProductSnapshots((current) => {
      const next = { ...current };
      if (quantity <= 0) delete next[product.productId];
      else next[product.productId] = product;
      return next;
    });
  };

  const checkout = () => {
    if (
      cartProducts.length === 0 ||
      checkoutMutation.isPending ||
      transferInProgress ||
      (isCash ? !hasEnoughCash : !canRequestQr)
    ) {
      return;
    }
    const booking = bookingId.trim();
    if (booking && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(booking)) {
      toast.error('Mã Booking không hợp lệ', 'Nhập UUID của booking thuộc chi nhánh này.');
      return;
    }
    const input: CheckoutRequest = {
      customerId: selectedCustomer?.id,
      bookingId: booking || undefined,
      paymentMethodCode: paymentMethod,
      cashTendered: isCash ? cashTendered : undefined,
      notes: notes.trim() || undefined,
      items: orderItems,
    };
    if (isCash) {
      checkoutMutation.mutate({ orderBranchId: branchId, input });
    } else {
      setTransferRevision((revision) => revision + 1);
      setTransferRequest(input);
    }
  };

  const selectCustomer = (customer: CustomerLookup) => {
    setSelectedCustomer(customer);
    setCustomerSearch(customer.fullName);
    setDebouncedCustomerSearch('');
  };

  const clearCustomer = () => {
    setSelectedCustomer(null);
    setCustomerSearch('');
    setDebouncedCustomerSearch('');
  };

  const openInvoice = async (
    invoiceId: string,
    action: 'preview' | 'download' | 'print' = 'preview',
  ) => {
    const popup = action === 'print' ? window.open('about:blank', '_blank') : null;
    if (popup) popup.opener = null;
    try {
      if (action === 'print' && !popup) {
        throw new Error('Trình duyệt đã chặn cửa sổ hóa đơn. Hãy cho phép cửa sổ bật lên rồi thử lại.');
      }
      const blob = await posSalesApi.getInvoicePdf(
        completedOrderBranchId ?? branchId,
        invoiceId,
        action !== 'preview',
      );
      const url = URL.createObjectURL(blob);
      if (action === 'preview') {
        setInvoicePreviewUrl(url);
        return;
      }

      if (popup) {
        popup.onload = () => popup.print();
        popup.location.href = url;
      } else {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `invoice-${invoiceId}.pdf`;
        anchor.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      popup?.close();
      notifyError(error);
    }
  };

  if (productsQuery.isError || categoriesQuery.isError || inventoryQuery.isError) {
    const error = productsQuery.error ?? categoriesQuery.error ?? inventoryQuery.error;
    return (
      <ErrorPanel
        error={error}
        retry={() => {
          void productsQuery.refetch();
          void categoriesQuery.refetch();
          void inventoryQuery.refetch();
        }}
      />
    );
  }

  return (
    <div className="grid min-w-0 items-start gap-4 min-[56.25rem]:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)]">
      <section
        aria-label="Chọn sản phẩm"
        className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
      >
        <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
                <Package aria-hidden className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">Chọn sản phẩm</h2>
                  {!productsQuery.isLoading && (
                    <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                      {filteredProducts.length} mặt hàng
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Giá bán và tồn kho được xác thực phía máy chủ.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                className={cn(inputClass, 'pl-10', search && 'pr-9')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm tên, SKU hoặc mã vạch..."
                aria-label="Tìm sản phẩm"
                autoComplete="off"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Xóa tìm kiếm sản phẩm"
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          <div
            role="group"
            aria-label="Lọc sản phẩm theo danh mục"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            <button
              type="button"
              aria-pressed={categoryId === ''}
              onClick={() => setCategoryId('')}
              className={cn(
                'min-h-9 shrink-0 rounded-xl border px-3 text-xs font-semibold transition-all',
                categoryId === ''
                  ? 'border-brand-600 bg-brand-600 text-white shadow-xs'
                  : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-800',
              )}
            >
              Tất cả danh mục
            </button>
            {categories.map((category) => {
              const selected = categoryId === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategoryId(selected ? '' : category.id)}
                  className={cn(
                    'min-h-9 shrink-0 rounded-xl border px-3 text-xs font-semibold transition-all',
                    selected
                      ? 'border-brand-600 bg-brand-600 text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-800',
                  )}
                >
                  {category.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {productsQuery.isLoading ? (
            <div role="status" className="grid gap-3 sm:grid-cols-2 min-[56.25rem]:grid-cols-3">
              <span className="sr-only">Đang tải sản phẩm...</span>
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="space-y-3 rounded-2xl border border-slate-200/80 p-3.5">
                  <div className="flex justify-between gap-2">
                    <Skeleton className="h-5 w-20 rounded-md" />
                    <Skeleton className="h-5 w-14 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-5 w-24" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <ManagementEmptyState
              className="rounded-none border-0 py-10 shadow-none"
              icon={search || categoryId ? <SearchX aria-hidden className="size-7" /> : <Package aria-hidden className="size-7" />}
              title={search || categoryId ? 'Không tìm thấy sản phẩm phù hợp' : 'Không có sản phẩm đang bán'}
              description={
                search || categoryId
                  ? 'Thử đổi từ khóa tìm kiếm hoặc chọn danh mục khác.'
                  : 'Chi nhánh này chưa có sản phẩm nào được bật bán trên POS.'
              }
              actions={
                search || categoryId ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11 rounded-xl"
                    onClick={() => {
                      setSearch('');
                      setCategoryId('');
                    }}
                  >
                    <RotateCcw aria-hidden className="size-4" />
                    <span>Đặt lại bộ lọc</span>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 min-[56.25rem]:grid-cols-3">
              {filteredProducts.map((product) => {
                const stock = stockByProduct.get(product.productId);
                const unavailable =
                  product.trackInventory &&
                  (inventoryQuery.isLoading || (stock?.availableQuantity ?? 0) <= 0);
                const lowStock =
                  product.trackInventory &&
                  stock !== undefined &&
                  stock.availableQuantity > 0 &&
                  stock.availableQuantity <= stock.reorderLevel;
                const inCartQty = cart[product.productId] ?? 0;

                return (
                  <button
                    key={product.productId}
                    type="button"
                    disabled={unavailable || checkoutMutation.isPending || transferInProgress}
                    onClick={() => setQuantity(product, inCartQty + 1)}
                    className={cn(
                      'group flex flex-col justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
                      inCartQty > 0
                        ? 'border-brand-500 bg-brand-50/45 ring-1 ring-brand-500/25'
                        : 'border-slate-200/90 bg-white hover:border-brand-300 hover:bg-brand-50/25 hover:shadow-xs',
                    )}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {product.categoryName}
                        </span>
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
                            unavailable
                              ? 'bg-red-50 text-red-700'
                              : lowStock
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700',
                          )}
                        >
                          {product.trackInventory
                            ? inventoryQuery.isLoading
                              ? 'Đang kiểm...'
                              : unavailable
                                ? 'Hết hàng'
                                : `Còn ${stock?.availableQuantity ?? 0} ${product.unit}`
                            : 'Không giới hạn'}
                        </span>
                      </div>

                      <p className="line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-brand-900">
                        {product.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">{product.sku}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <span className="text-base font-extrabold text-brand-700 tabular-nums">
                        {amount(product.sellingPrice)}
                      </span>
                      {inCartQty > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-2xs tabular-nums">
                          Trong giỏ: {inCartQty}
                        </span>
                      ) : (
                        <span className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition-colors group-hover:border-brand-300 group-hover:bg-brand-600 group-hover:text-white">
                          <Plus aria-hidden className="size-4" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <aside
        aria-label="Đơn hàng hiện tại"
        className="min-w-0 space-y-3 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 min-[56.25rem]:sticky min-[56.25rem]:top-20"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
              <ShoppingCart aria-hidden className="size-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">Đơn hàng hiện tại</h2>
          </div>
          <span className="rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 tabular-nums">
            {cartProducts.length} mặt hàng · {cartQuantity}
          </span>
        </div>

        <div className="max-h-64 space-y-2.5 overflow-y-auto pr-0.5">
          {cartProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
              <ShoppingBag aria-hidden className="size-7 text-slate-300" />
              <p className="text-xs font-medium text-slate-500">
                Chọn sản phẩm bên trái để thêm vào đơn hàng.
              </p>
            </div>
          ) : (
            cartProducts.map((product) => {
              const quantity = cart[product.productId] ?? 0;
              return (
                <div
                  key={product.productId}
                  className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-sm font-semibold text-slate-900 break-words">
                      {product.name}
                    </p>
                    <button
                      type="button"
                      disabled={checkoutMutation.isPending || transferInProgress}
                      onClick={() => setQuantity(product, 0)}
                      aria-label={`Xóa ${product.name}`}
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    >
                      <Trash2 aria-hidden className="size-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 tabular-nums">
                      {amount(product.sellingPrice)} / {product.unit}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                      <button
                        type="button"
                        className="grid size-7 place-items-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40"
                        disabled={checkoutMutation.isPending || transferInProgress}
                        onClick={() => setQuantity(product, quantity - 1)}
                        aria-label={`Giảm số lượng ${product.name}`}
                      >
                        <Minus aria-hidden className="size-3.5" />
                      </button>
                      <span className="min-w-6 text-center text-xs font-bold text-slate-900 tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        className="grid size-7 place-items-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40"
                        disabled={
                          checkoutMutation.isPending ||
                          transferInProgress ||
                          (product.trackInventory &&
                            quantity >= (stockByProduct.get(product.productId)?.availableQuantity ?? 0))
                        }
                        onClick={() => setQuantity(product, quantity + 1)}
                        aria-label={`Tăng số lượng ${product.name}`}
                      >
                        <Plus aria-hidden className="size-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {amount(product.sellingPrice * quantity)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <dl className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-sm font-semibold text-slate-600">Tổng thanh toán</dt>
            <dd className="text-xl font-black text-brand-700">{amount(estimatedTotal)}</dd>
          </div>
        </dl>

        <div className="space-y-3 border-t border-slate-100 pt-3">
          <div>
            <span className={labelClass}>Phương thức thanh toán</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'CASH', label: 'Tiền mặt', icon: Banknote },
                  { id: 'BANK_TRANSFER', label: 'Chuyển khoản', icon: QrCode },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const selected = paymentMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    disabled={checkoutMutation.isPending || transferInProgress}
                    onClick={() => {
                      setPaymentMethod(id);
                      setTransferRequest(null);
                      setTransferRevision((revision) => revision + 1);
                    }}
                    className={cn(
                      'flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all disabled:opacity-50',
                      selected
                        ? 'border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-600/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                    )}
                  >
                    <Icon aria-hidden className="size-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isCash ? (
            <div className="space-y-2.5">
              <div>
                <label className="block">
                  <span className={labelClass}>Tiền khách đưa</span>
                  <input
                    className={cn(inputClass, 'font-semibold tabular-nums')}
                    type="number"
                    min={0}
                    step={1000}
                    value={cashInput}
                    onChange={(event) => setCashInput(event.target.value)}
                    placeholder="Nhập số tiền..."
                  />
                </label>

                {quickCashOptions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {quickCashOptions.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCashInput(String(preset))}
                        className={cn(
                          'rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors tabular-nums',
                          cashInput === String(preset)
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-300 hover:bg-brand-50',
                        )}
                      >
                        {preset === estimatedTotal ? 'Đủ tiền' : amount(preset)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-sm">
                <span className="font-medium text-emerald-900">Tiền thối khách</span>
                <output className="font-bold text-emerald-700 tabular-nums">
                  {cartProducts.length > 0 && hasEnoughCash
                    ? amount(cashTendered - estimatedTotal)
                    : '—'}
                </output>
              </div>

              {cartProducts.length > 0 && cashInput !== '' && !hasEnoughCash && (
                <p role="status" className="text-xs font-medium text-red-600">
                  Nhập số tiền hợp lệ và đủ để thanh toán.
                </p>
              )}
            </div>
          ) : (
            transferInProgress && (
              <div className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-3.5 text-sm">
                {transferQuery.isFetching && !transfer && (
                  <p role="status" className="flex items-center gap-2 font-medium text-brand-800">
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                    <span>Đang tạo mã QR…</span>
                  </p>
                )}
                {transferQuery.isError && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p role="alert" className="text-xs font-medium text-red-700">
                      Không thể tạo mã QR. Kiểm tra số tiền hoặc cấu hình SePay.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl"
                      onClick={() => void transferQuery.refetch()}
                    >
                      Thử lại
                    </Button>
                  </div>
                )}
                {transfer && (
                  <>
                    <div className="mx-auto w-fit rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
                      <img
                        src={transfer.qrUrl}
                        alt="Mã QR chuyển khoản SePay"
                        className="size-44 rounded-xl"
                      />
                    </div>
                    <dl className="grid grid-cols-2 gap-2 rounded-xl border border-brand-100 bg-white p-3 text-xs break-words">
                      <div>
                        <dt className="text-slate-500">Ngân hàng</dt>
                        <dd className="font-bold text-slate-900">{transfer.bankCode}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Số tài khoản</dt>
                        <dd className="font-bold text-slate-900">{transfer.bankAccountNumber}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-slate-500">Chủ tài khoản</dt>
                        <dd className="font-bold text-slate-900">{transfer.accountHolderName}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Số tiền</dt>
                        <dd className="font-bold text-brand-700">{amount(transfer.amount)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Nội dung CK</dt>
                        <dd className="font-mono font-bold text-slate-900">{transfer.paymentCode}</dd>
                      </div>
                    </dl>
                    {transferStatus.data?.status === 'REVIEW' ? (
                      <p role="alert" className="rounded-xl bg-amber-100 p-2.5 text-xs font-medium text-amber-950">
                        Đã nhận giao dịch chuyển khoản. Đơn hàng cần được đối soát trước khi hoàn tất.
                      </p>
                    ) : (
                      <p role="status" className="flex items-center gap-2 text-xs font-medium text-brand-800">
                        <Loader2 aria-hidden className="size-3.5 animate-spin" />
                        <span>
                          {transferStatus.isError
                            ? 'Tạm thời chưa kiểm tra được. Hệ thống sẽ thử lại.'
                            : 'Đang chờ SePay xác nhận chuyển khoản…'}
                        </span>
                      </p>
                    )}
                  </>
                )}
              </div>
            )
          )}
        </div>

        {(hasInsufficientTrackedStock || hasUnavailableCartProduct) && (
          <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
            {hasUnavailableCartProduct
              ? 'Một sản phẩm trong giỏ không còn được bán tại chi nhánh này. Hãy xóa sản phẩm đó trước khi thanh toán.'
              : 'Số lượng trong giỏ đang cao hơn tồn kho khả dụng mới nhất. Hãy giảm số lượng trước khi thanh toán.'}
          </p>
        )}

        {hasPermission(P.SALES_CREATE) && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              disabled={(!transferInProgress && cartProducts.length === 0) || checkoutMutation.isPending}
              onClick={() => {
                if (
                  !window.confirm(
                    transfer
                      ? 'Đóng đơn đang chờ? Nếu khách chuyển khoản theo QR này, hệ thống vẫn xử lý giao dịch.'
                      : 'Hủy đơn hiện tại?',
                  )
                ) {
                  return;
                }
                setCart({});
                setCartProductSnapshots({});
                clearCustomer();
                setBookingId('');
                setNotes('');
                setCashInput('');
                setPaymentMethod('CASH');
                setTransferRequest(null);
                setSavedTransfer(null);
                sessionStorage.removeItem(transferStorageKey);
              }}
            >
              {transfer ? 'Đóng đơn chờ' : 'Hủy đơn'}
            </Button>
            <Button
              type="button"
              size="sm"
              className="min-h-11 rounded-xl"
              onClick={checkout}
              loading={checkoutMutation.isPending}
              disabled={
                cartProducts.length === 0 ||
                checkoutMutation.isPending ||
                transferInProgress ||
                (isCash ? !hasEnoughCash : !canRequestQr) ||
                hasInsufficientTrackedStock ||
                hasUnavailableCartProduct ||
                productsQuery.isLoading ||
                inventoryQuery.isLoading
              }
            >
              <Check aria-hidden className="size-4" />
              <span>{isCash ? 'Thanh toán' : 'Tạo mã QR'}</span>
            </Button>
          </div>
        )}

        <details className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-600 select-none">
            Thông tin đơn hàng (không bắt buộc)
          </summary>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <div className="relative block sm:col-span-2">
              <label className="block">
                <span className={labelClass}>Khách hàng (không bắt buộc)</span>
                <input
                  className={inputClass}
                  role="combobox"
                  aria-label="Tìm khách hàng"
                  aria-autocomplete="list"
                  aria-expanded={
                    !selectedCustomer &&
                    customerSearch.trim() === debouncedCustomerSearch &&
                    debouncedCustomerSearch.length >= 2
                  }
                  aria-controls="pos-customer-results"
                  aria-activedescendant={
                    activeCustomerIndex >= 0 ? `pos-customer-option-${activeCustomerIndex}` : undefined
                  }
                  value={customerSearch}
                  onChange={(event) => {
                    setSelectedCustomer(null);
                    setActiveCustomerIndex(-1);
                    setCustomerSearch(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' && customerOptions.length > 0) {
                      event.preventDefault();
                      setActiveCustomerIndex((index) => Math.min(index + 1, customerOptions.length - 1));
                    } else if (event.key === 'ArrowUp' && customerOptions.length > 0) {
                      event.preventDefault();
                      setActiveCustomerIndex((index) => Math.max(index - 1, 0));
                    } else if (event.key === 'Enter' && activeCustomerIndex >= 0) {
                      event.preventDefault();
                      const customer = customerOptions[activeCustomerIndex];
                      if (customer) selectCustomer(customer);
                    } else if (event.key === 'Escape') {
                      setActiveCustomerIndex(-1);
                      setDebouncedCustomerSearch('');
                    }
                  }}
                  placeholder="Tìm theo tên hoặc số điện thoại"
                  autoComplete="off"
                  disabled={checkoutMutation.isPending || transferInProgress}
                />
              </label>

              {selectedCustomer && (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  <span className="flex items-center gap-1.5 font-medium">
                    <UserCheck aria-hidden className="size-3.5 shrink-0" />
                    <span>
                      {selectedCustomer.fullName} · {selectedCustomer.phoneNumber}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="font-bold underline"
                    onClick={clearCustomer}
                    disabled={checkoutMutation.isPending || transferInProgress}
                  >
                    Bỏ chọn
                  </button>
                </div>
              )}

              {!selectedCustomer &&
                customerSearch.trim() === debouncedCustomerSearch &&
                debouncedCustomerSearch.length >= 2 && (
                  <ul
                    id="pos-customer-results"
                    role="listbox"
                    className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
                  >
                    {customerQuery.isLoading ? (
                      <li role="status" className="p-3 text-xs text-slate-500">
                        Đang tìm khách hàng...
                      </li>
                    ) : customerQuery.isError ? (
                      <li className="p-2">
                        <ErrorPanel error={customerQuery.error} retry={() => void customerQuery.refetch()} />
                      </li>
                    ) : customerOptions.length ? (
                      customerOptions.map((customer, index) => (
                        <li
                          key={customer.id}
                          id={`pos-customer-option-${index}`}
                          role="option"
                          aria-selected={activeCustomerIndex === index}
                          className={cn(
                            'cursor-pointer rounded-lg px-3 py-2 text-sm hover:bg-brand-50',
                            activeCustomerIndex === index && 'bg-brand-50',
                          )}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActiveCustomerIndex(index)}
                          onClick={() => selectCustomer(customer)}
                        >
                          <span className="block font-semibold text-slate-800">{customer.fullName}</span>
                          <span className="block text-xs text-slate-500">
                            {customer.phoneNumber}
                            {customer.membershipLevelName ? ` · ${customer.membershipLevelName}` : ''}
                            {customer.isGuest ? ' · Khách vãng lai' : ''}
                          </span>
                        </li>
                      ))
                    ) : (
                      <li className="p-3 text-xs text-slate-500">Không tìm thấy khách hàng.</li>
                    )}
                  </ul>
                )}
            </div>

            <label className="block">
              <span className={labelClass}>Mã Booking (không bắt buộc)</span>
              <input
                className={inputClass}
                value={bookingId}
                onChange={(event) => setBookingId(event.target.value.trim())}
                placeholder="UUID booking cùng chi nhánh"
                pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}"
                title="Nhập mã UUID của booking thuộc chi nhánh này."
                disabled={checkoutMutation.isPending || transferInProgress}
              />
            </label>

            <label className="block">
              <span className={labelClass}>Ghi chú</span>
              <input
                className={inputClass}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Ghi chú đơn hàng..."
                disabled={transferInProgress}
              />
            </label>

            <p className="text-[11px] text-slate-500 sm:col-span-2">
              Máy chủ xác nhận booking thuộc chi nhánh và khách hàng đã chọn.
            </p>
          </div>
        </details>

        {completedOrder && (
          <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5">
            <div className="flex items-start gap-2.5 text-sm text-emerald-950" role="status" aria-live="polite">
              <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold">
                  Thanh toán hoàn tất · {completedOrder.orderCode}
                  {completedOrderBranchId !== branchId && ` · Chi nhánh ${completedOrderBranchId}`}
                </p>
                <p className="text-xs">
                  Tổng tiền: <strong>{amount(completedOrder.totalAmount)}</strong> ·{' '}
                  {formatSalesPaymentMethod(completedOrder.paymentMethodCode)}
                </p>
                {completedChange !== null && (
                  <p className="text-xs">
                    Tiền thừa: <strong>{amount(completedChange)}</strong>
                  </p>
                )}
              </div>
            </div>

            {completedOrder.invoiceId ? (
              <div className="flex flex-wrap gap-2">
                {hasPermission(P.SALES_INVOICE_VIEW) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-xl bg-white"
                    onClick={() => void openInvoice(completedOrder.invoiceId!, 'preview')}
                  >
                    <Printer aria-hidden className="size-3.5" />
                    <span>Xem hóa đơn</span>
                  </Button>
                )}
                {hasPermission(P.SALES_INVOICE_PRINT) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-xl bg-white"
                    onClick={() => void openInvoice(completedOrder.invoiceId!, 'download')}
                  >
                    <Download aria-hidden className="size-3.5" />
                    <span>Tải PDF</span>
                  </Button>
                )}
                {hasPermission(P.SALES_INVOICE_PRINT) && (
                  <Button
                    size="sm"
                    variant="primary"
                    className="h-9 rounded-xl"
                    onClick={() => void openInvoice(completedOrder.invoiceId!, 'print')}
                  >
                    <Printer aria-hidden className="size-3.5" />
                    <span>In hóa đơn</span>
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-xs text-amber-800">
                Đơn hàng đã hoàn tất nhưng chưa có mã hóa đơn để in.
              </p>
            )}
          </div>
        )}

        {invoicePreviewUrl && (
          <section aria-label="Xem trước PDF hóa đơn" className="space-y-2">
            <h3 className="text-sm font-bold text-slate-800">Xem trước hóa đơn</h3>
            <iframe
              title="Xem trước PDF hóa đơn"
              src={invoicePreviewUrl}
              className="h-[55vh] min-h-80 w-full rounded-xl border border-slate-200"
            />
          </section>
        )}
      </aside>
    </div>
  );
};

export default CommercePage;
