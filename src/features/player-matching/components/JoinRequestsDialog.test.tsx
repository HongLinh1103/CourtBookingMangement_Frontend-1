// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { JoinRequestsDialog } from './JoinRequestsDialog';

const { approve, toast } = vi.hoisted(() => ({
  approve: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'vi' } }),
}));
vi.mock('@/lib/toast', () => ({ toast }));
vi.mock('../hooks/usePlayerMatching', () => ({
  useApproveJoinRequest: () => ({ mutateAsync: approve }),
  useRejectJoinRequest: () => ({ mutateAsync: vi.fn() }),
  usePlayerMatchJoinRequests: () => ({
    data: [
      { requestId: 'second', fullName: 'Second player', requestedAt: '2026-11-28T08:01:00Z' },
      { requestId: 'first', fullName: 'First player', requestedAt: '2026-11-28T08:00:00Z' },
    ],
  }),
}));

afterEach(cleanup);

it('approves the earliest selected request and stops when the room fills', async () => {
  approve.mockResolvedValueOnce({ isFull: true });
  render(<JoinRequestsDialog
    match={{ id: 'room', title: 'Room', branchName: 'Branch', courtName: 'Court',
      matchDate: '2026-11-28', startTime: '19:00:00', endTime: '21:00:00' }}
    open onOpenChange={vi.fn()}
  />);

  const accept = screen.getByRole('button', { name: 'playerMatch.joinRequests.approveSelected' });
  expect((accept as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'playerMatch.joinRequests.selectAll' }));
  fireEvent.click(accept);

  await waitFor(() => expect(approve).toHaveBeenCalledTimes(1));
  expect(approve.mock.calls.map(([request]) => request.requestId)).toEqual(['first']);
  expect(await screen.findByText('playerMatch.joinRequests.roomFilled')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'playerMatch.joinRequests.approveSelected' })).toBeNull();
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(toast.success).toHaveBeenCalledTimes(1);
});
