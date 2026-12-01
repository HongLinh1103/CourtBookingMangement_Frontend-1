import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SearchX,
  Tags,
  X,
} from 'lucide-react';
import { ManagementEmptyState } from '@/components/management/ManagementEmptyState';
import { StatCard, StatCardGrid, StatCardSkeleton } from '@/components/management/StatCard';
import { StatusBadge } from '@/components/management/StatusBadge';
import { TablePagination } from '@/components/management/TablePagination';
import { TableSkeleton } from '@/components/management/TableSkeleton';
import { tableStyles } from '@/components/management/table-styles';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuthorization } from '@/features/auth/authorization';
import { queryClient } from '@/lib/query-client';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { PERMISSIONS as P } from '@/shared/constants/permissions';
import { posSalesApi } from '../api';
import { loadInventory } from '../inventory-overview';
import type { Product } from '../types';

type StatusFilter = 'all' | 'active' | 'inactive';

const controlClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:opacity-60';

const formInputClass =
  'h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20';

const formLabelClass = 'mb-1.5 block text-sm font-semibold text-slate-700';

const currency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });

const formatAmount = (value: number) => currency.format(value);
const formatQty = (value: number) => numberFormat.format(value);

const invalidateCatalogViews = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'categories'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'catalog-products'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'branch-products'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'catalog'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'products'] }),
  ]);

function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
    return 'Bạn không có quyền truy cập dữ liệu hoặc chi nhánh này.';
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

function notifyError(error: unknown) {
  toast.error('Không thể hoàn tất', getErrorMessage(error));
}

