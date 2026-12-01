// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { paths } from '@/app/router/paths';
import { getDefaultRouteForUser } from '@/app/router/role-destination';
import { WorkspaceAccessGuard } from '@/app/router/guards';
import { canManageBranchBookings, canOpenManagementDashboard } from '@/features/booking/booking-management-access';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import viMessages from '@/i18n/locales/vi.json';
import { PERMISSIONS } from '@/shared/constants/permissions';
import type { User } from '@/types/auth';
import { Sidebar } from './Sidebar';

let user: User | null;
const authState = {
  get user() { return user; },
  hasHydrated: true,
  isAuthenticated: () => Boolean(user),
};

vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}));
vi.mock('@/features/auth/hooks/useLogout', () => ({
  useLogout: () => ({ logout: vi.fn(), isLoggingOut: false }),
}));
vi.mock('@/features/auth/hooks/useCurrentUser', () => ({ useCurrentUser: vi.fn() }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      'bookingManagement.title': viMessages.bookingManagement.title,
      'bookingManagement.description': viMessages.bookingManagement.description,
    })[key] ?? key,
  }),
}));

const title = viMessages.bookingManagement.title;
const bookingPermissions = [PERMISSIONS.BOOKING_VIEW, PERMISSIONS.BRANCH_VIEW];

function setUser(roles: string[], permissions: string[]) {
  user = { roles, permissions } as User;
}

afterEach(cleanup);

it.each(['BRANCH_OWNER', 'BRANCH_MANAGER', 'STAFF'])(
  'shows the Dashboard card and permits direct booking access for %s',
  (role) => {
    setUser([role], bookingPermissions);
    expect(getDefaultRouteForUser(user)).toBe(paths.dashboard);
    render(
      <MemoryRouter>
        <WorkspaceAccessGuard canAccess={canOpenManagementDashboard}><DashboardPage /></WorkspaceAccessGuard>
        <WorkspaceAccessGuard canAccess={canManageBranchBookings}><p>Booking route</p></WorkspaceAccessGuard>
      </MemoryRouter>,
    );
    const card = screen.getByRole('link', { name: new RegExp(title) });
    expect(card.getAttribute('href')).toBe(paths.bookings);
    expect(within(card).getByText(viMessages.bookingManagement.description)).toBeTruthy();
    expect(screen.getByText('Booking route')).toBeTruthy();
  },
);

it.each([
  { roles: ['ADMIN'], permissions: bookingPermissions },
  { roles: ['CUSTOMER'], permissions: bookingPermissions },
  { roles: ['STAFF'], permissions: [PERMISSIONS.BOOKING_VIEW] },
  { roles: ['BRANCH_OWNER'], permissions: [PERMISSIONS.BRANCH_VIEW] },
])('hides both entries and denies direct access for $roles / $permissions', ({ roles, permissions }) => {
  setUser(roles, [...permissions, PERMISSIONS.DASHBOARD_VIEW]);
  render(
    <MemoryRouter>
      <DashboardPage />
      <Sidebar isOpen onClose={vi.fn()} />
      <WorkspaceAccessGuard canAccess={canManageBranchBookings}><p>Booking route</p></WorkspaceAccessGuard>
    </MemoryRouter>,
  );
  expect(screen.queryByRole('link', { name: new RegExp(title) })).toBeNull();
  expect(screen.queryByRole('button', { name: title })).toBeNull();
  expect(screen.queryByText('Booking route')).toBeNull();
  expect(screen.getByText('403')).toBeTruthy();
});

it('navigates from the Sidebar drawer, marks the active route, and requests closing', () => {
  setUser(['ADMIN', 'STAFF'], bookingPermissions);
  const close = vi.fn();
  function Location() {
    return <output>{useLocation().pathname}</output>;
  }
  render(
    <MemoryRouter initialEntries={[paths.dashboard]}>
      <Sidebar isOpen onClose={close} />
      <Location />
    </MemoryRouter>,
  );
  const item = within(screen.getByRole('dialog')).getByRole('button', { name: title });
  expect(item.getAttribute('aria-current')).toBeNull();
  fireEvent.click(item);
  expect(close).toHaveBeenCalledOnce();
  expect(item.getAttribute('aria-current')).toBe('page');
  expect(screen.getByText(paths.bookings)).toBeTruthy();
});
