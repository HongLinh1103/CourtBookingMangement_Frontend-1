import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Banknote,
  Clock,
  Eye,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Tags,
  Truck,
  X,
} from 'lucide-react';
import { paths } from '@/app/router/paths';
import { ManagementEmptyState } from '@/components/management/ManagementEmptyState';
import { StatCard, StatCardGrid, StatCardSkeleton } from '@/components/management/StatCard';
import { StatusBadge } from '@/components/management/StatusBadge';
import { TablePagination } from '@/components/management/TablePagination';
import { TableSkeleton } from '@/components/management/TableSkeleton';
import { tableStyles } from '@/components/management/table-styles';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuthorization } from '@/features/auth/authorization';
import { cn } from '@/lib/utils';
import { PERMISSIONS as P } from '@/shared/constants/permissions';
import { posSalesApi } from '../api';
import type { StockMovement } from '../types';
import { MonthPicker } from './MonthPicker';

const controlClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:opacity-60';

const currency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
const qtyFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  });

function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
    return 'Bạn không có quyền truy cập dữ liệu hoặc chi nhánh này.';
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

export const StockHistorySection = ({
  branchId,
  direction,
}: {
  branchId: string;
  direction: 'in' | 'out';
}) => {
  const { hasPermission } = useAuthorization();
  const canReceive = hasPermission(P.INVENTORY_RECEIVE);
  const incoming = direction === 'in';

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [month, setMonth] = useState('');

  const categories = useQuery({
    queryKey: ['pos-sales', 'management', 'inventory', branchId, 'history-categories'],
    queryFn: () => posSalesApi.getInventoryCategories(branchId, true),
  });

  const criteria = {
    movementType: incoming ? 'GOODS_RECEIPT' : 'SALE',
    includeDraftReceipts: incoming,
    search: search.trim() || undefined,
    categoryId: categoryId || undefined,
    month: month ? `${month}-01` : undefined,
    page,
    pageSize,
  };

  const movements = useQuery({
    queryKey: ['pos-sales', 'management', 'movements', branchId, criteria],
    queryFn: () => posSalesApi.getMovements(branchId, criteria),
  });

  const items = useMemo(() => movements.data?.items ?? [], [movements.data?.items]);
  const metadata = movements.data?.metadata;
  const totalCount = metadata?.totalCount ?? items.length;
  const isMultiPage = (metadata?.totalPages ?? 1) > 1;
  const scopeSuffix = isMultiPage ? ' (trang)' : '';

  const summary = useMemo(() => {
    let totalQuantity = 0;
    let totalValue = 0;
    const orderCodes = new Set<string>();
    for (const item of items) {
      const qty = Math.abs(item.quantity);
      totalQuantity += qty;
      if (item.unitCost != null) totalValue += qty * item.unitCost;
      if (item.orderCode) orderCodes.add(item.orderCode);
    }
    return {
      totalQuantity,
      totalValue,
      orderCount: orderCodes.size,
    };
  }, [items]);

  const hasActiveFilters = Boolean(search.trim() || categoryId || month);

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setMonth('');
    setPage(1);
  };

  const HeaderIcon = incoming ? Truck : ArrowUpFromLine;

  return (
    <div className="space-y-5">
      {movements.isLoading ? (
        <StatCardGrid className="lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </StatCardGrid>
      ) : incoming ? (
        <StatCardGrid className="lg:grid-cols-3">
          <StatCard
            label="Tổng lượt nhập"
            value={qtyFormat.format(totalCount)}
            icon={Truck}
            tone="neutral"
          />
          <StatCard
            label={`Số lượng nhập${scopeSuffix}`}
            value={qtyFormat.format(summary.totalQuantity)}
            icon={ArrowDownToLine}
            tone="success"
          />
          <StatCard
            label={`Giá trị nhập${scopeSuffix}`}
            value={currency.format(summary.totalValue)}
            icon={Banknote}
            tone="primary"
            compact
          />
        </StatCardGrid>
      ) : (
        <StatCardGrid className="lg:grid-cols-3">
          <StatCard
            label="Tổng lượt xuất"
            value={qtyFormat.format(totalCount)}
            icon={ArrowUpFromLine}
            tone="neutral"
          />
          <StatCard
            label={`Số lượng xuất${scopeSuffix}`}
            value={qtyFormat.format(summary.totalQuantity)}
            icon={RefreshCw}
            tone="warning"
          />
          <StatCard
            label={`Đơn bán phát sinh${scopeSuffix}`}
            value={qtyFormat.format(summary.orderCount)}
            icon={FileText}
            tone="primary"
          />
        </StatCardGrid>
      )}

      <section
        aria-label={incoming ? 'Lịch sử nhập kho' : 'Xuất kho từ POS'}
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={cn(
                'grid size-10 shrink-0 place-items-center rounded-xl border',
                incoming
                  ? 'border-brand-100 bg-brand-50 text-brand-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700',
              )}
            >
              <HeaderIcon aria-hidden className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  {incoming ? 'Lịch sử nhập kho' : 'Xuất kho từ POS'}
                </h2>
                {movements.data && (
                  <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    {qtyFormat.format(totalCount)} lượt
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                {incoming
                  ? 'Theo dõi các đợt nhập hàng, phiếu nháp, nhà cung cấp và biến động giá vốn.'
                  : 'Theo dõi các lượt xuất kho tự động từ đơn bán hàng POS và biến động tồn trước/sau.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              disabled={movements.isFetching}
              onClick={() => void movements.refetch()}
            >
              <RefreshCw
                aria-hidden
                className={cn('size-4', movements.isFetching && 'animate-spin')}
              />
              <span>Làm mới</span>
            </Button>
            {incoming && canReceive && (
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
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Bộ lọc & Tìm kiếm
            </span>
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
                placeholder={
                  incoming
                    ? 'Tìm tên sản phẩm, mã SP, nhà cung cấp...'
                    : 'Tìm tên sản phẩm hoặc mã đơn...'
                }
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
                {categories.data?.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <MonthPicker
              ariaLabel="Tháng"
              value={month}
              onChange={(nextMonth) => {
                setMonth(nextMonth);
                setPage(1);
              }}
            />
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

        {movements.isLoading ? (
          <div role="status" className="p-4">
            <span className="sr-only">Đang tải lịch sử kho...</span>
            <TableSkeleton rows={6} />
          </div>
        ) : movements.isError ? (
          <div role="alert" className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="grid size-14 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
              <AlertTriangle aria-hidden className="size-7" />
            </div>
            <p className="text-sm font-medium text-slate-700">{getErrorMessage(movements.error)}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              onClick={() => void movements.refetch()}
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
                <HeaderIcon aria-hidden className="size-7" />
              )
            }
            title={
              hasActiveFilters
                ? 'Không có dữ liệu phù hợp'
                : incoming
                  ? 'Chưa có lịch sử nhập kho'
                  : 'Chưa có lượt xuất kho nào'
            }
            description={
              hasActiveFilters
                ? 'Thử thay đổi từ khóa tìm kiếm, danh mục hoặc tháng giao dịch.'
                : incoming
                  ? 'Tạo phiếu nhập kho đầu tiên để ghi nhận hàng hóa vào chi nhánh.'
                  : 'Các lượt xuất kho tự động từ giao dịch bán hàng POS sẽ hiển thị tại đây.'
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
              ) : incoming && canReceive ? (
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
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead className={tableStyles.head}>
                  <tr>
                    <th className={tableStyles.th}>{incoming ? 'Ngày nhập' : 'Ngày xuất'}</th>
                    <th className={tableStyles.th}>Sản phẩm</th>
                    {!incoming && <th className={tableStyles.th}>Mã đơn</th>}
                    <th className={cn(tableStyles.th, 'text-right')}>Số lượng</th>
                    <th className={tableStyles.th}>Biến động tồn</th>
                    {incoming && (
                      <>
                        <th className={cn(tableStyles.th, 'text-right')}>Giá nhập</th>
                        <th className={tableStyles.th}>Nhà cung cấp</th>
                        <th className={cn(tableStyles.th, 'text-right')}>Thao tác</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className={tableStyles.body}>
                  {items.map((item: StockMovement) => {
                    const qty = Math.abs(item.quantity);
                    const lineTotal = item.unitCost != null ? qty * item.unitCost : null;
                    return (
                      <tr key={item.id} className={tableStyles.row}>
                        <td className={tableStyles.td}>
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                              <Clock aria-hidden className="size-3.5 text-slate-400" />
                              {formatDateTime(item.createdAt)}
                            </span>
                            {incoming && (
                              <div>
                                <StatusBadge status={item.isDraft ? 'pending' : 'active'}>
                                  {item.isDraft ? 'Nháp' : 'Đã ghi sổ'}
                                </StatusBadge>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className={tableStyles.td}>
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-semibold text-slate-900">{item.productName}</p>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              {(item.productCode || item.sku) && (
                                <span className="rounded-md border border-slate-200 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                  {item.productCode || item.sku}
                                </span>
                              )}
                              <span className="rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {item.categoryName}
                              </span>
                            </div>
                          </div>
                        </td>
                        {!incoming && (
                          <td className={tableStyles.td}>
                            {item.orderCode ? (
                              <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                                {item.orderCode}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}
                        <td className={cn(tableStyles.td, 'text-right tabular-nums')}>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-sm font-bold',
                              incoming
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700',
                            )}
                          >
                            {incoming ? '+' : '-'}
                            {qtyFormat.format(qty)} {item.unit}
                          </span>
                        </td>
                        <td className={tableStyles.td}>
                          {item.isDraft ? (
                            <span className="text-xs text-slate-400">Chưa ghi sổ</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                              <span>{qtyFormat.format(item.quantityBefore)}</span>
                              <ArrowRight aria-hidden className="size-3 text-slate-400" />
                              <span className="text-slate-900">
                                {qtyFormat.format(item.quantityAfter)}
                              </span>
                            </span>
                          )}
                        </td>
                        {incoming && (
                          <>
                            <td className={cn(tableStyles.td, 'text-right tabular-nums')}>
                              {item.unitCost == null ? (
                                <span className="text-slate-400">—</span>
                              ) : (
                                <div>
                                  <p className="font-semibold text-slate-900">
                                    {currency.format(item.unitCost)}
                                  </p>
                                  {lineTotal !== null && (
                                    <p className="text-xs text-slate-500">
                                      Tổng: {currency.format(lineTotal)}
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className={tableStyles.td}>
                              {item.supplierName ? (
                                <span className="font-medium text-slate-700">
                                  {item.supplierName}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className={cn(tableStyles.td, 'text-right')}>
                              {item.referenceId ? (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <Button
                                    asChild
                                    size="sm"
                                    variant="ghost"
                                    className="h-9 rounded-xl px-2.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    <Link to={paths.posReceiptDetail(item.referenceId)}>
                                      <Eye aria-hidden className="size-3.5" />
                                      <span>Xem</span>
                                    </Link>
                                  </Button>
                                  {canReceive && (
                                    <Button
                                      asChild
                                      size="sm"
                                      variant="outline"
                                      className="h-9 rounded-xl px-3"
                                    >
                                      <Link to={paths.posReceiptEdit(item.referenceId)}>
                                        <Pencil aria-hidden className="size-3.5" />
                                        <span>Sửa</span>
                                      </Link>
                                    </Button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className={tableStyles.mobileList}>
              {items.map((item: StockMovement) => {
                const qty = Math.abs(item.quantity);
                return (
                  <li key={item.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Clock aria-hidden className="size-3.5" />
                        {formatDateTime(item.createdAt)}
                      </span>
                      {incoming ? (
                        <StatusBadge status={item.isDraft ? 'pending' : 'active'}>
                          {item.isDraft ? 'Nháp' : 'Đã ghi sổ'}
                        </StatusBadge>
                      ) : item.orderCode ? (
                        <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {item.orderCode}
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <p className="font-semibold text-slate-900">{item.productName}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {(item.productCode || item.sku) && (
                          <span className="font-mono font-semibold text-slate-700">
                            {item.productCode || item.sku}
                          </span>
                        )}
                        {(item.productCode || item.sku) && ' · '}
                        {item.categoryName}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs">
                      <span
                        className={cn(
                          'font-bold tabular-nums',
                          incoming ? 'text-emerald-700' : 'text-amber-700',
                        )}
                      >
                        {incoming ? '+' : '-'}
                        {qtyFormat.format(qty)} {item.unit}
                      </span>
                      {!item.isDraft && (
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
                          {qtyFormat.format(item.quantityBefore)}
                          <ArrowRight aria-hidden className="size-3 text-slate-400" />
                          {qtyFormat.format(item.quantityAfter)}
                        </span>
                      )}
                    </div>

                    {incoming && (item.supplierName || item.unitCost != null) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span>NCC: {item.supplierName ?? '—'}</span>
                        <span className="font-semibold text-slate-800">
                          {item.unitCost == null ? '—' : currency.format(item.unitCost)}
                        </span>
                      </div>
                    )}

                    {incoming && item.referenceId && (
                      <div className="flex gap-2 pt-1">
                        <Button asChild size="sm" variant="outline" className="min-h-11 flex-1 rounded-xl">
                          <Link to={paths.posReceiptDetail(item.referenceId)}>
                            <Eye aria-hidden className="size-4" />
                            <span>Xem</span>
                          </Link>
                        </Button>
                        {canReceive && (
                          <Button asChild size="sm" variant="outline" className="min-h-11 flex-1 rounded-xl">
                            <Link to={paths.posReceiptEdit(item.referenceId)}>
                              <Pencil aria-hidden className="size-4" />
                              <span>Sửa</span>
                            </Link>
                          </Button>
                        )}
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
            itemsLabel="lượt"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}
      </section>
    </div>
  );
};

