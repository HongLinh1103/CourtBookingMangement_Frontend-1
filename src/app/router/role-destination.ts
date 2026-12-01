import { paths } from '@/app/router/paths';
import { canOpenManagementDashboard } from '@/features/booking/booking-management-access';
import type { User } from '@/types/auth';

export const getDefaultRouteForUser = (user: User | null) =>
  canOpenManagementDashboard(user) ? paths.dashboard : paths.root;

export const getPostLoginRouteForUser = (user: User | null, requestedPath?: string) => {
  return requestedPath ?? getDefaultRouteForUser(user);
};
