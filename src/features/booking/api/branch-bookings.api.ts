import { request } from '@/lib/axios';

export type BookingPeriod = 'day' | 'week' | 'month';
export type BookingSort = 'playDateDesc' | 'playDateAsc';
export type BookingPaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'MOMO' | 'SEPAY';
export type BranchBookingPaymentStatus = 'PAID' | 'UNPAID';
export type BranchBookingStatus =
  | 'PENDING'
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'PAYMENT_REVIEW'
  | 'REFUNDED';

export interface BranchBookingListParams {
  branchId: string;
  period: BookingPeriod;
  date: string;
  page: number;
  pageSize: number;
  status?: BranchBookingPaymentStatus;
  paymentMethod?: BookingPaymentMethod;
  search?: string;
  sort: BookingSort;
}

export interface BranchBookingSlot {
  bookingDetailId: string;
  courtId: string;
  courtName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: string;
}

export interface BranchBookingListItem {
  bookingId: string;
  bookingCode: string;
  createdAt: string;
  branchId: string;
  branchName: string;
  customerName: string | null;
  slots: BranchBookingSlot[];
  totalAmount: number;
  revenueAmount: number | null;
  currency: 'VND';
  paymentMethod: string | null;
  bookingStatus: BranchBookingStatus;
  paymentStatus: BranchBookingPaymentStatus;
}

export interface BranchBookingPage {
  items: BranchBookingListItem[];
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  summary: {
    totalBookings: number;
    totalAmount: number;
    revenueAmount: number | null;
  };
}

const branchBookingsUrl = (branchId: string) =>
  `/api/branches/${encodeURIComponent(branchId)}/bookings`;

export const getBranchBookings = (
  { branchId, ...params }: BranchBookingListParams,
  signal: AbortSignal,
) =>
  request<BranchBookingPage>({
    method: 'GET',
    url: branchBookingsUrl(branchId),
    params,
    signal,
  });

export const getBranchBooking = (branchId: string, bookingId: string, signal: AbortSignal) =>
  request<BranchBookingListItem>({
    method: 'GET',
    url: `${branchBookingsUrl(branchId)}/${encodeURIComponent(bookingId)}`,
    signal,
  });
