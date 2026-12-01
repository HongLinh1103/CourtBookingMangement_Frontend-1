import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpDown, CreditCard, Search, Tags } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StatisticsMetrics, StatisticsPanel, StatisticsSelect, StatisticsTable } from './BusinessStatisticsLayout';
import { ExpensePanel } from './BusinessExpensePanel';
import {
  buildDailySeries, expenseCategories, formatDate, formatMoney, formatNumber, formatPercent, percent,
  statisticsApi, sum, summarizeFinance, type BusinessStatistics, type DateRange, type StatisticsBranch,
} from '../business-statistics';
import { formatSalesPaymentMethod, salesPaymentMethods } from '../sales-payment-methods';
import { downloadStatisticsCsv, downloadStatisticsExcel } from '../business-statistics-export';
import type { StatisticsTab } from '../pages/BusinessStatisticsPage';

const hours = (value: number) => formatNumber(value) + ' giờ';
const money = (value: number | null) => value === null ? 'Chưa đủ dữ liệu' : formatMoney(value);
const time = (value: string) => value.slice(0, 5);
const bookingStatuses: Record<string, string> = {
  COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy', CONFIRMED: 'Đã xác nhận',
  CHECKED_IN: 'Đã nhận sân', PENDING: 'Đang chờ', HELD: 'Đang giữ chỗ',
  PENDING_PAYMENT: 'Chờ thanh toán', PAYMENT_PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán', PARTIALLY_PAID: 'Đã thanh toán một phần',
};
const paymentMethods: Record<string, string> = {
  CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản', ONLINE: 'Trực tuyến', QR: 'Mã QR', SEPAY: 'SePay',
};

const Bars = ({ rows }: { rows: Array<{ label: string; value: number | null; detail: string }> }) => (
  <ul className="space-y-3">
    {rows.map(({ label, value, detail }) => (
      <li key={label}>
        <div className="mb-1 flex justify-between gap-2 text-sm"><span>{label}</span><strong>{detail}</strong></div>
        <div className="h-2 rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-600" style={{ width: Math.max(0, Math.min(100, value ?? 0)) + '%' }} />
        </div>
      </li>
    ))}
  </ul>
);

type Detail = { date: string; type: 'booking' } | { date: string; type: 'sales'; productId: string; name: string; paymentMethodCode: string };

const DetailDialog = ({ detail, branchId, onClose }: { detail: Detail; branchId?: string; onClose: () => void }) => {
  const [keyword, setKeyword] = useState('');
  const booking = useQuery({
    queryKey: ['business-statistics', 'booking-details', branchId, detail.date],
    queryFn: () => statisticsApi.bookingDetails(detail.date, branchId),
    enabled: detail.type === 'booking',
  });
  const sale = useQuery({
    queryKey: ['business-statistics', 'sales-details', branchId, detail.date, detail.type === 'sales' ? detail.productId : ''],
    queryFn: () => statisticsApi.salesDetails(detail.date, detail.type === 'sales' ? detail.productId : '', branchId),
    enabled: detail.type === 'sales',
  });
  const request = detail.type === 'booking' ? booking : sale;
  const normalize = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  const search = normalize(keyword.trim());
  const bookings = (booking.data ?? []).filter((row) =>
    [row.bookingCode, row.customer, row.court, bookingStatuses[row.status] ?? row.status]
      .some((value) => normalize(value).includes(search)));

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={detail.type === 'booking'
        ? 'max-h-[90vh] w-[96vw] max-w-[100rem] overflow-y-auto'
        : 'max-h-[90vh] w-[96vw] max-w-6xl overflow-y-auto'}>
        <DialogHeader>
          <DialogTitle>{detail.type === 'booking' ? 'Chi tiết đặt sân' : 'Chi tiết bán hàng'}</DialogTitle>
          <DialogDescription>
            {formatDate(detail.date)}{detail.type === 'sales' && (' · ' + detail.name + ' · ' + formatSalesPaymentMethod(detail.paymentMethodCode))}
          </DialogDescription>
        </DialogHeader>
        {detail.type === 'booking' && (
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Tìm lượt đặt sân"
              placeholder="Tìm theo mã đặt sân, khách hàng, sân hoặc trạng thái"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
        )}
        {request.isPending && <p role="status" className="text-sm text-slate-600">Đang tải chi tiết…</p>}
        {request.isError && <div role="alert" className="flex items-center justify-between gap-3 text-sm text-red-700">
          Không tải được chi tiết. <Button variant="outline" onClick={() => void request.refetch()}>Thử lại</Button>
        </div>}
        {request.isSuccess && (detail.type === 'booking' ? (
          <StatisticsTable columns={['Ngày đặt', 'Mã đặt sân', 'Sân', 'Ngày đánh', 'Khách hàng', 'Khung giờ', 'Tổng tiền', 'Doanh thu', 'Phương thức thanh toán', 'Trạng thái']}
            empty={search ? 'Không tìm thấy lượt đặt sân phù hợp.' : undefined}
            rows={bookings.map((row) => ({ key: row.id, cells: [formatDate(row.bookedOn), row.bookingCode, row.court, formatDate(row.date), row.customer || '—',
              <span className="inline-block min-w-28 whitespace-nowrap tabular-nums">{time(row.startTime)} – {time(row.endTime)}</span>,
              money(row.amount), money(row.revenue),
              (paymentMethods[row.paymentMethod] ?? row.paymentMethod) || '—', bookingStatuses[row.status] ?? row.status] }))} />
        ) : (
          <StatisticsTable columns={['Ngày', 'Mã đơn hàng', 'Danh mục', 'Sản phẩm', 'Đơn vị', 'Số lượng', 'Đơn giá', 'Thành tiền']}
            rows={(sale.data ?? []).filter((row) => row.paymentMethodCode === detail.paymentMethodCode).map((row) => ({ key: row.id, cells: [formatDate(row.date), row.orderCode, row.category,
              row.productName, row.unit, formatNumber(row.quantity), money(row.unitPrice), money(row.amount)] }))} />
        ))}
      </DialogContent>
    </Dialog>
  );
};

