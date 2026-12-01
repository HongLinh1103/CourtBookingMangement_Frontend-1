// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { StatisticsTable } from '../components/BusinessStatisticsLayout';
import BusinessStatisticsPage from './BusinessStatisticsPage';
import { getPresetRange, type BusinessStatistics, type StatisticsBranch } from '../business-statistics';

const apiMocks = vi.hoisted(() => ({
  branches: vi.fn(),
  report: vi.fn(),
  bookingDetails: vi.fn(),
  salesDetails: vi.fn(),
  saveExpense: vi.fn(),
  deleteExpense: vi.fn(),
}));

vi.mock('react-i18next', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    useTranslation: () => ({
      t: (_key: string, fallback?: string) => fallback ?? _key,
      i18n: { language: 'vi' },
    }),
  };
});

vi.mock('../business-statistics', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    statisticsApi: {
      branches: apiMocks.branches,
      report: apiMocks.report,
      bookingDetails: apiMocks.bookingDetails,
      salesDetails: apiMocks.salesDetails,
      saveExpense: apiMocks.saveExpense,
      deleteExpense: apiMocks.deleteExpense,
    },
  };
});

const weekRange = getPresetRange('week', 'Asia/Bangkok');
const formatDisplayDate = (iso: string) => iso.split('-').reverse().join('/');

const sampleBranches: StatisticsBranch[] = [
  { id: 'b1', name: 'Cơ sở Quận 1', timeZone: 'Asia/Bangkok', isOwner: true },
  { id: 'b2', name: 'Cơ sở Quận 7', timeZone: 'Asia/Bangkok', isOwner: true },
];

const sampleReport: BusinessStatistics = {
  bookingDays: [
    {
      branchId: 'b1',
      date: weekRange.from,
      bookingCount: 4,
      dailyBookingCount: 4,
      completedCount: 4,
      cancelledCount: 0,
      bookedHours: 6,
      usedHours: 6,
      revenue: 900000,
    },
    {
      branchId: 'b1',
      date: weekRange.to,
      bookingCount: 8,
      dailyBookingCount: 8,
      completedCount: 7,
      cancelledCount: 1,
      bookedHours: 10,
      usedHours: 9,
      revenue: 1600000,
    },
  ],
  salesDays: [
    { branchId: 'b1', date: weekRange.from, orderCount: 2, revenue: 120000 },
    { branchId: 'b1', date: weekRange.to, orderCount: 1, revenue: 50000 },
  ],
  courts: [
    {
      courtId: 'c1',
      branchId: 'b1',
      courtName: 'Sân 1',
      usedHours: 15,
      bookingCount: 12,
      bookedHours: 16,
      availableHours: 20,
    },
  ],
  peakSlots: [{ slot: '18:00 - 19:00', bookingCount: 5, revenue: 800000 }],
  products: [
    {
      branchId: 'b1',
      date: weekRange.from,
      productId: 'p1',
      productName: 'Nước suối',
      category: 'Đồ uống',
      unit: 'Chai',
      quantity: 12,
      revenue: 120000,
      cost: 60000,
      paymentMethodCode: 'CASH',
    },
    {
      branchId: 'b1',
      date: weekRange.to,
      productId: 'p2',
      productName: 'Vợt cầu lông',
      category: 'Dụng cụ',
      unit: 'Cây',
      quantity: 1,
      revenue: 500000,
      cost: 350000,
      paymentMethodCode: 'BANK_TRANSFER',
    },
  ],
  expenses: [
    {
      id: 'e1',
      branchId: 'b1',
      date: weekRange.from,
      category: 'electricity',
      title: 'Tiền điện tháng 11',
      amount: 450000,
      notes: 'Hóa đơn kỳ 11',
    },
    {
      id: 'e2',
      branchId: 'b2',
      date: weekRange.to,
      category: 'water',
      title: 'Tiền nước tháng 11',
      amount: 150000,
      notes: null,
    },
  ],
};

function renderPage(initialEntry = '/pos-management/dashboard') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <BusinessStatisticsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function selectRadixOption(triggerAriaLabel: string, optionLabel: string) {
  const trigger = await screen.findByRole('combobox', { name: triggerAriaLabel });
  fireEvent.click(trigger);
  const listbox = await screen.findByRole('listbox');
  fireEvent.click(within(listbox).getByRole('option', { name: optionLabel }));
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  apiMocks.branches.mockResolvedValue(sampleBranches);
  apiMocks.report.mockResolvedValue(sampleReport);
  apiMocks.saveExpense.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

it('supports switching branches and applying custom PosDatePicker date range', async () => {
  renderPage();

  await waitFor(() => {
    expect(apiMocks.report).toHaveBeenCalledWith(undefined, expect.any(Object));
  });

  await selectRadixOption('Chi nhánh thống kê', 'Cơ sở Quận 7');
  await waitFor(() => {
    expect(apiMocks.report).toHaveBeenCalledWith('b2', expect.any(Object));
  });

  fireEvent.click(screen.getByRole('button', { name: 'Tùy chọn' }));

  const fromBtn = screen.getByRole('button', { name: 'Từ ngày' });
  fireEvent.click(fromBtn);
  const fromDialog = screen.getByRole('dialog', { name: 'Từ ngày' });
  const dayButtons = within(fromDialog)
    .getAllByRole('button')
    .filter((btn) => /^\d+$/.test(btn.textContent ?? '') && !(btn as HTMLButtonElement).disabled);
  fireEvent.click(dayButtons[0]);

  fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));
  await waitFor(() => {
    const lastCall = apiMocks.report.mock.calls.at(-1);
    expect(lastCall?.[0]).toBe('b2');
  });
});

