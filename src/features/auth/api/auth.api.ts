import axios from 'axios';
import { env } from '@/lib/env';
import { request } from '@/lib/axios';
import { tokenStorage } from '@/lib/token-storage';
import type { AuthSession, LoginEmailPayload, LoginPhonePayload, User } from '@/types/auth';
import type {
  RegisterRequest,
  RegisterSuccessResponse,
} from '@/features/auth/types/register.types';

export const authApi = {
  loginWithPhone: ({ dialCode, phone, password }: LoginPhonePayload) =>
    request<AuthSession>({
      url: '/auth/login/phonenumber', method: 'POST', data: { phoneNumber: dialCode + (dialCode === '+84' ? phone.replace(/^0/, '') : phone), password },
    }),

  requestPasswordRecovery: (email: string) => request<void>({
    url: '/auth/forgot-password', method: 'POST', data: { email },
  }),

  resetPassword: (data: { recoveryToken: string; currentPassword: string; newPassword: string; confirmPassword: string }) =>
    request<void>({ url: '/auth/reset-password', method: 'POST', data }),

  changePassword: (data: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    request<void>({ url: '/auth/change-password', method: 'POST', data }),

  loginWithEmail: (payload: LoginEmailPayload) =>
    request<AuthSession | { recoveryToken: string }>({ url: '/auth/login/email', method: 'POST', data: payload }),

  loginWithGoogle: (idToken: string) =>
    request<AuthSession>({ url: '/auth/login/google', method: 'POST', data: { idToken } }),

  register: async (payload: RegisterRequest): Promise<RegisterSuccessResponse> => {
    const { data } = await axios.post<RegisterSuccessResponse>(
      `${env.apiBaseUrl}/auth/register`,
      payload,
    );
    return data;
  },

  me: (signal?: AbortSignal) => request<User>({ url: '/auth/me', method: 'GET', signal }),

  logout: () => request<void>({
    url: '/auth/logout', method: 'POST', data: { refreshToken: tokenStorage.read()?.refreshToken },
  }),
};

export type RegisterApiResponse = RegisterSuccessResponse;
