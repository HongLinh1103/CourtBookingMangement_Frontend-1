import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Loader2,
  PackageCheck,
  PackageX,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SearchX,
  SlidersHorizontal,
  Tags,
  TriangleAlert,
  X,
} from 'lucide-react';
import { paths } from '@/app/router/paths';
import { ManagementEmptyState } from '@/components/management/ManagementEmptyState';
import { StatCard, StatCardGrid, StatCardSkeleton } from '@/components/management/StatCard';
import { StatusBadge, type StatusBadgeVariant } from '@/components/management/StatusBadge';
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
import {
  adjustmentTypes,
  validateAdjustment,
  type AdjustmentType,
} from '../inventory-adjustment';
import { isValidReorderLevel } from '../inventory-overview';
import type { InventoryBalance } from '../types';

type StockStateCode = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

const STOCK_STATUS_META: Record<
  StockStateCode,
  { label: string; badge: StatusBadgeVariant }
> = {
  IN_STOCK: { label: 'Còn hàng', badge: 'active' },
  LOW_STOCK: { label: 'Sắp hết', badge: 'pending' },
  OUT_OF_STOCK: { label: 'Hết hàng', badge: 'blocked' },
};

const controlClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:opacity-60';

const selectTriggerClass =
  'group h-10 w-full rounded-xl border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 shadow-none transition-all hover:border-slate-300 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0';

const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });
const formatQty = (value: number) => numberFormat.format(value);

function getStockState(item: InventoryBalance): StockStateCode {
  if (item.availableQuantity <= 0 || item.quantityOnHand <= 0) return 'OUT_OF_STOCK';
  return item.availableQuantity <= item.reorderLevel || item.quantityOnHand <= item.reorderLevel
    ? 'LOW_STOCK'
    : 'IN_STOCK';
}

function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
    return 'Bạn không có quyền truy cập dữ liệu hoặc chi nhánh này.';
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

const invalidateInventory = (branchId: string) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'inventory', branchId] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'movements', branchId] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'inventory', branchId] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'movements', branchId] }),
  ]);

