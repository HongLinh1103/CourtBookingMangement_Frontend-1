import { HubConnectionBuilder } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuthorization } from '@/features/auth/authorization';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { env } from '@/lib/env';
import { tokenStorage } from '@/lib/token-storage';
import { PERMISSIONS } from '@/shared/constants/permissions';
import { inboxKey } from './notification-api';

import { NotificationRealtimeContext, type RealtimeState } from './notification-realtime';

export function NotificationRealtimeProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { hasPermission } = useAuthorization();
  const userId = useAuthStore((state) => state.hasHydrated && state.isAuthenticated() ? state.user?.id : undefined);
  const enabled = Boolean(userId) && hasPermission(PERMISSIONS.NOTIFICATION_VIEW);
  const [state, setState] = useState<RealtimeState>({ connected: false });

  useEffect(() => {
    if (!enabled || !userId) return;
    let active = true;
    let retry: number | undefined;
    const seen = new Set<string>();
    const connection = new HubConnectionBuilder()
      .withUrl(env.apiBaseUrl.replace(/\/api\/?$/, '') + '/hubs/notifications', {
        accessTokenFactory: () => tokenStorage.read()?.accessToken ?? useAuthStore.getState().accessToken ?? '',
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .build();

    const reconcile = () => {
      if (active) void client.invalidateQueries({ queryKey: inboxKey(userId) });
    };
    const connected = () => {
      if (!active) return;
      setState((current) => ({ ...current, connected: true }));
      reconcile();
    };
    const created = ({ notificationId }: { notificationId: string }) => {
      if (!active || seen.has(notificationId)) return;
      if (seen.size >= 100) seen.clear();
      seen.add(notificationId);
      setState({ connected: true, lastNotificationId: notificationId });
      reconcile();
    };
    const retryConnection = () => {
      if (!active) return;
      setState({ connected: false });
      retry = window.setTimeout(() => { void start(); }, 5000);
    };
    async function start() {
      try {
        await connection.start();
        connected();
      } catch {
        retryConnection();
      }
    }
    connection.on('NotificationCreated', created);
    connection.on('NotificationsRead', reconcile);
    connection.onreconnecting(() => { if (active) setState({ connected: false }); });
    connection.onreconnected(connected);
    connection.onclose(retryConnection);
    void start();
    return () => {
      active = false;
      window.clearTimeout(retry);
      connection.off('NotificationCreated', created);
      connection.off('NotificationsRead', reconcile);
      void connection.stop();
    };
  }, [client, enabled, userId]);

  return <NotificationRealtimeContext.Provider value={enabled ? state : { connected: false }}>
    {children}
  </NotificationRealtimeContext.Provider>;
}
