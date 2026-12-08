// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NotificationBell } from './NotificationBell';
import NotificationManagementPage from './NotificationManagementPage';

const mock = vi.hoisted(() => ({
  count: 122,
  permitted: true,
  page: vi.fn(),
  recent: vi.fn(),
  mutate: vi.fn(),
  booking: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'vi' } }),
}));
vi.mock('@/features/auth/authorization', () => ({
  useAuthorization: () => ({ hasPermission: () => mock.permitted, hasRole: () => false }),
}));
vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: 'recipient' }, hasHydrated: true, isAuthenticated: () => true }),
}));
vi.mock('@/hooks/branches/useMyBranches', () => ({
  useMyBranches: () => ({ data: [{ id: 'branch-id', name: 'Branch' }] }),
}));
vi.mock('./notification-api', () => ({
  useNotificationCount: () => ({ data: { unreadCount: mock.count } }),
  useNotificationPage: mock.page,
  useNotificationRecent: mock.recent,
  useNotificationRead: () => ({ mutate: mock.mutate }),
  useNotificationBooking: mock.booking,
}));

const list = {
  data: {
    items: [{
      id: 'notice-id', title: 'Booking confirmed', message: 'Customer booked the court',
      branchName: 'Branch', bookingCode: 'BK101', courtName: 'Court 01',
      createdAt: '2026-12-01T12:00:00Z', isRead: false,
    }],
    totalInbox: 26, totalPages: 2, unreadCount: 1,
  },
};

beforeEach(() => {
  mock.permitted = true;
  mock.count = 122;
  mock.page.mockReset().mockReturnValue(list);
  mock.recent.mockReset().mockReturnValue({ isPending: false, isSuccess: true, data: list.data });
  mock.booking.mockReset().mockReturnValue({ isPending: false, isError: false });
  mock.mutate.mockClear();
});
afterEach(cleanup);

it('caps the bell badge and hides the bell without permission', () => {
  const view = render(<MemoryRouter><NotificationBell /></MemoryRouter>);
  expect(screen.getByText('99+')).toBeTruthy();
  mock.permitted = false;
  view.rerender(<MemoryRouter><NotificationBell /></MemoryRouter>);
  expect(screen.queryByRole('button')).toBeNull();
});

it('uses URL filters, API pagination and a recipient-scoped selection', () => {
  render(<MemoryRouter initialEntries={['/notifications?read=unread&branchId=branch-id&search=BK101']}>
    <NotificationManagementPage />
  </MemoryRouter>);
  expect(mock.page).toHaveBeenLastCalledWith('recipient', expect.objectContaining({
    isRead: false, branchId: 'branch-id', search: 'BK101', page: 1, pageSize: 20,
  }));
  fireEvent.click(screen.getByRole('button', { name: 'bookingNotifications.markVisible' }));
  expect(mock.mutate).toHaveBeenCalledWith({ ids: ['notice-id'] }, expect.anything());
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'bookingNotifications.markSelected' }));
  expect(mock.mutate).toHaveBeenCalledWith({ ids: ['notice-id'] }, expect.anything());
  fireEvent.click(screen.getByRole('button', { name: 'bookingNotifications.next' }));
  expect(mock.page).toHaveBeenLastCalledWith('recipient', expect.objectContaining({ page: 2 }));
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'bookingNotifications.next' }).disabled).toBe(true);
});

it('renders distinct retry and empty states', () => {
  mock.page.mockReturnValueOnce({ isError: true });
  const view = render(<MemoryRouter><NotificationManagementPage /></MemoryRouter>);
  expect(screen.getByRole('alert')).toBeTruthy();
  mock.page.mockReturnValue({ data: { items: [], totalInbox: 0, totalPages: 0, unreadCount: 0 } });
  view.rerender(<MemoryRouter><NotificationManagementPage /></MemoryRouter>);
  expect(screen.getByText('bookingNotifications.empty')).toBeTruthy();
});

it('switches status tabs, resets filtered empty state, and opens booking detail', () => {
  mock.booking.mockReturnValue({
    isPending: false,
    isError: false,
    data: {
      bookingId: 'b1',
      bookingCode: 'BK101',
      branchName: 'Branch',
      customerName: 'Nguyen Van A',
      phoneNumber: '0901234567',
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      bookingType: 'FLEXIBLE',
      paymentMethod: 'SEPAY',
      totalAmount: 200000,
      paidAmount: 200000,
      remainingAmount: 0,
      notes: 'Court near entrance',
      details: [{
        bookingDetailId: 'd1',
        courtName: 'Court 01',
        bookingDate: '2026-12-01',
        startTime: '18:00:00',
        endTime: '19:00:00',
        price: 200000,
      }],
    },
  });

  render(<MemoryRouter initialEntries={['/notifications']}><NotificationManagementPage /></MemoryRouter>);

  fireEvent.click(screen.getByRole('button', { name: /bookingNotifications\.read/ }));
  expect(mock.page).toHaveBeenLastCalledWith('recipient', expect.objectContaining({
    isRead: true,
    page: 1,
  }));

  fireEvent.click(screen.getByRole('button', { name: 'bookingNotifications.openBooking' }));
  expect(screen.getByText('Nguyen Van A')).toBeTruthy();
  expect(screen.getByText('Court near entrance')).toBeTruthy();
});

it('renders recent notifications and footer actions inside the bell popover', async () => {
  render(<MemoryRouter><NotificationBell /></MemoryRouter>);
  const trigger = screen.getByRole('button', { name: 'bookingNotifications.bell' });
  fireEvent.keyDown(trigger, { key: 'Enter' });
  expect(await screen.findByText('Booking confirmed')).toBeTruthy();
  expect(screen.getByText('#BK101')).toBeTruthy();
  expect(screen.getByText('bookingNotifications.markAll')).toBeTruthy();
  expect(screen.getByText('bookingNotifications.viewAll')).toBeTruthy();
});

it('selects and clears dates with the custom date picker', () => {
  render(<MemoryRouter initialEntries={['/notifications']}><NotificationManagementPage /></MemoryRouter>);

  fireEvent.click(screen.getByRole('button', { name: 'bookingNotifications.fromDate' }));
  fireEvent.click(screen.getByRole('button', { name: '15' }));

  const now = new Date();
  const expectedIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-15`;
  expect(mock.page).toHaveBeenLastCalledWith('recipient', expect.objectContaining({
    fromDate: expectedIso,
    page: 1,
  }));

  fireEvent.click(screen.getByRole('button', { name: 'bookingNotifications.clearDate' }));
  expect(mock.page).toHaveBeenLastCalledWith('recipient', expect.objectContaining({
    fromDate: undefined,
    page: 1,
  }));
});