export const ProductsSection = ({ branchId }: { branchId: string }) => {
  const { hasPermission } = useAuthorization();
  const canViewInventory = hasPermission(P.INVENTORY_VIEW);
  const canCreate = hasPermission(P.PRODUCT_CREATE);
  const canUpdate = hasPermission(P.PRODUCT_UPDATE);
  const canDeactivate = hasPermission(P.PRODUCT_DEACTIVATE);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDeactivate, setToDeactivate] = useState<Product | null>(null);

  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [supplierName, setSupplierName] = useState<string>();
  const [unit, setUnit] = useState('cái');
  const [cost, setCost] = useState('');
  const [price, setPrice] = useState('');
  const [trackInventory, setTrackInventory] = useState(true);
  const [active, setActive] = useState(true);

  const categoriesQuery = useQuery({
    queryKey: ['pos-sales', 'management', 'categories'],
    queryFn: () => posSalesApi.getCategories(),
  });

  const balances = useQuery({
    queryKey: ['pos-sales', 'management', 'inventory', branchId, 'product-list'],
    queryFn: () => loadInventory((pageNumber) => posSalesApi.getInventory(branchId, { page: pageNumber })),
    enabled: Boolean(branchId) && canViewInventory,
  });

  const suppliersQuery = useQuery({
    queryKey: ['pos-sales', 'management', 'product-suppliers', branchId],
    queryFn: () => posSalesApi.getProductSuppliers(branchId),
    enabled: Boolean(branchId) && canViewInventory,
  });

  const criteria = {
    search: search.trim() || undefined,
    categoryId: categoryFilter || undefined,
    isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
    page,
    pageSize,
  };

  const productsQuery = useQuery({
    queryKey: ['pos-sales', 'management', 'catalog-products', criteria],
    queryFn: () => posSalesApi.searchCatalogProducts(criteria),
  });

  const stockByProduct = useMemo(
    () => new Map(balances.data?.map((item) => [item.productId, item.quantityOnHand])),
    [balances.data],
  );

  const resetForm = () => {
    setEditing(null);
    setCategoryId('');
    setName('');
    setDescription('');
    setSupplierName(undefined);
    setUnit('cái');
    setCost('');
    setPrice('');
    setTrackInventory(true);
    setActive(true);
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setFormOpen(true);
    setEditing(product);
    setCategoryId(product.categoryId);
    setSupplierName(undefined);
    setName(product.name);
    setDescription(product.description ?? '');
    setUnit(product.unit);
    setCost(product.defaultCostPrice === null ? '' : String(product.defaultCostPrice));
    setPrice(String(product.defaultSellingPrice));
    setTrackInventory(product.trackInventory);
    setActive(product.isActive);
  };

  const save = useMutation({
    mutationFn: () => {
      const input = {
        categoryId,
        sku: editing?.sku ?? `SP-${crypto.randomUUID().replaceAll('-', '').toUpperCase()}`,
        barcode: editing?.barcode ?? undefined,
        name: name.trim(),
        description: description.trim() || undefined,
        unit: unit.trim(),
        supplierName: supplierName?.trim() || undefined,
        defaultCostPrice: cost ? Number(cost) : undefined,
        defaultSellingPrice: Number(price),
        trackInventory,
        isActive: active,
      };
      return editing
        ? posSalesApi.updateProduct(editing.id, input)
        : posSalesApi.createProduct(input);
    },
    onSuccess: async () => {
      await invalidateCatalogViews();
      toast.success(editing ? 'Sản phẩm đã được cập nhật.' : 'Sản phẩm đã được tạo.');
      resetForm();
      setFormOpen(false);
    },
    onError: notifyError,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => posSalesApi.deactivateProduct(id),
    onSuccess: async () => {
      await invalidateCatalogViews();
      setToDeactivate(null);
      toast.success('Đã ngừng hoạt động sản phẩm.');
    },
    onError: notifyError,
  });

  const reactivate = useMutation({
    mutationFn: (product: Product) =>
      posSalesApi.updateProduct(product.id, {
        categoryId: product.categoryId,
        sku: product.sku,
        barcode: product.barcode ?? undefined,
        name: product.name,
        description: product.description ?? undefined,
        unit: product.unit,
        supplierName: product.supplierName ?? suppliersQuery.data?.[product.id] ?? undefined,
        defaultCostPrice: product.defaultCostPrice ?? undefined,
        defaultSellingPrice: product.defaultSellingPrice,
        trackInventory: product.trackInventory,
        isActive: true,
      }),
    onSuccess: async () => {
      await invalidateCatalogViews();
      toast.success('Đã kích hoạt lại sản phẩm.');
    },
    onError: notifyError,
  });

  const items = useMemo(() => productsQuery.data?.items ?? [], [productsQuery.data?.items]);
  const metadata = productsQuery.data?.metadata;
  const totalCount = metadata?.totalCount ?? items.length;
  const isMultiPage = (metadata?.totalPages ?? 1) > 1;
  const scopeSuffix = isMultiPage ? ' (trang)' : '';

  const activeCount = useMemo(() => items.filter((item) => item.isActive).length, [items]);
  const inactiveCount = items.length - activeCount;
  const hasActiveFilters = Boolean(search.trim() || categoryFilter || statusFilter !== 'all');

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setStatusFilter('all');
    setPage(1);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!categoryId) {
      toast.error('Thiếu thông tin', 'Vui lòng chọn danh mục sản phẩm.');
      return;
    }
    save.mutate();
  };

  const activeCategories = useMemo(
    () => (categoriesQuery.data ?? []).filter((category) => category.isActive),
    [categoriesQuery.data],
  );

  const isLoading = productsQuery.isLoading || categoriesQuery.isLoading;

  return (
    <div className="space-y-5">
      {isLoading ? (
        <StatCardGrid className="lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </StatCardGrid>
      ) : (
        <StatCardGrid className="lg:grid-cols-3">
          <StatCard
            label="Tổng sản phẩm"
            value={formatQty(totalCount)}
            icon={Package}
            tone="neutral"
          />
          <StatCard
            label={`Đang hoạt động${scopeSuffix}`}
            value={formatQty(activeCount)}
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label={`Đã ngưng${scopeSuffix}`}
            value={formatQty(inactiveCount)}
            icon={EyeOff}
            tone={inactiveCount > 0 ? 'warning' : 'neutral'}
          />
        </StatCardGrid>
      )}

      <section
        aria-label="Danh sách sản phẩm"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
              <Package aria-hidden className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Danh sách sản phẩm
                </h2>
                {productsQuery.data && (
                  <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    {formatQty(totalCount)} sản phẩm
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Quản lý danh mục hàng hóa, giá nhập, giá bán, tồn kho và nhà cung cấp trên POS.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              disabled={productsQuery.isFetching}
              onClick={() => void productsQuery.refetch()}
            >
              <RefreshCw
                aria-hidden
                className={cn('size-4', productsQuery.isFetching && 'animate-spin')}
              />
              <span>Làm mới</span>
            </Button>

            {canCreate && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="min-h-11 rounded-xl"
                onClick={openCreate}
              >
                <Plus aria-hidden className="size-4" strokeWidth={2.5} />
                <span>Thêm sản phẩm mới</span>
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-2xs">
              {(
                [
                  { key: 'all', label: 'Tất cả' },
                  { key: 'active', label: 'Đang hoạt động' },
                  { key: 'inactive', label: 'Đã ngưng' },
                ] as const
              ).map((tab) => {
                const isSelected = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setPage(1);
                    }}
                    className={cn(
                      'inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold transition-all sm:text-sm',
                      isSelected
                        ? 'bg-brand-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-xl"
                onClick={resetFilters}
              >
                <RotateCcw aria-hidden className="size-3.5" />
                <span>Đặt lại bộ lọc</span>
              </Button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                aria-label="Tìm theo mã sản phẩm, tên hoặc danh mục"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo mã sản phẩm, SKU hoặc tên..."
                className={cn(controlClass, 'pl-10', search && 'pr-9')}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              )}
            </div>

            <Select
              value={categoryFilter || '__all__'}
              disabled={categoriesQuery.isLoading || categoriesQuery.isError}
              onValueChange={(nextValue) => {
                setCategoryFilter(nextValue === '__all__' ? '' : nextValue);
                setPage(1);
              }}
            >
              <SelectTrigger
                aria-label="Danh mục"
                className="group h-10 w-full rounded-xl border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 shadow-none transition-all hover:border-slate-300 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Tags aria-hidden className="size-4 shrink-0 text-slate-400" />
                  <SelectValue placeholder="Tất cả danh mục" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                <SelectItem value="__all__">Tất cả danh mục</SelectItem>
                {categoriesQuery.data?.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {(balances.isError || suppliersQuery.isError) && (
          <div className="space-y-2 border-b border-red-100 bg-red-50/70 px-4 py-3 text-sm text-red-700 sm:px-5">
            {balances.isError && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{getErrorMessage(balances.error)}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => void balances.refetch()}>
                  <RefreshCw aria-hidden className="size-3.5" />
                  <span>Thử lại</span>
                </Button>
              </div>
            )}
            {suppliersQuery.isError && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{getErrorMessage(suppliersQuery.error)}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void suppliersQuery.refetch()}
                >
                  <RefreshCw aria-hidden className="size-3.5" />
                  <span>Thử lại</span>
                </Button>
              </div>
            )}
          </div>
        )}

        {isLoading ? (
          <div role="status" className="p-4">
            <span className="sr-only">Đang tải sản phẩm...</span>
            <TableSkeleton rows={6} />
          </div>
        ) : productsQuery.isError || categoriesQuery.isError ? (
          <div role="alert" className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="grid size-14 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
              <AlertTriangle aria-hidden className="size-7" />
            </div>
            <p className="text-sm font-medium text-slate-700">
              {getErrorMessage(productsQuery.error ?? categoriesQuery.error)}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              onClick={() => {
                if (productsQuery.isError) void productsQuery.refetch();
                if (categoriesQuery.isError) void categoriesQuery.refetch();
              }}
            >
              <RefreshCw aria-hidden className="size-4" />
              <span>Thử lại</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          <ManagementEmptyState
            className="rounded-none border-0 shadow-none"
            icon={
              hasActiveFilters ? (
                <SearchX aria-hidden className="size-7" />
              ) : (
                <Package aria-hidden className="size-7" />
              )
            }
            title={hasActiveFilters ? 'Không có sản phẩm phù hợp' : 'Chưa có sản phẩm nào'}
            description={
              hasActiveFilters
                ? 'Hãy thử thay đổi từ khóa tìm kiếm, danh mục hoặc trạng thái sản phẩm.'
                : 'Thêm sản phẩm đầu tiên để bắt đầu bán hàng và quản lý tồn kho POS.'
            }
            actions={
              hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  onClick={resetFilters}
                >
                  <RotateCcw aria-hidden className="size-4" />
                  <span>Đặt lại bộ lọc</span>
                </Button>
              ) : canCreate ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  onClick={openCreate}
                >
                  <Plus aria-hidden className="size-4" />
                  <span>Thêm sản phẩm mới</span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[920px] border-collapse text-left">
                <thead className={tableStyles.head}>
                  <tr>
                    <th className={tableStyles.th}>Sản phẩm</th>
                    <th className={tableStyles.th}>Danh mục</th>
                    <th className={tableStyles.th}>Đơn vị</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Giá nhập</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Giá bán</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Tồn kho</th>
                    <th className={tableStyles.th}>Nhà cung cấp</th>
                    <th className={tableStyles.th}>Trạng thái</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className={tableStyles.body}>
                  {items.map((product) => {
                    const stockQty = stockByProduct.get(product.id);
                    const supplier = product.supplierName ?? suppliersQuery.data?.[product.id];
                    return (
                      <tr key={product.id} className={tableStyles.row}>
                        <td className={tableStyles.td}>
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-semibold text-slate-900">{product.name}</p>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="rounded-md border border-slate-200 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                {product.productCode}
                              </span>
                              {product.description && (
                                <span className="line-clamp-1 max-w-52">{product.description}</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className={tableStyles.td}>
                          <span className="inline-flex items-center rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {product.categoryName}
                          </span>
                        </td>
                        <td className={tableStyles.td}>
                          <span className="text-slate-600">{product.unit}</span>
                        </td>
                        <td className={cn(tableStyles.td, 'text-right tabular-nums text-slate-600')}>
                          {product.defaultCostPrice == null
                            ? '—'
                            : formatAmount(product.defaultCostPrice)}
                        </td>
                        <td className={cn(tableStyles.td, 'text-right font-bold text-slate-900 tabular-nums')}>
                          {formatAmount(product.defaultSellingPrice)}
                        </td>
                        <td className={cn(tableStyles.td, 'text-right tabular-nums')}>
                          {stockQty === undefined ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <span
                              className={cn(
                                'inline-flex min-w-8 items-center justify-center rounded-lg px-2 py-0.5 text-xs font-bold',
                                stockQty <= 0
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-emerald-50 text-emerald-700',
                              )}
                            >
                              {formatQty(stockQty)}
                            </span>
                          )}
                        </td>
                        <td className={tableStyles.td}>
                          {supplier ? (
                            <span className="font-medium text-slate-700">{supplier}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className={tableStyles.td}>
                          <StatusBadge status={product.isActive ? 'active' : 'inactive'}>
                            {product.isActive ? 'Hoạt động' : 'Đã ngưng'}
                          </StatusBadge>
                        </td>
                        <td className={cn(tableStyles.td, 'text-right')}>
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canUpdate && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-9 rounded-xl px-3"
                                onClick={() => openEdit(product)}
                              >
                                <Pencil aria-hidden className="size-3.5" />
                                <span>Sửa</span>
                              </Button>
                            )}
                            {canDeactivate && product.isActive && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-9 rounded-xl px-3 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                onClick={() => setToDeactivate(product)}
                              >
                                <EyeOff aria-hidden className="size-3.5" />
                                <span>Ngừng</span>
                              </Button>
                            )}
                            {canUpdate && !product.isActive && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={reactivate.isPending}
                                className="h-9 rounded-xl px-3 text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50"
                                onClick={() => reactivate.mutate(product)}
                              >
                                <CheckCircle2 aria-hidden className="size-3.5" />
                                <span>Kích hoạt</span>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className={tableStyles.mobileList}>
              {items.map((product) => {
                const stockQty = stockByProduct.get(product.id);
                const supplier = product.supplierName ?? suppliersQuery.data?.[product.id];
                return (
                  <li key={product.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                        {product.productCode}
                      </span>
                      <StatusBadge status={product.isActive ? 'active' : 'inactive'}>
                        {product.isActive ? 'Hoạt động' : 'Đã ngưng'}
                      </StatusBadge>
                    </div>

                    <div>
                      <p className="font-semibold text-slate-900">{product.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {product.categoryName} · {product.unit}
                        {supplier ? ` · NCC: ${supplier}` : ''}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-center text-xs">
                      <div>
                        <p className="text-slate-500">Giá nhập</p>
                        <p className="mt-0.5 font-semibold text-slate-700 tabular-nums">
                          {product.defaultCostPrice == null
                            ? '—'
                            : formatAmount(product.defaultCostPrice)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Giá bán</p>
                        <p className="mt-0.5 font-bold text-slate-900 tabular-nums">
                          {formatAmount(product.defaultSellingPrice)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Tồn kho</p>
                        <p className="mt-0.5 font-bold text-emerald-700 tabular-nums">
                          {stockQty === undefined ? '—' : formatQty(stockQty)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {canUpdate && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-11 flex-1 rounded-xl"
                          onClick={() => openEdit(product)}
                        >
                          <Pencil aria-hidden className="size-4" />
                          <span>Sửa</span>
                        </Button>
                      )}
                      {canDeactivate && product.isActive && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-11 flex-1 rounded-xl hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          onClick={() => setToDeactivate(product)}
                        >
                          <EyeOff aria-hidden className="size-4" />
                          <span>Ngừng</span>
                        </Button>
                      )}
                      {canUpdate && !product.isActive && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={reactivate.isPending}
                          className="min-h-11 flex-1 rounded-xl text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50"
                          onClick={() => reactivate.mutate(product)}
                        >
                          <CheckCircle2 aria-hidden className="size-4" />
                          <span>Kích hoạt</span>
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {metadata && (
          <TablePagination
            pageNumber={page}
            pageSize={pageSize}
            totalCount={metadata.totalCount}
            totalPages={metadata.totalPages}
            itemsLabel="sản phẩm"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}
      </section>

      {toDeactivate && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !deactivate.isPending) setToDeactivate(null);
          }}
        >
          <DialogContent closeDisabled={deactivate.isPending} className="sm:max-w-md">
            <DialogHeader>
              <div className="flex items-start gap-3 pr-6">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-red-200 bg-red-50 text-red-600">
                  <AlertTriangle aria-hidden className="size-5" />
                </div>
                <div>
                  <DialogTitle>Xác nhận ngừng hoạt động</DialogTitle>
                  <DialogDescription className="mt-1">
                    Bạn có muốn ngừng hoạt động sản phẩm “{toDeactivate.name}”? Sản phẩm sẽ tạm ẩn khỏi màn hình bán hàng POS.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <DialogFooter className="gap-2 pt-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 rounded-xl"
                disabled={deactivate.isPending}
                onClick={() => setToDeactivate(null)}
              >
                Quay lại
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="min-h-11 rounded-xl"
                disabled={deactivate.isPending}
                onClick={() => deactivate.mutate(toDeactivate.id)}
              >
                {deactivate.isPending ? (
                  <>
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : (
                  'Xác nhận ngừng'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {formOpen && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !save.isPending) setFormOpen(false);
          }}
        >
          <DialogContent
            closeDisabled={save.isPending}
            className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
          >
            <DialogHeader>
              <div className="flex items-start gap-3 pr-6">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
                  <Package aria-hidden className="size-5" />
                </div>
                <div>
                  <DialogTitle>
                    {editing ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm mới'}
                  </DialogTitle>
                  <DialogDescription className="mt-1">
                    Nhập thông tin danh mục, giá bán, đơn vị và tùy chọn theo dõi tồn kho.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form className="space-y-4 pt-1" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className={formLabelClass}>Danh mục</span>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger
                      aria-label="Danh mục sản phẩm"
                      className="h-11 w-full rounded-xl border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 shadow-none focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0"
                    >
                      <SelectValue placeholder="Chọn danh mục" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                      {activeCategories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <label className="block">
                  <span className={formLabelClass}>Tên sản phẩm</span>
                  <input
                    className={formInputClass}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="VD: Nước suối Aquafina 500ml"
                    required
                  />
                </label>

                <label className="block">
                  <span className={formLabelClass}>Nhà cung cấp</span>
                  <input
                    className={formInputClass}
                    maxLength={200}
                    value={
                      supplierName ??
                      (editing ? editing.supplierName ?? suppliersQuery.data?.[editing.id] : undefined) ??
                      ''
                    }
                    onChange={(event) => setSupplierName(event.target.value)}
                    placeholder="VD: Công ty TNHH ABC"
                  />
                </label>

                <label className="block">
                  <span className={formLabelClass}>Đơn vị</span>
                  <input
                    className={formInputClass}
                    value={unit}
                    onChange={(event) => setUnit(event.target.value)}
                    placeholder="VD: chai, ống, cái"
                    required
                  />
                </label>

                <label className="block">
                  <span className={formLabelClass}>Giá nhập (VNĐ)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    className={formInputClass}
                    value={cost}
                    onChange={(event) => setCost(event.target.value)}
                    placeholder="0"
                  />
                </label>

                <label className="block">
                  <span className={formLabelClass}>Giá bán (VNĐ)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    className={formInputClass}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    placeholder="0"
                    required
                  />
                </label>
              </div>

              <label className="block">
                <span className={formLabelClass}>Mô tả</span>
                <textarea
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Mô tả ngắn gọn về sản phẩm..."
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div>
                    <span className="block text-sm font-semibold text-slate-800">
                      Theo dõi tồn kho
                    </span>
                    <span className="block text-xs text-slate-500">
                      Tự động trừ tồn khi bán hàng POS
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={trackInventory}
                    onChange={(event) => setTrackInventory(event.target.checked)}
                    className="size-4 cursor-pointer rounded border-slate-300 accent-brand-600"
                  />
                </label>

                <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div>
                    <span className="block text-sm font-semibold text-slate-800">
                      Đang hoạt động
                    </span>
                    <span className="block text-xs text-slate-500">
                      Cho phép hiển thị trong danh mục POS
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(event) => setActive(event.target.checked)}
                    className="size-4 cursor-pointer rounded border-slate-300 accent-brand-600"
                  />
                </label>
              </div>

              <DialogFooter className="gap-2 pt-2 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={save.isPending}
                  onClick={() => setFormOpen(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={save.isPending || !activeCategories.length}
                >
                  {save.isPending ? (
                    <>
                      <Loader2 aria-hidden className="size-4 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <Save aria-hidden className="size-4" />
                      <span>Lưu sản phẩm</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
