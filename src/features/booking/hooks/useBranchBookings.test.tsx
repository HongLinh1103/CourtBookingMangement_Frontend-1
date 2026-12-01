// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { getBranchBooking } from '../api/branch-bookings.api';
import { useBranchBookings } from './useBranchBookings';

const api = vi.hoisted(() => ({
  getMyBranches: vi.fn(),
  request: vi.fn(),
}));

vi.mock('@/services/branch', () => ({ getMyBranches: api.getMyBranches }));
vi.mock('@/lib/axios', () => ({ request: api.request }));

const branches = [
  { id: 'branch-a', ownerId: 'owner', name: 'Branch A' },
  { id: 'branch-b', ownerId: 'owner', name: 'Branch B' },
];

function renderBookings(search: string) {
  const client = new QueryClient();
  return renderHook(useBranchBookings, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[`/bookings?${search}`]}>{children}</MemoryRouter>
      </QueryClientProvider>
    ),
  });
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('loads the default branch once and resets pagination when switching branch or filters', async () => {
  api.getMyBranches.mockResolvedValue(branches);
  const firstPage = { totalRecords: 21 };
  api.request.mockResolvedValueOnce(firstPage).mockResolvedValueOnce({ totalRecords: 21 })
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockResolvedValue({ totalRecords: 3 });
  const { result } = renderBookings('date=2026-12-01');

  await waitFor(() => expect(result.current.bookings.data).toBe(firstPage));
  expect(result.current.branchId).toBe('branch-a');
  act(() => result.current.setPage(2));
  await waitFor(() => expect(result.current.bookings.isSuccess).toBe(true));

  act(() => result.current.selectBranch('branch-b'));
  expect(result.current.branchId).toBe('branch-b');
  expect(result.current.page).toBe(1);
  expect(result.current.bookings.data).toBeUndefined();
  expect(api.request).toHaveBeenLastCalledWith(expect.objectContaining({
    url: '/api/branches/branch-b/bookings',
    params: expect.objectContaining({ page: 1, date: '2026-12-01' }),
  }));
  const pendingSignal = api.request.mock.lastCall?.[0].signal as AbortSignal;

  act(() => result.current.updateFilters({ period: 'week', status: 'CONFIRMED' }));
  await waitFor(() => expect(result.current.bookings.data?.totalRecords).toBe(3));
  expect(pendingSignal.aborted).toBe(true);
  expect(api.request).toHaveBeenLastCalledWith(expect.objectContaining({
    url: '/api/branches/branch-b/bookings',
    params: expect.objectContaining({ page: 1, period: 'week', status: 'CONFIRMED' }),
  }));
  expect(api.getMyBranches).toHaveBeenCalledTimes(1);
});

it('blocks a deep link for a branch outside the lookup until an allowed branch is selected', async () => {
  api.getMyBranches.mockResolvedValue(branches);
  api.request.mockResolvedValue({ totalRecords: 0 });
  const { result } = renderBookings('branchId=forbidden&page=9');

  await waitFor(() => expect(result.current.forbiddenBranch).toBe(true));
  expect(api.request).not.toHaveBeenCalled();
  act(() => result.current.selectBranch('branch-b'));
  await waitFor(() => expect(result.current.bookings.isSuccess).toBe(true));
  expect(result.current.page).toBe(1);
});

it.each([401, 403])('does not retry a branch lookup rejected with %s', async (status) => {
  api.getMyBranches.mockRejectedValue({ status });
  const { result } = renderBookings('');

  await waitFor(() => expect(result.current.branches.error?.status).toBe(status));
  expect(api.getMyBranches).toHaveBeenCalledTimes(1);
  expect(api.request).not.toHaveBeenCalled();
});

it('uses the branch-scoped detail route and forwards cancellation', async () => {
  const signal = new AbortController().signal;
  await getBranchBooking('branch-a', 'booking-id', signal);
  expect(api.request).toHaveBeenCalledWith({
    method: 'GET',
    url: '/api/branches/branch-a/bookings/booking-id',
    signal,
  });
});
