import { useEffect } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { useMyBranches } from '@/hooks/branches/useMyBranches';
import { queryKeys } from '@/lib/query-client';
import { getCurrentBookingDate, normalizeBookingDate } from '@/shared/utils/booking-date';
import type { ApiErrorShape } from '@/types/api';
import {
  getBranchBookings,
  type BookingPaymentMethod,
  type BranchBookingListParams,
  type BranchBookingPage,
  type BranchBookingStatus,
} from '../api/branch-bookings.api';

export const branchBookingStatuses = [
  'PENDING', 'PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED',
  'EXPIRED', 'PAYMENT_REVIEW', 'REFUNDED',
] as const satisfies readonly BranchBookingStatus[];

export const branchBookingPaymentMethods = [
  'CASH', 'BANK_TRANSFER', 'MOMO', 'SEPAY',
] as const satisfies readonly BookingPaymentMethod[];

export type BranchBookingFilters = Omit<BranchBookingListParams, 'branchId' | 'page'>;

const readPositiveInt = (value: string | null, fallback: number, max: number) => {
  const number = value && /^\d+$/.test(value) ? Number(value) : 0;
  return number >= 1 && number <= max ? number : fallback;
};

export const useBranchBookings = () => {
  const [params, setParams] = useSearchParams();
  const branches = useMyBranches();
  const requestedBranchId = params.get('branchId')?.toLowerCase();
  const selectedBranch = branches.isSuccess
    ? requestedBranchId === undefined
      ? branches.data[0]
      : branches.data.find((branch) => branch.id.toLowerCase() === requestedBranchId)
    : undefined;
  const branchId = selectedBranch?.id;
  const forbiddenBranch = branches.isSuccess && requestedBranchId !== undefined && !selectedBranch;

  useEffect(() => {
    if (requestedBranchId !== undefined || !branchId) return;
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('branchId', branchId);
      next.delete('page');
      return next;
    }, { replace: true });
  }, [branchId, requestedBranchId, setParams]);

  const period = params.get('period');
  const filters: BranchBookingFilters = {
    period: period === 'week' || period === 'month' ? period : 'day',
    date: normalizeBookingDate(params.get('date')) ?? getCurrentBookingDate(),
    status: branchBookingStatuses.find((status) => status === params.get('status')),
    paymentMethod: branchBookingPaymentMethods.find((method) => method === params.get('paymentMethod')),
    search: params.get('search')?.trim().slice(0, 200) || undefined,
    sort: params.get('sort') === 'playDateAsc' ? 'playDateAsc' : 'playDateDesc',
    pageSize: readPositiveInt(params.get('pageSize'), 20, 100),
  };
  const page = requestedBranchId === undefined ? 1 : readPositiveInt(params.get('page'), 1, 2147483647);
  const listParams = branchId ? { branchId, ...filters, page } : undefined;
  const bookings = useQuery<BranchBookingPage, ApiErrorShape>({
    queryKey: [...queryKeys.branchBookings.all, 'list', listParams],
    queryFn: listParams ? ({ signal }) => getBranchBookings(listParams, signal) : skipToken,
    retry: (failures, error) => failures < 1 && (error.status === 0 || error.status >= 500),
  });

  const selectBranch = (nextBranchId: string) => {
    if (!branches.isSuccess || nextBranchId === branchId ||
        !branches.data.some((branch) => branch.id === nextBranchId)) return;
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('branchId', nextBranchId);
      next.delete('page');
      return next;
    });
  };

  const updateFilters = (changes: Partial<BranchBookingFilters>) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value === undefined || value === '') next.delete(key);
        else next.set(key, String(value));
      }
      next.delete('page');
      return next;
    });
  };

  const setPage = (nextPage: number) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('page', String(nextPage));
      return next;
    });
  };

  return { branches, branchId, forbiddenBranch, bookings, filters, page, selectBranch, updateFilters, setPage };
};
