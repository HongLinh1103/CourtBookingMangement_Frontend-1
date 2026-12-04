import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/router/paths';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { http } from '@/lib/axios';

interface MatchNotice {
  id: string;
  matchId: string | null;
  notificationType: string;
  title: string;
  message: string;
  isRead: boolean;
}

const copy: Record<string, [string, string]> = {
  JOIN_REQUEST: ['Yêu cầu tham gia', 'Có người chơi yêu cầu tham gia phòng của bạn.'],
  JOIN_APPROVED: ['Đã duyệt tham gia', 'Chủ phòng đã duyệt yêu cầu tham gia của bạn.'],
  JOIN_REJECTED: ['Đã từ chối tham gia', 'Chủ phòng đã từ chối yêu cầu tham gia của bạn.'],
};

export function MatchNotificationBell({ userId }: { userId: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const queryKey = ['match-notifications', userId];
  const inbox = useQuery({
    queryKey,
    queryFn: async () => (await http.get<{ data: { items: MatchNotice[]; unreadCount: number } }>(
      '/api/notifications', { params: { page: 1, pageSize: 10 } },
    )).data.data,
    refetchInterval: 10000,
  });
  const read = useMutation({
    mutationFn: (id: string) => http.put('/api/notifications/' + id + '/read'),
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  const count = inbox.data?.unreadCount ?? 0;
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <button type="button" aria-label={`Thông báo ghép trận (${count})`}
        className="relative grid size-11 place-items-center rounded-full border bg-white text-slate-700">
        <Bell className="size-5" aria-hidden />
        {count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-emerald-700 px-1.5 text-xs text-white">{count > 99 ? '99+' : count}</span>}
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="max-h-[70dvh] w-[min(24rem,calc(100vw-1rem))] overflow-y-auto">
      <DropdownMenuLabel>Thông báo ghép trận</DropdownMenuLabel>
      {inbox.isPending && <p className="p-3 text-sm" role="status">Đang tải…</p>}
      {inbox.isError && <DropdownMenuItem onSelect={(event) => { event.preventDefault(); void inbox.refetch(); }}>Thử lại</DropdownMenuItem>}
      {inbox.data?.items.length === 0 && <p className="p-3 text-sm">Chưa có thông báo.</p>}
      {inbox.data?.items.map((item) => <DropdownMenuItem key={item.id} className={item.isRead ? '' : 'bg-emerald-50'}
        onSelect={() => {
          if (!item.isRead) read.mutate(item.id);
          if (!item.matchId) return;
          const params = new URLSearchParams(item.notificationType === 'JOIN_REQUEST'
            ? { review: item.matchId } : { tab: 'participating', match: item.matchId });
          navigate(paths.myPlayerMatches + '?' + params);
        }}>
        <span className="min-w-0 break-words"><strong>{copy[item.notificationType]?.[0] ?? item.title}</strong><span className="block">{copy[item.notificationType]?.[1] ?? item.message}</span></span>
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
