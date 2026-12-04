import dayjs from '@/lib/dayjs';
import type { BookingPaymentMethod, BranchBookingStatus } from './api/branch-bookings.api';

export const paymentStatusLabels = {
  PAID: 'Đã thanh toán',
  UNPAID: 'Chưa thanh toán',
};

export const statusLabels: Record<BranchBookingStatus, string> = {
  PENDING: 'Chờ xử lý', PENDING_PAYMENT: 'Chờ thanh toán', CONFIRMED: 'Đã xác nhận',
  CHECKED_IN: 'Đã nhận sân', COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn', PAYMENT_REVIEW: 'Chờ đối soát', REFUNDED: 'Đã hoàn tiền',
};

export const paymentLabels: Record<BookingPaymentMethod, string> = {
  CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản', MOMO: 'MoMo', SEPAY: 'SePay',
};

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export const formatBookingMoney = (amount: number | null) => amount === null ? '—' : vnd.format(amount);
export const formatPlayDate = (date: string) => dayjs(date).format('DD/MM/YYYY');
