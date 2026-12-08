// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { http } from '@/lib/axios';
import { MatchNotificationBell } from './MatchNotificationBell';

vi.mock('@/lib/axios', () => ({ http: { get: vi.fn(), put: vi.fn() } }));
afterEach(cleanup);

it('shows Vietnamese unread notices, marks opened items as read and shows the empty state', async () => {
  const newNotice = {
    id: 'new',
    matchId: 'room',
    notificationType: 'MATCH_FULL',
    title: 'Match is full',
    message: 'This match is now full and no new players can join.',
    isRead: false,
  };
  const oldNotice = { ...newNotice, id: 'old', notificationType: 'JOIN_REQUEST', isRead: true };
  let read = false;
  vi.mocked(http.get).mockImplementation(async () => ({
    data: { data: { items: read ? [oldNotice] : [newNotice, oldNotice], unreadCount: read ? 0 : 1 } },
  }));
  vi.mocked(http.put).mockImplementation(async () => {
    read = true;
    return {};
  });

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <MatchNotificationBell userId="customer" />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  const bell = await screen.findByRole('button', { name: 'Thông báo ghép trận (1)' });
  fireEvent.keyDown(bell, { key: 'Enter' });
  const notice = await screen.findByRole('menuitem', { name: /Phòng ghép đã đủ người/ });
  expect(screen.queryByText('Yêu cầu tham gia')).toBeNull();
  expect(screen.queryByText('Match is full')).toBeNull();
  expect(http.get).toHaveBeenCalledWith('/api/notifications', expect.objectContaining({
    params: { page: 1, pageSize: 10, isRead: false },
  }));

  fireEvent.click(notice);
  await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/notifications/new/read'));
  const emptyBell = await screen.findByRole('button', { name: 'Thông báo ghép trận (0)' });
  fireEvent.keyDown(emptyBell, { key: 'Enter' });
  expect(await screen.findByText('Hiện tại chưa có thông báo mới')).toBeTruthy();
  expect(screen.queryByRole('menuitem', { name: /Phòng ghép đã đủ người/ })).toBeNull();
});
