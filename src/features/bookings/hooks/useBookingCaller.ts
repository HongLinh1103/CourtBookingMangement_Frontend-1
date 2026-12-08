import { useAuthStore } from '@/features/auth/store/auth.store';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { getCurrentUserRole } from '@/shared/utils/current-user';

export type BookingCallerMode = 'loading' | 'authenticated' | 'manual' | 'guest';

export interface BookingCaller {
  mode: BookingCallerMode;
  /** Contact details from a signed-in customer account. */
  customerName: string;
  phoneNumber: string;
  /** Requires the customer to complete the account contact details. */
  profileIncomplete: boolean;
}

/** Resolves the contact source after auth hydration. */
export const useBookingCaller = (): BookingCaller => {
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated());
  const { user, isLoading } = useCurrentUser();

  if (!hasHydrated) {
    return { mode: 'loading', customerName: '', phoneNumber: '', profileIncomplete: false };
  }
  if (!isAuthenticated) {
    return { mode: 'guest', customerName: '', phoneNumber: '', profileIncomplete: false };
  }

  if (!user && isLoading) {
    return { mode: 'loading', customerName: '', phoneNumber: '', profileIncomplete: false };
  }
  if (getCurrentUserRole(user ?? null) !== 'customer') {
    return { mode: 'manual', customerName: '', phoneNumber: '', profileIncomplete: false };
  }

  const customerName = user?.fullName?.trim() ?? '';
  const phoneNumber = user?.phoneNumber?.trim() ?? '';
  return {
    mode: 'authenticated',
    customerName,
    phoneNumber,
    profileIncomplete: !customerName || !phoneNumber,
  };
};
