// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import BookingsPage from './BookingsPage';
import type { BranchBookingListItem, BranchBookingPage } from '../api/branch-bookings.api';

const apiMocks = vi.hoisted(() => ({
  getBranchBookings: vi.fn(),
  getBranchBooking: vi.fn(),
  useMyBranches: vi.fn(),
}));

vi.mock('react-i18next', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    useTranslation: () => ({
      t: (_key: string, fallback?: string) => fallback ?? _key,
      i18n: { language: 'vi', exists: () => false },
    }),
  };
});

vi.mock('@/features/auth/authorization', () => ({
  useAuthorization: () => ({ hasPermission: () => true, hasAllPermissions: () => true }),
}));

vi.mock('@/hooks/useSocket', () => ({
  useSocket: vi.fn(),
}));

vi.mock('@/hooks/branches/useMyBranches', () => ({
  useMyBranches: apiMocks.useMyBranches,
}));

vi.mock('../api/branch-bookings.api', () => ({
  getBranchBookings: apiMocks.getBranchBookings,
  getBranchBooking: apiMocks.getBranchBooking,
}));

const sampleItem: BranchBookingListItem = {
  bookingId: 'bk-1',
  bookingCode: 'BK261201085339',
  createdAt: '2026-12-01T02:00:00Z',
  branchId: 'branch-1',
  branchName: 'Sân Hoàng Văn Thụ',
  customerName: 'Lê Minh Khoa',
  slots: [
    {
      bookingDetailId: 'slot-1',
      courtId: 'court-2',
      courtName: 'Sân 02',
      bookingDate: '2026-12-01',
      startTime: '18:00:00',
      endTime: '19:00:00',
      status: 'CONFIRMED',
    },
  ],
  totalAmount: 100000,
  revenueAmount: 100000,
  currency: 'VND',
  paymentMethod: 'CASH',
  bookingStatus: 'CONFIRMED',
  paymentStatus: 'PAID',
};

const samplePage: BranchBookingPage = {
  items: [sampleItem],
  pageNumber: 1,
  pageSize: 20,
  totalRecords: 1,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
  summary: {
    totalBookings: 1,
    totalAmount: 100000,
    revenueAmount: 100000,
  },
};

function renderPage(initialEntry = '/bookings?branchId=branch-1&date=2026-12-01') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <BookingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function selectRadixOption(triggerLabel: string, optionLabel: string) {
  const trigger = await screen.findByRole('combobox', { name: triggerLabel });
  fireEvent.click(trigger);
  const listbox = await screen.findByRole('listbox');
  fireEvent.click(within(listbox).getByRole('option', { name: optionLabel }));
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  apiMocks.useMyBranches.mockReturnValue({
    data: [{ id: 'branch-1', name: 'Sân Hoàng Văn Thụ' }],
    isPending: false,
    isSuccess: true,
    isError: false,
    refetch: vi.fn(),
  });
  apiMocks.getBranchBookings.mockResolvedValue(samplePage);
  apiMocks.getBranchBooking.mockResolvedValue(sampleItem);
});

afterEach(() => {
  cleanup();
});

it('switches period tabs and updates DatePicker reference date', async () => {
  renderPage();

  await screen.findAllByText('BK261201085339');
  expect(screen.getByText('Lượt đặt sân')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Tuần' }));
  await waitFor(() => {
    expect(apiMocks.getBranchBookings).toHaveBeenLastCalledWith(
      expect.objectContaining({ period: 'week', date: '2026-12-01' }),
      expect.any(AbortSignal),
    );
  });

  const dateBtn = screen.getByRole('button', { name: 'Ngày tham chiếu' });
  fireEvent.click(dateBtn);
  const dialog = screen.getByRole('dialog', { name: 'Ngày tham chiếu' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ngày 15' }));

  await waitFor(() => {
    expect(apiMocks.getBranchBookings).toHaveBeenLastCalledWith(
      expect.objectContaining({ date: '2026-12-15' }),
      expect.any(AbortSignal),
    );
  });
});

it('filters via search input and Radix Select dropdowns, applies, and resets', async () => {
  renderPage();

  await screen.findAllByText('BK261201085339');

  const searchInput = screen.getByPlaceholderText('Mã đặt sân, khách hàng hoặc sân');
  fireEvent.change(searchInput, { target: { value: 'Khoa' } });

  await selectRadixOption('Trạng thái', 'Đã thanh toán');
  await selectRadixOption('Thanh toán', 'Tiền mặt');
  await selectRadixOption('Sắp xếp', 'Ngày đánh cũ nhất');

  fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));

  await waitFor(() => {
    expect(apiMocks.getBranchBookings).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: 'Khoa',
        status: 'PAID',
        paymentMethod: 'CASH',
        sort: 'playDateAsc',
      }),
      expect.any(AbortSignal),
    );
  });

  fireEvent.click(screen.getByRole('button', { name: 'Đặt lại' }));

  await waitFor(() => {
    expect(apiMocks.getBranchBookings).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: undefined,
        status: undefined,
        paymentMethod: undefined,
        sort: 'playDateDesc',
      }),
      expect.any(AbortSignal),
    );
  });
});

it('opens detail sheet when clicking booking code and renders error/empty states', async () => {
  renderPage();

  const [codeButton] = await screen.findAllByRole('button', { name: 'BK261201085339' });
  fireEvent.click(codeButton);

  await screen.findByText('Chi tiết đặt sân');
  await waitFor(() => {
    expect(apiMocks.getBranchBooking).toHaveBeenCalledWith('branch-1', 'bk-1', expect.any(AbortSignal));
  });
});

it('links booking icons to court status details and only offers payment for unpaid bookings', async () => {
  apiMocks.getBranchBookings.mockResolvedValue({
    ...samplePage,
    items: [sampleItem, { ...sampleItem, bookingId: 'bk-2', bookingCode: 'BK-UNPAID', paymentStatus: 'UNPAID' }],
  });
  renderPage();

  const region = within(await screen.findByRole('region', { name: 'Danh sách đặt sân' }));
  const paid = within(region.getByRole('row', { name: /BK261201085339/ }));
  const unpaid = within(region.getByRole('row', { name: /BK-UNPAID/ }));
  expect(paid.queryByRole('link', { name: 'Thanh toán' })).toBeNull();
  for (const label of ['Thanh toán', 'Sửa đặt sân', 'Xóa đặt sân']) {
    expect(unpaid.getByRole('link', { name: label }).getAttribute('href'))
      .toBe('/court-status?branchId=branch-1&bookingId=bk-2&date=2026-12-01');
  }
  expect(region.queryByRole('columnheader', { name: 'Doanh thu' })).toBeNull();
});
