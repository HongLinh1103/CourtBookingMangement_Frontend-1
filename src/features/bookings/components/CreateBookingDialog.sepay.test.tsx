// @vitest-environment jsdom
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '@/lib/axios';
import { bookingApi } from '../api/booking.api';
import { paymentApi } from '@/features/payments/api/payment.api';
import type { BookingPaymentStatus } from '@/features/payments/api/payment.api';
import { toast } from '@/lib/toast';
import { CreateBookingDialog } from './CreateBookingDialog';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../api/booking.api', async (importOriginal) => {
  const { bookingApi: actual } = await importOriginal<{ bookingApi: typeof bookingApi }>();
  return { bookingApi: { ...actual, createBooking: vi.fn() } };
});
vi.mock('@/lib/axios', () => ({ http: { delete: vi.fn() } }));
vi.mock('@/features/payments/api/payment.api', () => ({
  paymentApi: { createSePayPayment: vi.fn(), getBookingPaymentStatus: vi.fn() },
}));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const currentUser = vi.hoisted(() => ({ role: 'CUSTOMER' }));
vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: Object.assign(
    (select: (state: { hasHydrated: boolean; isAuthenticated: () => boolean }) => unknown) =>
      select({ hasHydrated: true, isAuthenticated: () => true }),
    { getState: () => ({ isAuthenticated: () => true }) },
  ),
}));
vi.mock('@/features/auth/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({
    user: { role: currentUser.role, fullName: 'Account Name', phoneNumber: '0912345678' },
    isLoading: false,
  }),
}));
vi.mock('../hooks/useCalculateBookingPrice', () => ({
  useCalculateBookingPrice: () => ({ data: { totalAmount: 220000 } }),
}));

const bookingId = 'booking-1';
const paymentId = 'payment-1';
const queryKey = ['payments', 'booking-status', bookingId];
const schedule = {
  branchId: 'branch-1',
  branchName: 'Test branch',
  bookingDate: '2027-12-01',
  startTime: '16:00',
  endTime: '18:00',
  courts: [{ courtId: 'court-1', courtName: 'Court 1' }],
};
const pendingPayment: BookingPaymentStatus = {
  bookingId, paymentId, status: 'PENDING', bookingStatus: 'pending_payment', amount: 220000,
  paidAt: null, payUrl: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  currentUser.role = 'CUSTOMER';
  sessionStorage.clear();
  const serverTime = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 300_000).toISOString();
  vi.mocked(bookingApi.createBooking).mockResolvedValue({
    bookingId, bookingCode: 'BK123', branchId: schedule.branchId, customerId: 'customer-1',
    customerName: 'Guest', phoneNumber: '0912345678', bookingStatus: 'PENDING_PAYMENT',
    bookingType: 'FLEXIBLE', paymentMethod: 'SEPAY', totalAmount: 220000, notes: null,
    expiresAt, serverTime, holdToken: 'hold-token',
    details: [{ ...schedule.courts[0], bookingDate: schedule.bookingDate,
      startTime: schedule.startTime, endTime: schedule.endTime, price: 220000 }],
  });
  vi.mocked(paymentApi.createSePayPayment).mockResolvedValue({
    paymentId, bookingId, bookingCode: 'BK123', paymentCode: 'BCM0011223344',
    amount: 220000, status: 'PENDING', qrUrl: 'https://example.test/qr.png',
    bankCode: 'MB', bankAccountNumber: '0000', accountHolderName: 'Test',
    expiresAt, serverTime, remainingSeconds: 300,
  });
  vi.mocked(paymentApi.getBookingPaymentStatus).mockResolvedValue(pendingPayment);
});

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
});

async function openPayment({ createQr = true, onClose = vi.fn() } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}>
    <MemoryRouter>
      <CreateBookingDialog isOpen onClose={onClose} selection={schedule} />
    </MemoryRouter>
  </QueryClientProvider>);
  const form = screen.getByRole('combobox').closest('form')!;
  fireEvent.change(form.querySelector('select[name=paymentMethod]')!, { target: { value: 'SEPAY' } });
  fireEvent.submit(form);
  await waitFor(() => expect(bookingApi.createBooking).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: 'SEPAY' }), expect.any(String)));
  await screen.findByRole('heading', { name: 'booking.payment.holdCreated' });
  expect(toast.success).not.toHaveBeenCalled();
  if (!createQr) return queryClient;
  fireEvent.click(screen.getByRole('button', { name: 'booking.payment.pay' }));
  await screen.findByRole('img', { name: 'booking.payment.qrAlt' });
  await waitFor(() => expect(queryClient.getQueryData(queryKey)).toEqual(pendingPayment));
  return queryClient;
}

