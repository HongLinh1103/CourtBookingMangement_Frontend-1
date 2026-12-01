import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  Banknote,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  Printer,
  RefreshCw,
  RotateCcw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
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
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { PERMISSIONS as P } from '@/shared/constants/permissions';
import { posSalesApi } from '../api';
import { formatSalesPaymentMethod, salesPaymentMethods } from '../sales-payment-methods';
import { PosDatePicker } from './PosDatePicker';

const currency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
const amount = (value: number) => currency.format(value);

const formatOrderDate = (value: string) =>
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

function shiftDaysIso(baseDate: Date, deltaDays: number): string {
  const target = new Date(baseDate);
  target.setDate(target.getDate() + deltaDays);
  return target.toISOString().slice(0, 10);
}

function getOrderStatusMeta(status: string) {
  const normalized = status.toUpperCase();
  if (normalized === 'COMPLETED') return { label: 'Hoàn tất', variant: 'active' as const };
  if (normalized === 'CANCELLED') return { label: 'Đã hủy', variant: 'blocked' as const };
  return { label: status, variant: 'pending' as const };
}

export const PosOrdersPanel = ({
  branchId,
  canViewOrders,
  canViewReport,
}: {
  branchId: string;
  canViewOrders: boolean;
  canViewReport: boolean;
}) => {
  const { hasPermission } = useAuthorization();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const monthStart = useMemo(() => `${today.slice(0, 8)}01`, [today]);
  const sevenDaysAgo = useMemo(() => shiftDaysIso(new Date(), -6), []);

  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [paymentMethodCode, setPaymentMethodCode] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const ordersCriteria = {
    paymentMethodCode: paymentMethodCode || undefined,
    page,
    pageSize,
  };

  const ordersQuery = useQuery({
    refetchOnMount: 'always',
    queryKey: ['pos-sales', 'orders', branchId, ordersCriteria],
    queryFn: () => posSalesApi.getOrders(branchId, ordersCriteria),
    enabled: canViewOrders,
  });

  const reportQuery = useQuery({
    refetchOnMount: 'always',
    queryKey: ['pos-sales', 'report', branchId, from, to],
    queryFn: () => posSalesApi.getReport(branchId, from, to),
    enabled: canViewReport,
  });

  const openInvoice = async (invoiceId: string, download: boolean) => {
    const popup = download ? null : window.open('about:blank', '_blank');
    if (popup) popup.opener = null;
    try {
      const blob = await posSalesApi.getInvoicePdf(branchId, invoiceId, download);
      const url = URL.createObjectURL(blob);
      if (download) {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `invoice-${invoiceId}.pdf`;
        anchor.click();
      } else if (popup) {
        popup.location.href = url;
      } else {
        throw new Error('Cho phép mở cửa sổ mới để xem hóa đơn.');
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      popup?.close();
      toast.error('Không thể hoàn tất', getErrorMessage(error));
    }
  };

  if (ordersQuery.isError || (canViewReport && reportQuery.isError)) {
    const error = ordersQuery.error ?? reportQuery.error ?? new Error();
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-10 text-center shadow-sm"
      >
        <div className="grid size-14 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
          <AlertTriangle aria-hidden className="size-7" />
        </div>
        <p className="text-sm font-medium text-slate-700">{getErrorMessage(error)}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 rounded-xl"
          onClick={() => {
            if (canViewOrders) void ordersQuery.refetch();
            if (canViewReport) void reportQuery.refetch();
          }}
        >
          <RefreshCw aria-hidden className="size-4" />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const report = reportQuery.data;
  const allOrders = ordersQuery.data?.items ?? [];
  const ordersMetadata = ordersQuery.data?.metadata;
  const totalOrdersCount = ordersMetadata?.totalCount ?? allOrders.length;
  const ordersTotalPages = Math.max(
    1,
    ordersMetadata?.totalPages ?? Math.ceil(totalOrdersCount / pageSize),
  );
  const orders = ordersMetadata
    ? allOrders
    : allOrders.slice((page - 1) * pageSize, page * pageSize);

  const activePreset =
    from === today && to === today
      ? 'today'
      : from === sevenDaysAgo && to === today
        ? '7d'
        : from === monthStart && to === today
          ? 'month'
          : 'custom';

  return (
    <div className="space-y-5">
      {canViewReport && (
        <section
          aria-label="Báo cáo bán hàng"
          className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
        >
          <div className="flex flex-col gap-4 border-b border-slate-100 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
                <BarChart3 aria-hidden className="size-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Báo cáo bán hàng
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Tổng hợp doanh thu, hoàn tiền và sản phẩm bán chạy theo ngày UTC.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1">
                {(
                  [
                    { key: 'today', label: 'Hôm nay', fromDate: today, toDate: today },
                    { key: '7d', label: '7 ngày', fromDate: sevenDaysAgo, toDate: today },
                    { key: 'month', label: 'Tháng này', fromDate: monthStart, toDate: today },
                  ] as const
                ).map((preset) => {
                  const selected = activePreset === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setFrom(preset.fromDate);
                        setTo(preset.toDate);
                      }}
                      className={cn(
                        'min-h-8 rounded-lg px-2.5 text-xs font-semibold transition-all',
                        selected
                          ? 'bg-brand-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-white hover:text-slate-900',
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-slate-500">Từ ngày</span>
                  <PosDatePicker
                    ariaLabel="Từ ngày"
                    value={from}
                    maxDate={to}
                    onChange={setFrom}
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-slate-500">Đến ngày</span>
                  <PosDatePicker
                    ariaLabel="Đến ngày"
                    value={to}
                    minDate={from}
                    onChange={setTo}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            {reportQuery.isLoading ? (
              <StatCardGrid>
                {Array.from({ length: 4 }).map((_, index) => (
                  <StatCardSkeleton key={index} />
                ))}
              </StatCardGrid>
            ) : (
              report && (
                <>
                  <StatCardGrid>
                    <StatCard
                      label="Đơn hoàn tất"
                      value={report.completedOrderCount}
                      icon={CheckCircle2}
                      tone="neutral"
                    />
                    <StatCard
                      label="Doanh số"
                      value={amount(report.grossSales)}
                      icon={TrendingUp}
                      tone="primary"
                      compact
                    />
                    <StatCard
                      label="Đã hoàn"
                      value={amount(report.refunds)}
                      icon={RotateCcw}
                      tone={report.refunds > 0 ? 'danger' : 'neutral'}
                      compact
                    />
                    <StatCard
                      label="Doanh số thuần"
                      value={amount(report.netSales)}
                      icon={Wallet}
                      tone="success"
                      compact
                    />
                  </StatCardGrid>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4">
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                        <CalendarDays aria-hidden className="size-4 text-brand-600" />
                        <span>Doanh thu theo ngày</span>
                      </h3>
                      {report.dailySales.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">
                          Không có giao dịch trong khoảng ngày đã chọn.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-200/70">
                          {report.dailySales.map((day) => (
                            <li
                              key={day.date}
                              className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-slate-700 tabular-nums">
                                  {day.date}
                                </span>
                                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                  {day.orderCount} đơn
                                </span>
                              </div>
                              <span className="font-bold text-slate-900 tabular-nums">
                                {amount(day.grossSales - day.refunds)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4">
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Award aria-hidden className="size-4 text-amber-500" />
                        <span>Sản phẩm bán chạy</span>
                      </h3>
                      {report.topProducts.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">
                          Không có dữ liệu trong kỳ.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-200/70">
                          {report.topProducts.map((product, index) => (
                            <li
                              key={product.productId}
                              className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={cn(
                                    'grid size-6 shrink-0 place-items-center rounded-lg text-[11px] font-bold',
                                    index === 0
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-200/80 text-slate-700',
                                  )}
                                >
                                  #{index + 1}
                                </span>
                                <span className="truncate font-medium text-slate-800">
                                  {product.productName}
                                </span>
                                <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200/80">
                                  ×{product.quantitySold}
                                </span>
                              </div>
                              <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                                {amount(product.grossSales)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </>
              )
            )}
          </div>
        </section>
      )}

      {canViewOrders && (
        <section
          aria-label="Đơn hàng gần đây"
          className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
                <ClipboardList aria-hidden className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">
                    Đơn hàng gần đây
                  </h2>
                  {ordersQuery.data && (
                    <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                      {totalOrdersCount} đơn
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Danh sách giao dịch bán hàng gần nhất tại chi nhánh và hóa đơn PDF.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <div className="w-full sm:w-56">
                <Select
                  value={paymentMethodCode || '__all__'}
                  onValueChange={(nextValue) => {
                    setPaymentMethodCode(nextValue === '__all__' ? '' : nextValue);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    aria-label="Phương thức thanh toán"
                    className="group h-10 w-full rounded-xl border-slate-200 bg-slate-50/70 px-3 text-sm font-medium text-slate-900 shadow-none transition-all hover:border-slate-300 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-600/20 focus:ring-offset-0"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CreditCard aria-hidden className="size-4 shrink-0 text-slate-400" />
                      <SelectValue placeholder="Tất cả phương thức" />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200/90 shadow-xl">
                    <SelectItem value="__all__">Tất cả phương thức</SelectItem>
                    {Object.entries(salesPaymentMethods).map(([code, label]) => (
                      <SelectItem key={code} value={code}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10 rounded-xl"
                disabled={ordersQuery.isFetching}
                onClick={() => void ordersQuery.refetch()}
              >
                <RefreshCw
                  aria-hidden
                  className={cn('size-4', ordersQuery.isFetching && 'animate-spin')}
                />
                <span>Làm mới</span>
              </Button>
            </div>
          </div>

          {ordersQuery.isLoading ? (
            <div role="status" className="p-4">
              <span className="sr-only">Đang tải đơn hàng...</span>
              <TableSkeleton rows={5} />
            </div>
          ) : orders.length === 0 ? (
            <ManagementEmptyState
              className="rounded-none border-0 shadow-none"
              icon={<ClipboardList aria-hidden className="size-7" />}
              title={
                paymentMethodCode
                  ? 'Không có đơn hàng theo phương thức đã chọn'
                  : 'Chưa có đơn hàng nào'
              }
              description={
                paymentMethodCode
                  ? 'Hãy chọn phương thức thanh toán khác hoặc xem tất cả đơn hàng.'
                  : 'Các đơn hàng thanh toán tại quầy POS sẽ hiển thị tại đây.'
              }
              actions={
                paymentMethodCode ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 rounded-xl"
                    onClick={() => {
                      setPaymentMethodCode('');
                      setPage(1);
                    }}
                  >
                    <RotateCcw aria-hidden className="size-4" />
                    <span>Xem tất cả phương thức</span>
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
                      <th className={tableStyles.th}>Mã đơn</th>
                      <th className={tableStyles.th}>Thời gian</th>
                      <th className={tableStyles.th}>Khách hàng</th>
                      <th className={tableStyles.th}>Trạng thái</th>
                      <th className={tableStyles.th}>Phương thức</th>
                      <th className={cn(tableStyles.th, 'text-right')}>Tổng tiền</th>
                      <th className={cn(tableStyles.th, 'text-right')}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className={tableStyles.body}>
                    {orders.map((order) => {
                      const statusMeta = getOrderStatusMeta(order.status);
                      return (
                        <tr key={order.id} className={tableStyles.row}>
                          <td className={tableStyles.td}>
                            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                              {order.orderCode}
                            </span>
                          </td>
                          <td className={tableStyles.td}>
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                              <Clock aria-hidden className="size-3.5 text-slate-400" />
                              {formatOrderDate(order.createdAt)}
                            </span>
                          </td>
                          <td className={tableStyles.td}>
                            <span className="font-medium text-slate-900">
                              {order.customerName || 'Khách lẻ'}
                            </span>
                          </td>
                          <td className={tableStyles.td}>
                            <StatusBadge status={statusMeta.variant}>{statusMeta.label}</StatusBadge>
                          </td>
                          <td className={tableStyles.td}>
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              <Banknote aria-hidden className="size-3.5 text-slate-400" />
                              {formatSalesPaymentMethod(order.paymentMethodCode)}
                            </span>
                          </td>
                          <td className={cn(tableStyles.td, 'text-right font-bold text-slate-900 tabular-nums')}>
                            {amount(order.totalAmount)}
                          </td>
                          <td className={cn(tableStyles.td, 'text-right')}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {order.invoiceId && (
                                <>
                                  {hasPermission(P.SALES_INVOICE_VIEW) && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="h-9 rounded-xl px-2.5"
                                      aria-label="Xem hóa đơn"
                                      onClick={() => void openInvoice(order.invoiceId!, false)}
                                    >
                                      <Printer aria-hidden className="size-4" />
                                    </Button>
                                  )}
                                  {hasPermission(P.SALES_INVOICE_PRINT) && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="h-9 rounded-xl px-2.5"
                                      aria-label="Tải hóa đơn"
                                      onClick={() => void openInvoice(order.invoiceId!, true)}
                                    >
                                      <Download aria-hidden className="size-4" />
                                    </Button>
                                  )}
                                </>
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
                {orders.map((order) => {
                  const statusMeta = getOrderStatusMeta(order.status);
                  return (
                    <li key={order.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                          {order.orderCode}
                        </span>
                        <StatusBadge status={statusMeta.variant}>{statusMeta.label}</StatusBadge>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {order.customerName || 'Khách lẻ'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatOrderDate(order.createdAt)} ·{' '}
                            {formatSalesPaymentMethod(order.paymentMethodCode)}
                          </p>
                        </div>
                        <p className="text-base font-bold text-slate-900 tabular-nums">
                          {amount(order.totalAmount)}
                        </p>
                      </div>

                      {order.invoiceId && (
                        <div className="flex gap-2 pt-1">
                          {hasPermission(P.SALES_INVOICE_VIEW) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="min-h-11 flex-1 rounded-xl"
                              onClick={() => void openInvoice(order.invoiceId!, false)}
                            >
                              <Printer aria-hidden className="size-4" />
                              <span>Xem hóa đơn</span>
                            </Button>
                          )}
                          {hasPermission(P.SALES_INVOICE_PRINT) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="min-h-11 flex-1 rounded-xl"
                              onClick={() => void openInvoice(order.invoiceId!, true)}
                            >
                              <Download aria-hidden className="size-4" />
                              <span>Tải PDF</span>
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

          {ordersQuery.data && (
            <TablePagination
              pageNumber={page}
              pageSize={pageSize}
              totalCount={totalOrdersCount}
              totalPages={ordersTotalPages}
              hasPreviousPage={ordersMetadata?.hasPreviousPage ?? page > 1}
              hasNextPage={ordersMetadata?.hasNextPage ?? page < ordersTotalPages}
              itemsLabel="đơn hàng"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
        </section>
      )}
    </div>
  );
};