export const InventorySection = ({ branchId }: { branchId: string }) => {
  const { hasPermission } = useAuthorization();
  const canReceive = hasPermission(P.INVENTORY_RECEIVE);
  const canAdjust = hasPermission(P.INVENTORY_ADJUST);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stockStatus, setStockStatus] = useState<'' | StockStateCode>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [adjustTarget, setAdjustTarget] = useState<InventoryBalance | null>(null);
  const [movementType, setMovementType] = useState<AdjustmentType>('ADJUSTMENT_IN');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNotes, setAdjustNotes] = useState('');

  const [reorderTarget, setReorderTarget] = useState<InventoryBalance | null>(null);
  const [reorderValue, setReorderValue] = useState('');

  const categories = useQuery({
    queryKey: ['pos-sales', 'management', 'inventory', branchId, 'categories'],
    queryFn: () => posSalesApi.getInventoryCategories(branchId),
  });

  const criteria = {
    search: search.trim() || undefined,
    categoryId: categoryId || undefined,
    stockStatus: stockStatus || undefined,
    page,
    pageSize,
  };

  const inventory = useQuery({
    queryKey: ['pos-sales', 'management', 'inventory', branchId, criteria],
    queryFn: () => posSalesApi.getInventory(branchId, criteria),
  });

  const adjustMutation = useMutation({
    mutationFn: () => {
      if (!adjustTarget) throw new Error('Không tìm thấy sản phẩm.');
      return posSalesApi.adjustInventory(branchId, {
        productId: adjustTarget.productId,
        movementType,
        quantity: Number(adjustQty),
        notes: adjustNotes.trim(),
      });
    },
    onSuccess: async () => {
      await invalidateInventory(branchId);
      toast.success('Đã điều chỉnh tồn kho.');
      setAdjustTarget(null);
    },
    onError: (error) => toast.error('Không thể hoàn tất', getErrorMessage(error)),
  });

  const reorderMutation = useMutation({
    mutationFn: () => {
      if (!reorderTarget) throw new Error('Không tìm thấy sản phẩm.');
      return posSalesApi.setReorderLevel(branchId, reorderTarget.productId, Number(reorderValue));
    },
    onSuccess: async () => {
      await invalidateInventory(branchId);
      toast.success('Đã cập nhật định mức tồn tối thiểu.');
      setReorderTarget(null);
    },
    onError: (error) => toast.error('Không thể hoàn tất', getErrorMessage(error)),
  });

  const items = useMemo(() => inventory.data?.items ?? [], [inventory.data?.items]);
  const metadata = inventory.data?.metadata;
  const totalCount = metadata?.totalCount ?? items.length;
  const isMultiPage = (metadata?.totalPages ?? 1) > 1;
  const scopeSuffix = isMultiPage ? ' (trang)' : '';

  const counts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const item of items) {
      const state = getStockState(item);
      if (state === 'IN_STOCK') inStock += 1;
      else if (state === 'LOW_STOCK') lowStock += 1;
      else outOfStock += 1;
    }
    return { inStock, lowStock, outOfStock };
  }, [items]);

  const hasActiveFilters = Boolean(search.trim() || categoryId || stockStatus);

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setStockStatus('');
    setPage(1);
  };

  const openAdjust = (item: InventoryBalance) => {
    setAdjustTarget(item);
    setMovementType('ADJUSTMENT_IN');
    setAdjustQty('');
    setAdjustNotes('');
  };

  const openReorder = (item: InventoryBalance) => {
    setReorderTarget(item);
    setReorderValue(String(item.reorderLevel));
  };

  const adjustmentValidation = validateAdjustment(
    adjustTarget ?? undefined,
    movementType,
    adjustQty,
    adjustNotes,
  );
  const reorderValid = isValidReorderLevel(reorderValue.trim());

  const handleAdjustSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (adjustmentValidation.valid && !adjustMutation.isPending) {
      adjustMutation.mutate();
    }
  };

  const handleReorderSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (reorderValid && !reorderMutation.isPending) {
      reorderMutation.mutate();
    }
  };

  return (
    <div className="space-y-5">
      {inventory.isLoading ? (
        <StatCardGrid>
          {Array.from({ length: 4 }).map((_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </StatCardGrid>
      ) : (
        <StatCardGrid>
          <StatCard
            label="Tổng mặt hàng"
            value={formatQty(totalCount)}
            icon={Boxes}
            tone="neutral"
          />
          <StatCard
            label={`Còn hàng${scopeSuffix}`}
            value={formatQty(counts.inStock)}
            icon={PackageCheck}
            tone="success"
          />
          <StatCard
            label={`Sắp hết${scopeSuffix}`}
            value={formatQty(counts.lowStock)}
            icon={TriangleAlert}
            tone={counts.lowStock > 0 ? 'warning' : 'neutral'}
          />
          <StatCard
            label={`Hết hàng${scopeSuffix}`}
            value={formatQty(counts.outOfStock)}
            icon={PackageX}
            tone={counts.outOfStock > 0 ? 'danger' : 'neutral'}
          />
        </StatCardGrid>
      )}

      <section
        aria-label="Tồn kho chi nhánh"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
              <Boxes aria-hidden className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Tồn kho chi nhánh
                </h2>
                {inventory.data && (
                  <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    {formatQty(totalCount)} mặt hàng
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Theo dõi số lượng tồn thực tế, giữ chỗ và cảnh báo định mức tối thiểu tại chi nhánh.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              disabled={inventory.isFetching}
              onClick={() => void inventory.refetch()}
            >
              <RefreshCw
                aria-hidden
                className={cn('size-4', inventory.isFetching && 'animate-spin')}
              />
              <span>Làm mới</span>
            </Button>
            {canReceive && (
              <Button asChild size="sm" variant="primary" className="min-h-11 rounded-xl">
                <Link to={paths.posReceiptCreate}>
                  <Plus aria-hidden className="size-4" strokeWidth={2.5} />
                  <span>Nhập kho</span>
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-2xs">
              {(
                [
                  { key: '', label: 'Tất cả' },
                  { key: 'IN_STOCK', label: 'Còn hàng' },
                  { key: 'LOW_STOCK', label: 'Sắp hết' },
                  { key: 'OUT_OF_STOCK', label: 'Hết hàng' },
                ] as const
              ).map((tab) => {
                const active = stockStatus === tab.key;
                return (
                  <button
                    key={tab.key || 'all'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setStockStatus(tab.key);
                      setPage(1);
                    }}
                    className={cn(
                      'inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold transition-all sm:text-sm',
                      active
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

          <div className="grid gap-3 md:grid-cols-3">
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                aria-label="Tìm theo tên sản phẩm"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tên, SKU hoặc mã vạch..."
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
              value={categoryId || '__all__'}
              disabled={categories.isLoading || categories.isError}
              onValueChange={(nextValue) => {
                setCategoryId(nextValue === '__all__' ? '' : nextValue);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Danh mục" className={selectTriggerClass}>
                <div className="flex min-w-0 items-center gap-2">
                  <Tags aria-hidden className="size-4 shrink-0 text-slate-400" />
                  <SelectValue placeholder="Tất cả danh mục" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                <SelectItem value="__all__">Tất cả danh mục</SelectItem>
                {categories.data?.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={stockStatus || '__all__'}
              onValueChange={(nextValue) => {
                setStockStatus(nextValue === '__all__' ? '' : (nextValue as StockStateCode));
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Trạng thái tồn kho" className={selectTriggerClass}>
                <div className="flex min-w-0 items-center gap-2">
                  <PackageCheck aria-hidden className="size-4 shrink-0 text-slate-400" />
                  <SelectValue placeholder="Tất cả trạng thái" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                <SelectItem value="__all__">Tất cả trạng thái</SelectItem>
                {Object.entries(STOCK_STATUS_META).map(([code, meta]) => (
                  <SelectItem key={code} value={code}>
                    {meta.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {categories.isError && (
          <div className="border-b border-red-100 bg-red-50/70 px-4 py-3 text-sm text-red-700 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{getErrorMessage(categories.error)}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void categories.refetch()}
              >
                <RefreshCw aria-hidden className="size-3.5" />
                <span>Thử lại</span>
              </Button>
            </div>
          </div>
        )}

        {inventory.isLoading ? (
          <div role="status" className="p-4">
            <span className="sr-only">Đang tải tồn kho...</span>
            <TableSkeleton rows={6} />
          </div>
        ) : inventory.isError ? (
          <div role="alert" className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="grid size-14 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
              <AlertTriangle aria-hidden className="size-7" />
            </div>
            <p className="text-sm font-medium text-slate-700">{getErrorMessage(inventory.error)}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              onClick={() => void inventory.refetch()}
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
                <Boxes aria-hidden className="size-7" />
              )
            }
            title={hasActiveFilters ? 'Không có sản phẩm phù hợp' : 'Chưa có dữ liệu tồn kho'}
            description={
              hasActiveFilters
                ? 'Thử thay đổi từ khóa tìm kiếm, danh mục hoặc trạng thái tồn kho.'
                : 'Tạo phiếu nhập kho đầu tiên để bắt đầu theo dõi tồn kho tại chi nhánh.'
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
              ) : canReceive ? (
                <Button asChild variant="primary" size="sm" className="min-h-11 rounded-xl">
                  <Link to={paths.posReceiptCreate}>
                    <Plus aria-hidden className="size-4" />
                    <span>Nhập kho</span>
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead className={tableStyles.head}>
                  <tr>
                    <th className={tableStyles.th}>Sản phẩm</th>
                    <th className={tableStyles.th}>Danh mục</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Tồn hiện tại</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Đang giữ</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Khả dụng</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Định mức</th>
                    <th className={tableStyles.th}>Trạng thái</th>
                    {canAdjust && <th className={cn(tableStyles.th, 'text-right')}>Thao tác</th>}
                  </tr>
                </thead>
                <tbody className={tableStyles.body}>
                  {items.map((item) => {
                    const state = getStockState(item);
                    const meta = STOCK_STATUS_META[state];
                    return (
                      <tr key={item.productId} className={tableStyles.row}>
                        <td className={tableStyles.td}>
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-semibold text-slate-900">{item.productName}</p>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="rounded-md border border-slate-200 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                {item.sku}
                              </span>
                              <span>· {item.unit}</span>
                            </div>
                          </div>
                        </td>
                        <td className={tableStyles.td}>
                          <span className="inline-flex items-center rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {item.categoryName}
                          </span>
                        </td>
                        <td className={cn(tableStyles.td, 'text-right font-semibold tabular-nums')}>
                          {formatQty(item.quantityOnHand)}
                        </td>
                        <td
                          className={cn(
                            tableStyles.td,
                            'text-right tabular-nums',
                            item.quantityReserved > 0 ? 'font-medium text-amber-700' : 'text-slate-400',
                          )}
                        >
                          {formatQty(item.quantityReserved)}
                        </td>
                        <td
                          className={cn(
                            tableStyles.td,
                            'text-right font-bold tabular-nums',
                            state === 'OUT_OF_STOCK'
                              ? 'text-red-600'
                              : state === 'LOW_STOCK'
                                ? 'text-amber-700'
                                : 'text-emerald-700',
                          )}
                        >
                          {formatQty(item.availableQuantity)}
                        </td>
                        <td className={cn(tableStyles.td, 'text-right tabular-nums text-slate-600')}>
                          {formatQty(item.reorderLevel)}
                        </td>
                        <td className={tableStyles.td}>
                          <StatusBadge status={meta.badge}>{meta.label}</StatusBadge>
                        </td>
                        {canAdjust && (
                          <td className={cn(tableStyles.td, 'text-right')}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-9 rounded-xl px-3"
                                onClick={() => openAdjust(item)}
                              >
                                <SlidersHorizontal aria-hidden className="size-3.5" />
                                <span>Điều chỉnh</span>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-9 rounded-xl px-2.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                onClick={() => openReorder(item)}
                              >
                                Định mức
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className={tableStyles.mobileList}>
              {items.map((item) => {
                const state = getStockState(item);
                const meta = STOCK_STATUS_META[state];
                return (
                  <li key={item.productId} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{item.productName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">{item.sku}</span> ·{' '}
                          {item.categoryName} · {item.unit}
                        </p>
                      </div>
                      <StatusBadge status={meta.badge}>{meta.label}</StatusBadge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-center text-xs">
                      <div>
                        <p className="text-slate-500">Hiện tại</p>
                        <p className="mt-0.5 font-bold text-slate-900 tabular-nums">
                          {formatQty(item.quantityOnHand)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Đang giữ</p>
                        <p className="mt-0.5 font-semibold text-slate-700 tabular-nums">
                          {formatQty(item.quantityReserved)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Khả dụng</p>
                        <p
                          className={cn(
                            'mt-0.5 font-bold tabular-nums',
                            state === 'OUT_OF_STOCK'
                              ? 'text-red-600'
                              : state === 'LOW_STOCK'
                                ? 'text-amber-700'
                                : 'text-emerald-700',
                          )}
                        >
                          {formatQty(item.availableQuantity)}
                        </p>
                      </div>
                    </div>

                    {canAdjust && (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-11 flex-1 rounded-xl"
                          onClick={() => openAdjust(item)}
                        >
                          <SlidersHorizontal aria-hidden className="size-4" />
                          <span>Điều chỉnh</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-11 flex-1 rounded-xl"
                          onClick={() => openReorder(item)}
                        >
                          Định mức ({formatQty(item.reorderLevel)})
                        </Button>
                      </div>
                    )}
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

      {adjustTarget && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !adjustMutation.isPending) setAdjustTarget(null);
          }}
        >
          <DialogContent closeDisabled={adjustMutation.isPending} className="sm:max-w-lg">
            <DialogHeader>
              <div className="flex items-start gap-3 pr-6">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
                  <SlidersHorizontal aria-hidden className="size-5" />
                </div>
                <div>
                  <DialogTitle>Điều chỉnh tồn kho</DialogTitle>
                  <DialogDescription className="mt-1">
                    {adjustTarget.productName} ({adjustTarget.sku}) · Khả dụng hiện tại:{' '}
                    <strong>
                      {formatQty(adjustTarget.availableQuantity)} {adjustTarget.unit}
                    </strong>
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form className="space-y-4 pt-1" onSubmit={handleAdjustSubmit}>
              <div>
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Loại điều chỉnh
                </span>
                <Select
                  value={movementType}
                  onValueChange={(nextValue) => setMovementType(nextValue as AdjustmentType)}
                >
                  <SelectTrigger
                    aria-label="Loại điều chỉnh"
                    className={cn(selectTriggerClass, 'h-11 bg-slate-50/70 px-3.5 focus:bg-white')}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                    {adjustmentTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Số lượng ({adjustTarget.unit})
                </span>
                <input
                  type="number"
                  min={0.001}
                  step="any"
                  className={controlClass}
                  value={adjustQty}
                  onChange={(event) => setAdjustQty(event.target.value)}
                  placeholder="Nhập số lượng..."
                  required
                />
                {adjustQty && adjustmentValidation.quantityError && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {adjustmentValidation.quantityError}
                  </p>
                )}
              </label>

              {adjustmentValidation.resultAvailable !== null && (
                <div className="flex items-center justify-between rounded-xl border border-brand-100 bg-brand-50/70 px-3.5 py-2.5 text-sm">
                  <span className="flex items-center gap-1.5 font-medium text-brand-800">
                    <CheckCircle2 aria-hidden className="size-4" />
                    <span>Khả dụng sau điều chỉnh</span>
                  </span>
                  <span className="font-bold text-brand-900 tabular-nums">
                    {formatQty(adjustmentValidation.resultAvailable)} {adjustTarget.unit}
                  </span>
                </div>
              )}

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Lý do điều chỉnh
                </span>
                <textarea
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  value={adjustNotes}
                  onChange={(event) => setAdjustNotes(event.target.value)}
                  placeholder="VD: Kiểm kê cuối ngày, hàng hư hỏng..."
                  required
                />
              </label>

              <DialogFooter className="gap-2 pt-2 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={adjustMutation.isPending}
                  onClick={() => setAdjustTarget(null)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={!adjustmentValidation.valid || adjustMutation.isPending}
                >
                  {adjustMutation.isPending ? (
                    <>
                      <Loader2 aria-hidden className="size-4 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <Save aria-hidden className="size-4" />
                      <span>Xác nhận</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {reorderTarget && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !reorderMutation.isPending) setReorderTarget(null);
          }}
        >
          <DialogContent closeDisabled={reorderMutation.isPending} className="sm:max-w-md">
            <DialogHeader>
              <div className="flex items-start gap-3 pr-6">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                  <TriangleAlert aria-hidden className="size-5" />
                </div>
                <div>
                  <DialogTitle>Định mức tồn tối thiểu</DialogTitle>
                  <DialogDescription className="mt-1">
                    {reorderTarget.productName} · Cảnh báo “Sắp hết” khi tồn khả dụng thấp hơn hoặc bằng định mức.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form className="space-y-4 pt-1" onSubmit={handleReorderSubmit}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Ngưỡng cảnh báo ({reorderTarget.unit})
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  className={controlClass}
                  value={reorderValue}
                  onChange={(event) => setReorderValue(event.target.value)}
                  required
                />
                {reorderValue && !reorderValid && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    Nhập số không âm hợp lệ (tối đa 3 chữ số thập phân).
                  </p>
                )}
              </label>

              <DialogFooter className="gap-2 pt-2 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={reorderMutation.isPending}
                  onClick={() => setReorderTarget(null)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={!reorderValid || reorderMutation.isPending}
                >
                  {reorderMutation.isPending ? (
                    <>
                      <Loader2 aria-hidden className="size-4 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <Save aria-hidden className="size-4" />
                      <span>Lưu định mức</span>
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