const financeColumns = ['Tổng doanh thu', 'Doanh thu đặt sân', 'Doanh thu bán hàng', 'Giá vốn',
  'Chi phí vận hành', 'Tổng chi phí', 'Lợi nhuận', 'Biên lợi nhuận'];

const financeValues = (finance: ReturnType<typeof summarizeFinance>) => [
  finance.revenue, finance.bookingRevenue, finance.salesRevenue, finance.cogs, finance.operating, finance.costs, finance.profit, finance.margin,
];
const financeCells = (finance: ReturnType<typeof summarizeFinance>) =>
  financeValues(finance).map((value, index) => index === 7 ? formatPercent(value) : money(value));

export const BusinessStatisticsContent = ({ data, range, tab, branches, scopeLabel, branchId, compareBranches, onExpenseSaved }: {
  data: BusinessStatistics; range: DateRange; tab: StatisticsTab; branches: StatisticsBranch[];
  scopeLabel: string; branchId?: string; compareBranches: boolean;
  onExpenseSaved: (date: string) => void;
}) => {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [salesPayment, setSalesPayment] = useState('');
  const [salesCategory, setSalesCategory] = useState('');
  const [salesDateOrder, setSalesDateOrder] = useState('newest');
  const [bookingDateOrder, setBookingDateOrder] = useState('newest');
  const daily = buildDailySeries(data, range);
  const bookingRows = daily.filter((row) => row.bookingCount > 0);
  if (bookingDateOrder === 'newest') bookingRows.reverse();
  const finance = summarizeFinance(data);
  const comparison = compareBranches ? branches.map((branch) => ({ branch, totals: summarizeFinance(data, branch.id) })) : [];
  const bookedHours = sum(data.bookingDays, (row) => row.bookedHours);
  const bookingCount = sum(data.bookingDays, (row) => row.bookingCount);
  const orderCount = sum(data.salesDays, (row) => row.orderCount);
  const financeNotes = <p className="mt-3 text-sm text-slate-600">
    Tổng chi phí lấy từ các khoản đã ghi nhận trong tab Chi phí. Lợi nhuận bằng tổng doanh thu trừ tổng chi phí.
  </p>;
  const branchNames = new Map(branches.map(({ id, name }) => [id, name]));
  const dailyProducts = new Map<string, BusinessStatistics['products'][number]>();
  const dailyProductsByPayment = new Map<string, BusinessStatistics['products'][number]>();
  const products = new Map<string, { key: string; name: string; quantity: number; revenue: number }>();
  for (const row of data.products) {
    const key = row.date + ':' + row.productId;
    const dailyProduct = dailyProducts.get(key);
    if (dailyProduct) {
      dailyProduct.quantity += row.quantity;
      dailyProduct.revenue += row.revenue;
    } else dailyProducts.set(key, { ...row });
    const paymentKey = JSON.stringify([row.date, row.productId, row.paymentMethodCode]);
    const dailyPaymentProduct = dailyProductsByPayment.get(paymentKey);
    if (dailyPaymentProduct) {
      dailyPaymentProduct.quantity += row.quantity;
      dailyPaymentProduct.revenue += row.revenue;
    } else dailyProductsByPayment.set(paymentKey, { ...row });

    const product = products.get(row.productId);
    if (product) {
      product.quantity += row.quantity;
      product.revenue += row.revenue;
    } else products.set(row.productId, { key: row.productId, name: row.productName, quantity: row.quantity, revenue: row.revenue });
  }
  const salesCategories = [...new Set(data.products.map((row) => row.category))].sort((a, b) => a.localeCompare(b, 'vi'));
  const salesRows = [...dailyProductsByPayment].filter(([, row]) =>
    (!salesPayment || row.paymentMethodCode === salesPayment) && (!salesCategory || row.category === salesCategory))
    .sort(([, a], [, b]) =>
      (salesDateOrder === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))
      || a.productName.localeCompare(b.productName, 'vi'));
  const totalProductQuantity = sum(data.products, (row) => row.quantity);
  const bestProducts = [...products.values()].sort((first, second) => second.quantity - first.quantity).slice(0, 5);
  const bestCourts = data.courts.map((row) => ({ ...row, usage: percent(row.bookedHours, row.availableHours) }))
    .filter((row) => row.usage !== null)
    .sort((first, second) => (second.usage ?? 0) - (first.usage ?? 0)).slice(0, 5);

  const bookingReport = [['Ngày sử dụng sân', 'Tổng lượt đặt', 'Tổng giờ đặt', 'Doanh thu'],
    ...bookingRows.map((row) => [row.date, row.bookingCount, row.bookedHours, row.bookingRevenue])];
  const salesReport = [['Ngày', 'Danh mục', 'Sản phẩm', 'Đơn vị', 'Số lượng', 'Doanh thu'],
    ...[...dailyProducts.values()].map((row) => [row.date, row.category, row.productName, row.unit, row.quantity, row.revenue])];
  const expenseReport = [['Ngày', 'Loại chi phí', 'Nội dung', 'Số tiền', 'Chi nhánh', 'Ghi chú'],
    ...data.expenses.map((row) => [row.date, expenseCategories[row.category], row.title, row.amount,
      branchNames.get(row.branchId) ?? '', row.notes])];

  const exportExcel = () => {
    const filename = 'Thong-ke-kinh-doanh-' + scopeLabel.replace(/[<>:"/\\|?*]/g, '-');
    void downloadStatisticsExcel({
      'Đặt sân': { rows: bookingReport, columnWidths: [22, 18, 18, 22] },
      'Bán hàng': { rows: salesReport, columnWidths: [17, 25, 42, 16, 14, 20] },
      'Chi phí': { rows: expenseReport, columnWidths: [17, 25, 44, 20, 28, 44] },
    }, filename, { title: 'THỐNG KÊ KINH DOANH', branch: scopeLabel, ...range }).catch(() => {
      toast.error('Không thể xuất file Excel', 'Vui lòng thử lại.');
    });
  };

  const exportCsv = () => downloadStatisticsCsv({
    'Tổng hợp theo kỳ': [['Phạm vi', 'Từ ngày', 'Đến ngày', ...financeColumns],
      [scopeLabel, range.from, range.to, ...financeValues(finance)]],
    'Doanh thu theo ngày': [['Ngày', 'Đặt sân', 'Bán hàng', 'Tổng doanh thu'],
      ...daily.map((row) => [row.date, row.bookingRevenue, row.salesRevenue, row.total])],
    'Đặt sân theo ngày': bookingReport,
    'Sản phẩm theo ngày': salesReport,
    'Chi phí vận hành': expenseReport,
    ...(compareBranches ? { 'So sánh chi nhánh': [['Chi nhánh', ...financeColumns],
      ...comparison.map(({ branch, totals }) => [branch.name, ...financeValues(totals)])] } : {}),
  }, 'thong-ke-kinh-doanh-' + range.from + '-' + range.to);

  return (
    <div className="space-y-4">
      {(tab === 'overview' || tab === 'bookings' || tab === 'revenue') && <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="outline" onClick={exportExcel}>Xuất Excel</Button>
        {tab !== 'bookings' && <Button size="sm" variant="outline" onClick={exportCsv}>Xuất CSV</Button>}
      </div>}

      {tab === 'overview' && <>
        <StatisticsMetrics items={[
          ['Tổng doanh thu', money(finance.revenue)], ['Doanh thu đặt sân', money(finance.bookingRevenue)],
          ['Doanh thu bán hàng', money(finance.salesRevenue)], ['Tổng chi phí', money(finance.costs)],
          ['Lợi nhuận', money(finance.profit)],
          ['Số đơn bán hàng', formatNumber(orderCount)],
        ]} />
        <StatisticsPanel title="Doanh thu theo thời gian">
          <div className="h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily} margin={{ top: 10, right: 15, bottom: 5, left: 12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(date: string) => formatDate(date).slice(0, 5)} minTickGap={24} />
                <YAxis width={72} tickFormatter={formatNumber} />
                <Tooltip formatter={(value) => money(Number(value))} labelFormatter={(date) => formatDate(String(date))} />
                <Line type="monotone" dataKey="total" name="Tổng doanh thu" stroke="#047857" strokeWidth={2} dot={daily.length === 1} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </StatisticsPanel>
        <div className="grid gap-4 lg:grid-cols-2">
          <StatisticsPanel title="Cơ cấu doanh thu">
            <Bars rows={[
              { label: 'Đặt sân', value: percent(finance.bookingRevenue, finance.revenue), detail: money(finance.bookingRevenue) },
              { label: 'Bán hàng', value: percent(finance.salesRevenue, finance.revenue), detail: money(finance.salesRevenue) },
            ]} />
          </StatisticsPanel>
          <StatisticsPanel title="Sân có tỷ lệ sử dụng cao">
            <StatisticsTable columns={['Sân', 'Tổng lượt đặt', 'Tổng giờ đặt', 'Giờ có thể hoạt động', 'Tỷ lệ sử dụng']} rows={bestCourts.map((row) => ({
              key: row.courtId, cells: [row.courtName, formatNumber(row.bookingCount), hours(row.bookedHours),
                hours(row.availableHours), formatPercent(row.usage)],
            }))} />
          </StatisticsPanel>
          <StatisticsPanel title="Sản phẩm bán chạy">
            <StatisticsTable columns={['Sản phẩm', 'Số lượng', 'Doanh thu']} rows={bestProducts.map((row) => ({
              key: row.key, cells: [row.name, formatNumber(row.quantity), money(row.revenue)],
            }))} />
          </StatisticsPanel>
          <StatisticsPanel title="Khung giờ cao điểm">
            <StatisticsTable columns={['Khung giờ', 'Lượt đặt', 'Doanh thu']} rows={data.peakSlots.map((row) => ({
              key: row.slot, cells: [row.slot, formatNumber(row.bookingCount), money(row.revenue)],
            }))} />
          </StatisticsPanel>
          {compareBranches && <StatisticsPanel title="So sánh chi nhánh">
            <StatisticsTable columns={['Chi nhánh', 'Đặt sân', 'Bán hàng', 'Tổng doanh thu']} rows={comparison.map(({ branch, totals }) => ({
              key: branch.id, cells: [branch.name, money(totals.bookingRevenue), money(totals.salesRevenue), money(totals.revenue)],
            }))} />
          </StatisticsPanel>}
        </div>
        {financeNotes}
      </>}

      {tab === 'bookings' && <>
        <StatisticsMetrics items={[
          ['Tổng số lượt đặt sân', formatNumber(bookingCount)],
          ['Lượt đã hủy', formatNumber(sum(data.bookingDays, (row) => row.cancelledCount))],
          ['Số giờ đã đặt', hours(bookedHours)], ['Doanh thu đặt sân', money(finance.bookingRevenue)],
        ]} />
        <StatisticsPanel title="Đặt sân theo ngày">
          <StatisticsSelect
            label="Sắp xếp theo ngày"
            icon={ArrowUpDown}
            value={bookingDateOrder}
            onChange={setBookingDateOrder}
            options={[
              { value: 'newest', label: 'Mới nhất trước' },
              { value: 'oldest', label: 'Cũ nhất trước' },
            ]}
            className="mb-4 max-w-xs"
          />
          <StatisticsTable columns={['Ngày sử dụng sân', 'Tổng lượt đặt', 'Tổng giờ đặt', 'Doanh thu', 'Thao tác']}
            rows={bookingRows.map((row) => ({ key: row.date,
              cells: [formatDate(row.date), formatNumber(row.bookingCount), hours(row.bookedHours), money(row.bookingRevenue),
                <Button size="sm" variant="outline" className="rounded-lg" aria-label={'Xem chi tiết đặt sân ngày ' + formatDate(row.date)}
                  onClick={() => setDetail({ type: 'booking', date: row.date })}>Xem chi tiết</Button>] }))} />
        </StatisticsPanel>
      </>}

      {tab === 'sales' && <>
        <StatisticsMetrics items={[
          ['Số đơn bán hàng', formatNumber(orderCount)], ['Doanh thu bán hàng', money(finance.salesRevenue)],
          ['Số lượng sản phẩm bán ra', formatNumber(totalProductQuantity)],
          ['Giá trị đơn hàng trung bình', money(orderCount ? finance.salesRevenue / orderCount : 0)],
        ]} />
        <StatisticsPanel title="Bán hàng theo ngày và sản phẩm">
          <p className="mb-3 text-sm text-slate-600">Doanh thu theo sản phẩm tính từ số lượng và đơn giá. KPI doanh thu lấy số tiền POS thực thu sau hoàn tiền.</p>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <StatisticsSelect
              label="Phương thức thanh toán"
              icon={CreditCard}
              value={salesPayment || '__all__'}
              onChange={(value) => setSalesPayment(value === '__all__' ? '' : value)}
              options={[
                { value: '__all__', label: 'Tất cả phương thức' },
                ...Object.entries(salesPaymentMethods).map(([code, label]) => ({ value: code, label })),
              ]}
            />
            <StatisticsSelect
              label="Danh mục"
              icon={Tags}
              value={salesCategory || '__all__'}
              onChange={(value) => setSalesCategory(value === '__all__' ? '' : value)}
              options={[
                { value: '__all__', label: 'Tất cả danh mục' },
                ...salesCategories.filter(Boolean).map((category) => ({ value: category, label: category })),
              ]}
            />
            <StatisticsSelect
              label="Sắp xếp theo ngày"
              icon={ArrowUpDown}
              value={salesDateOrder}
              onChange={setSalesDateOrder}
              options={[
                { value: 'newest', label: 'Mới nhất trước' },
                { value: 'oldest', label: 'Cũ nhất trước' },
              ]}
            />
          </div>
          <StatisticsTable columns={['Ngày', 'Danh mục', 'Sản phẩm', 'Đơn vị', 'Phương thức thanh toán', 'Số lượng bán', 'Doanh thu', 'Thao tác']}
            empty="Không có dữ liệu bán hàng phù hợp."
            rows={salesRows.map(([key, row]) => ({ key, cells: [formatDate(row.date), row.category, row.productName, row.unit,
              formatSalesPaymentMethod(row.paymentMethodCode), formatNumber(row.quantity), money(row.revenue),
              <Button size="sm" variant="outline" className="rounded-lg" aria-label={'Xem chi tiết bán ' + row.productName + ' ngày ' + formatDate(row.date)}
                onClick={() => setDetail({ type: 'sales', date: row.date, productId: row.productId, name: row.productName, paymentMethodCode: row.paymentMethodCode })}>Xem chi tiết</Button>] }))} />
        </StatisticsPanel>
      </>}

      {tab === 'expenses' && <ExpensePanel expenses={data.expenses} branches={branches} range={range} onExpenseSaved={onExpenseSaved} />}

      {tab === 'revenue' && <>
        <StatisticsMetrics items={financeCells(finance).flatMap((value, index) =>
          financeColumns[index] === 'Giá vốn' ? [] : [[financeColumns[index], value]])} />
        <StatisticsPanel title="Doanh thu theo ngày">
          <StatisticsTable columns={['Ngày', 'Doanh thu đặt sân', 'Doanh thu bán hàng', 'Tổng doanh thu']}
            rows={[...daily].reverse().map((row) => ({ key: row.date, cells: [formatDate(row.date), money(row.bookingRevenue), money(row.salesRevenue), money(row.total)] }))} />
        </StatisticsPanel>
        <StatisticsPanel title="Tổng hợp tài chính theo kỳ">
          <StatisticsTable columns={['Chỉ tiêu', 'Giá trị']} rows={financeCells(finance).map((value, index) => ({
            key: financeColumns[index], cells: [financeColumns[index], value],
          }))} />
          {financeNotes}
        </StatisticsPanel>
        {compareBranches && <StatisticsPanel title="So sánh hiệu quả kinh doanh theo chi nhánh">
          <StatisticsTable columns={['Chi nhánh', 'Doanh thu', ...financeColumns.slice(3)]}
            rows={comparison.map(({ branch, totals }) => ({ key: branch.id,
              cells: [branch.name, money(totals.revenue), ...financeCells(totals).slice(3)] }))} />
        </StatisticsPanel>}
      </>}

      {detail && <DetailDialog detail={detail} branchId={branchId} onClose={() => setDetail(null)} />}
    </div>
  );
};
