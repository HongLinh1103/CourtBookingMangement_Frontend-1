import { createContext, useContext } from 'react';

export interface RealtimeState {
  connected: boolean;
  lastNotificationId?: string;
}

export const NotificationRealtimeContext = createContext<RealtimeState>({ connected: false });
export const useNotificationRealtime = () => useContext(NotificationRealtimeContext);
