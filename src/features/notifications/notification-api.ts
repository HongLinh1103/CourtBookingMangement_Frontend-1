import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { http } from '@/lib/axios';
import { toast } from '@/lib/toast';
import type { ApiSuccessResponse } from '@/types/api';
import type { BookingDetailDto } from '@/features/bookings/types/booking.types';

export interface BookingNotification {
  id: string;
  notificationType: 'BOOKING_CONFIRMED';
  title: string;
  message: string;
  branchId: string;
  branchName: string;
  bookingId: string;
  bookingCode: string;
  courtName: string;
  bookingDate: string | null;
  startTime: string | null;
  endTime: string | null;
  customerDisplayName: string;
  totalAmount: number;
  paymentMethod: string | null;
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
}
export interface BookingNotificationPage {
  items: BookingNotification[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  unreadCount: number;
  totalInbox: number;
}
export interface NotificationFilters {
  branchId?: string;
  isRead?: boolean;
  notificationType?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  sortDirection?: string;
  page?: number;
  pageSize?: number;
}
type ReadAction = { id: string } | { ids: string[] } | { branchId?: string };

const route = '/api/me/notifications';
export const inboxKey = (userId: string) => ['booking-notifications', userId] as const;

async function get<T>(suffix: string, signal: AbortSignal, params?: object): Promise<T> {
  return (await http.get<ApiSuccessResponse<T>>(route + suffix, { signal, params })).data.data;
}
export const useNotificationPage = (userId: string, filters: NotificationFilters) =>
  useQuery({
    queryKey: [...inboxKey(userId), 'list', filters],
    queryFn: ({ signal }) => get<BookingNotificationPage>('', signal, filters),
    refetchInterval: 30000,
  });
export const useNotificationRecent = (userId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...inboxKey(userId), 'recent'],
    queryFn: ({ signal }) => get<BookingNotificationPage>('/recent', signal),
    enabled,
    refetchInterval: 30000,
  });
export const useNotificationCount = (userId: string) =>
  useQuery({
    queryKey: [...inboxKey(userId), 'unread'],
    queryFn: ({ signal }) => get<{ unreadCount: number }>('/unread-count', signal),
    refetchInterval: 30000,
  });
export const useNotificationBooking = (userId: string, id: string) =>
  useQuery({
    queryKey: [...inboxKey(userId), 'booking', id],
    queryFn: ({ signal }) => get<BookingDetailDto>('/' + id + '/booking', signal),
    retry: false,
  });

export const useNotificationRead = (userId: string) => {
  const client = useQueryClient();
  const { t } = useTranslation();
  const queryKey = inboxKey(userId);
  const unreadKey = [...queryKey, 'unread'];
  return useMutation({
    mutationFn: async (action: ReadAction) => {
      if ('id' in action) await http.post(route + '/' + action.id + '/read');
      else if ('ids' in action) await http.post(route + '/mark-read', { notificationIds: action.ids });
      else await http.post(route + '/read-all', action);
    },
    onMutate: async (action) => {
      if (!('id' in action)) return;
      await client.cancelQueries({ queryKey });
      const pages = client.getQueriesData<BookingNotificationPage>({
        queryKey,
        predicate: (query) => query.queryKey[2] === 'list' || query.queryKey[2] === 'recent',
      });
      const unread = client.getQueryData<{ unreadCount: number }>(unreadKey);
      const readAt = new Date().toISOString();
      const changedPages = pages.filter(([, page]) => page?.items.some((item) => item.id === action.id && !item.isRead));
      for (const [key, page] of changedPages) {
        if (!page) continue;
        client.setQueryData<BookingNotificationPage>(key, {
          ...page,
          unreadCount: Math.max(0, page.unreadCount - 1),
          items: page.items.map((item) => item.id === action.id ? { ...item, isRead: true, readAt } : item),
        });
      }
      if (changedPages.length && unread && unread.unreadCount > 0) {
        client.setQueryData(unreadKey, { unreadCount: unread.unreadCount - 1 });
      }
      return { changedPages, readAt, unread };
    },
    onError: (_error, action, previous) => {
      if ('id' in action && previous?.changedPages.length) {
        for (const [key] of previous.changedPages) {
          client.setQueryData<BookingNotificationPage>(key, (page) => {
            if (!page?.items.some((item) => item.id === action.id && item.readAt === previous.readAt)) return page;
            return {
              ...page,
              unreadCount: page.unreadCount + 1,
              items: page.items.map((item) => item.id === action.id ? { ...item, isRead: false, readAt: null } : item),
            };
          });
        }
        if (previous.unread && client.getQueryData<{ unreadCount: number }>(unreadKey)?.unreadCount === previous.unread.unreadCount - 1) {
          client.setQueryData(unreadKey, previous.unread);
        }
      }
      toast.error(t('bookingNotifications.readError'));
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
};