it('reorders bookings rows with the Radix Select sort control', async () => {
  renderPage('/pos-management/dashboard?tab=bookings');

  await screen.findByText('Đặt sân theo ngày');
  fireEvent.click(screen.getByRole('button', { name: '7 ngày gần nhất' }));

  const rowsBefore = await screen.findAllByRole('row');
  expect(rowsBefore[1].textContent).toContain(formatDisplayDate(weekRange.to));

  await selectRadixOption('Sắp xếp theo ngày', 'Cũ nhất trước');

  const rowsAfter = screen.getAllByRole('row');
  expect(rowsAfter[1].textContent).toContain(formatDisplayDate(weekRange.from));
});

it('filters and sorts sales rows with payment, category, and date order Radix Selects', async () => {
  renderPage('/pos-management/dashboard?tab=sales');

  await screen.findByText('Bán hàng theo ngày và sản phẩm');
  expect(screen.getByText('Nước suối')).toBeTruthy();
  expect(screen.getByText('Vợt cầu lông')).toBeTruthy();

  await selectRadixOption('Phương thức thanh toán', 'Chuyển khoản');
  expect(screen.queryByText('Nước suối')).toBeNull();
  expect(screen.getByText('Vợt cầu lông')).toBeTruthy();

  await selectRadixOption('Phương thức thanh toán', 'Tất cả phương thức');
  await selectRadixOption('Danh mục', 'Đồ uống');
  expect(screen.getByText('Nước suối')).toBeTruthy();
  expect(screen.queryByText('Vợt cầu lông')).toBeNull();

  await selectRadixOption('Danh mục', 'Tất cả danh mục');
  await selectRadixOption('Sắp xếp theo ngày', 'Cũ nhất trước');
  const rows = screen.getAllByRole('row');
  expect(rows[1].textContent).toContain('Nước suối');
});

it('filters expenses with Radix Select and creates expense using Radix Selects and PosDatePicker', async () => {
  renderPage('/pos-management/dashboard?tab=expenses');

  await screen.findByText('Chi phí vận hành');
  expect(screen.getByText('Tiền điện tháng 11')).toBeTruthy();
  expect(screen.getByText('Tiền nước tháng 11')).toBeTruthy();

  await selectRadixOption('Lọc loại chi phí', 'Nước');
  expect(screen.queryByText('Tiền điện tháng 11')).toBeNull();
  expect(screen.getByText('Tiền nước tháng 11')).toBeTruthy();

  // Read-only view dialog disables date picker and select fields
  fireEvent.click(screen.getByRole('button', { name: 'Xem' }));
  const viewDialog = await screen.findByRole('dialog');
  expect((within(viewDialog).getByRole('button', { name: 'Ngày phát sinh' }) as HTMLButtonElement).disabled).toBe(true);
  expect(within(viewDialog).getByRole('combobox', { name: 'Chi nhánh' }).hasAttribute('disabled')).toBe(true);
  fireEvent.click(within(viewDialog).getByRole('button', { name: 'Đóng' }));

  // Create expense
  fireEvent.click(screen.getByRole('button', { name: 'Thêm chi phí' }));
  const createDialog = await screen.findByRole('dialog');

  fireEvent.click(within(createDialog).getByRole('combobox', { name: 'Chi nhánh' }));
  const branchListbox = await screen.findByRole('listbox');
  fireEvent.click(within(branchListbox).getByRole('option', { name: 'Cơ sở Quận 7' }));

  fireEvent.click(within(createDialog).getByRole('combobox', { name: 'Loại chi phí' }));
  const categoryListbox = await screen.findByRole('listbox');
  fireEvent.click(within(categoryListbox).getByRole('option', { name: 'Bảo trì' }));

  fireEvent.change(within(createDialog).getByLabelText('Số tiền (VND)'), { target: { value: '250000' } });
  fireEvent.change(within(createDialog).getByLabelText('Nội dung'), { target: { value: 'Sửa đèn sân 2' } });
  fireEvent.click(within(createDialog).getByRole('button', { name: 'Lưu chi phí' }));

  await waitFor(() => {
    expect(apiMocks.saveExpense).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({
        branchId: 'b2',
        category: 'maintenance',
        title: 'Sửa đèn sân 2',
        amount: 250000,
      }),
    );
  });
});

it('aligns numeric and action columns in StatisticsTable and renders polished empty states', () => {
  const { rerender } = render(
    <StatisticsTable
      columns={['Sản phẩm', 'Số lượng', 'Doanh thu', 'Thao tác']}
      rows={[
        {
          key: 'p1',
          cells: ['Nước suối', '12', '120.000 ₫', <button type="button">Xem</button>],
        },
      ]}
    />,
  );

  expect(screen.getByRole('columnheader', { name: 'Sản phẩm' }).className).toContain('text-left');
  expect(screen.getByRole('columnheader', { name: 'Số lượng' }).className).toContain('text-right');
  expect(screen.getByRole('columnheader', { name: 'Doanh thu' }).className).toContain('text-right');
  expect(screen.getByRole('columnheader', { name: 'Thao tác' }).className).toContain('text-right');

  const qtyCell = screen.getByRole('cell', { name: '12' });
  expect(qtyCell.className).toContain('text-right');
  expect(qtyCell.className).toContain('tabular-nums');

  rerender(
    <StatisticsTable
      columns={['Sản phẩm', 'Số lượng']}
      rows={[]}
      empty="Không có dữ liệu phù hợp."
    />,
  );
  expect(screen.getByText('Không có dữ liệu phù hợp.')).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();

  rerender(
    <StatisticsTable
      columns={['Sản phẩm', 'Số lượng']}
      rows={[]}
      showEmptyTable
      empty="Chưa có bản ghi."
    />,
  );
  expect(screen.getByRole('table')).toBeTruthy();
  expect(screen.getByText('Chưa có bản ghi.')).toBeTruthy();
});
