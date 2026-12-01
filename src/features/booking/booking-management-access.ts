import { authorize } from '@/features/auth/authorization-core';
import { PERMISSIONS } from '@/shared/constants/permissions';
import type { User } from '@/types/auth';

const bookingManagementRoles = ['BRANCH_OWNER', 'BRANCH_MANAGER', 'STAFF'] as const;
const bookingManagementPermissions = [PERMISSIONS.BOOKING_VIEW, PERMISSIONS.BRANCH_VIEW] as const;

export const canManageBranchBookings = (user: User | null) => {
  const access = authorize(user);
  return access.hasAnyRole(bookingManagementRoles) &&
    access.hasAllPermissions(bookingManagementPermissions);
};

export const canOpenManagementDashboard = (user: User | null) =>
  authorize(user).hasPermission(PERMISSIONS.DASHBOARD_VIEW) || canManageBranchBookings(user);