function refetchStatus(client: QueryClient, payment: BookingPaymentStatus) {
  vi.mocked(paymentApi.getBookingPaymentStatus).mockResolvedValue(payment);
  return act(async () => { await client.refetchQueries({ queryKey }); });
}

describe('SePay booking confirmation', () => {
  it.each([false, true])('sends the cancellation request when closing with createQr=%s', async (createQr) => {
    const onClose = vi.fn();
    await openPayment({ createQr, onClose });

    fireEvent.click(screen.getByRole('button', { name: 'booking.actions.close' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(http.delete).toHaveBeenCalledWith(`/api/booking-holds/${bookingId}`, {
      headers: { 'X-Booking-Hold-Token': 'hold-token' },
    });
  });

  it('shows success once and refreshes booking data after the server confirms both statuses', async () => {
    const client = await openPayment();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const confirmed = { ...pendingPayment, status: 'PAID', bookingStatus: 'confirmed' };

    await refetchStatus(client, { ...pendingPayment, status: 'PAID' });
    await screen.findByRole('heading', { name: 'booking.payment.needsAttention' });
    expect(toast.success).not.toHaveBeenCalled();

    await refetchStatus(client, confirmed);

    await screen.findByRole('heading', { name: 'booking.multiCourt.success' });
    expect(screen.getByText('booking.payment.confirmed')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['bookings'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['court-status', schedule.branchId] });

    await refetchStatus(client, confirmed);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('notifies automatically when SePay confirms payment while the tab is unfocused', async () => {
    await openPayment();
    act(() => focusManager.setFocused(false));
    vi.mocked(paymentApi.getBookingPaymentStatus).mockResolvedValue({
      ...pendingPayment, status: 'PAID', bookingStatus: 'confirmed',
    });

    await screen.findByRole('heading', { name: 'booking.multiCourt.success' }, { timeout: 4500 });
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('hides the QR and never announces success for an expired hold', async () => {
    const client = await openPayment();

    await refetchStatus(client, { ...pendingPayment, bookingStatus: 'expired' });

    await screen.findByRole('heading', { name: 'booking.payment.holdExpired' });
    expect(screen.queryByRole('img')).toBeNull();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('booking.payment.bookingNotConfirmed', 'booking.payment.expired');

    await refetchStatus(client, { ...pendingPayment, status: 'EXPIRED', bookingStatus: 'expired' });
    expect(toast.error).toHaveBeenCalledTimes(1);

    await refetchStatus(client, { ...pendingPayment, status: 'PAYMENT_REVIEW', bookingStatus: 'expired' });
    await screen.findByText('booking.payment.review');
    expect(toast.error).toHaveBeenLastCalledWith('booking.payment.bookingNotConfirmed', 'booking.payment.review');
  });
});


describe('Booking contact details', () => {
  it.each(['CUSTOMER', 'ADMIN'] as const)(
    'lets a branch manager enter customer contact details in %s mode',
    async (mode) => {
      currentUser.role = 'BRANCH_MANAGER';
      const queryClient = new QueryClient();
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <CreateBookingDialog isOpen onClose={vi.fn()} selection={schedule} mode={mode} />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      const name = screen.getByLabelText('booking.fields.customerName *') as HTMLInputElement;
      const phone = screen.getByLabelText('booking.fields.phoneNumber *') as HTMLInputElement;

      expect(name.value).toBe('');
      expect(phone.value).toBe('');
      expect(name.readOnly).toBe(false);
      expect(phone.readOnly).toBe(false);
      fireEvent.change(name, { target: { value: 'Customer Name' } });
      fireEvent.change(phone, { target: { value: '0987654321' } });
      fireEvent.submit(name.closest('form')!);
      await waitFor(() => expect(bookingApi.createBooking).toHaveBeenCalledWith(
        expect.objectContaining({ customerName: 'Customer Name', phoneNumber: '0987654321' }),
        expect.any(String),
      ));
    },
  );

  it('fills the signed-in customer contact from the account', () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CreateBookingDialog isOpen onClose={vi.fn()} selection={schedule} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const name = screen.getByLabelText('booking.fields.customerName *') as HTMLInputElement;
    const phone = screen.getByLabelText('booking.fields.phoneNumber *') as HTMLInputElement;

    expect(name.value).toBe('Account Name');
    expect(phone.value).toBe('0912345678');
    expect(name.readOnly).toBe(true);
    expect(phone.readOnly).toBe(true);
  });
});
