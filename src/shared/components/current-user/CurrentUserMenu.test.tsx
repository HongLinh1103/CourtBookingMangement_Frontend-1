// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { paths } from '@/app/router/paths';
import { CurrentUserMenu } from './CurrentUserMenu';

const mock = vi.hoisted(() => ({
  user: {
    id: 'u1',
    fullName: 'Nguyen Minh',
    email: 'minh@example.com',
    avatarUrl: null as string | null,
    roles: ['BRANCH_OWNER'],
  } as Record<string, unknown> | null,
  isLoading: false,
  isError: false,
  isLoggingOut: false,
  refetch: vi.fn(),
  logout: vi.fn(),
  hasRole: vi.fn(() => false),
  hasPermission: vi.fn(() => true),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/features/auth/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({
    user: mock.user,
    isLoading: mock.isLoading,
    isError: mock.isError,
    refetch: mock.refetch,
  }),
}));
vi.mock('@/features/auth/hooks/useLogout', () => ({
  useLogout: () => ({ logout: mock.logout, isLoggingOut: mock.isLoggingOut }),
}));
vi.mock('@/features/auth/authorization', () => ({
  useAuthorization: () => ({
    hasRole: mock.hasRole,
    hasPermission: mock.hasPermission,
  }),
}));

beforeEach(() => {
  mock.user = {
    id: 'u1',
    fullName: 'Nguyen Minh',
    email: 'minh@example.com',
    avatarUrl: null,
    roles: ['BRANCH_OWNER'],
  };
  mock.isLoading = false;
  mock.isError = false;
  mock.isLoggingOut = false;
  mock.refetch.mockClear();
  mock.logout.mockClear();
  mock.hasRole.mockReturnValue(false);
  mock.hasPermission.mockReturnValue(true);
});

afterEach(cleanup);

it('renders the loading skeleton while fetching user profile', () => {
  mock.user = null;
  mock.isLoading = true;
  render(
    <MemoryRouter>
      <CurrentUserMenu variant="surface" />
    </MemoryRouter>,
  );
  expect(screen.getByRole('status', { name: 'account.loading' })).toBeTruthy();
});

it('renders user identity, active route indicator, and sign out inside the menu', async () => {
  render(
    <MemoryRouter initialEntries={[paths.myProfile]}>
      <CurrentUserMenu />
    </MemoryRouter>,
  );

  const trigger = screen.getByRole('button', { name: 'account.openMenuFor' });
  fireEvent.keyDown(trigger, { key: 'Enter' });

  expect(await screen.findByText('minh@example.com')).toBeTruthy();
  const profileLink = screen.getByRole('menuitem', { name: 'account.profile' });
  expect(profileLink.getAttribute('aria-current')).toBe('page');

  fireEvent.click(screen.getByRole('menuitem', { name: 'account.logout' }));
  expect(mock.logout).toHaveBeenCalledTimes(1);
});

it('shows retry action when profile fetch fails', async () => {
  mock.isError = true;
  render(
    <MemoryRouter>
      <CurrentUserMenu />
    </MemoryRouter>,
  );

  const trigger = screen.getByRole('button', { name: 'account.openMenuFor' });
  fireEvent.keyDown(trigger, { key: 'Enter' });

  const retryItem = await screen.findByRole('menuitem', { name: 'account.retryProfile' });
  fireEvent.click(retryItem);
  expect(mock.refetch).toHaveBeenCalledTimes(1);
});



it('uses the renamed role from the current user response', () => {
  const menu = () => <MemoryRouter><CurrentUserMenu /></MemoryRouter>;
  mock.user = { ...mock.user, roleNames: { BRANCH_OWNER: 'Club operator' } };
  const { rerender } = render(menu());
  expect(screen.getByText('Club operator')).toBeTruthy();

  mock.user = { ...mock.user, roleNames: { BRANCH_OWNER: 'Venue administrator' } };
  rerender(menu());
  expect(screen.getByText('Venue administrator')).toBeTruthy();
});
