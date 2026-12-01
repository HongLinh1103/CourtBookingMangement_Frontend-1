// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import MyProfilePage from './MyProfilePage';
import type { MyProfile } from '../types/profile.types';

const apiMocks = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  uploadAvatar: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: {
    id: 'u1',
    fullName: 'Nguyễn Văn A',
    email: 'vana@example.com',
    phoneNumber: '0909123456',
    avatarUrl: null,
    role: 'Customer',
  },
  setUser: vi.fn(),
  isAuthenticated: () => true,
}));

vi.mock('react-i18next', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const labels: Record<string, string> = {
    'account.user': 'Người dùng',
    'account.profilePage.title': 'Hồ sơ của tôi',
    'account.profilePage.description': 'Quản lý thông tin cá nhân',
    'account.profilePage.sectionTitle': 'Thông tin cá nhân',
    'account.profilePage.sectionDescription': 'Email và số điện thoại chỉ có thể xem.',
    'account.profilePage.displayName': 'Tên hiển thị',
    'account.profilePage.displayNamePlaceholder': 'Nhập tên hiển thị',
    'account.profilePage.email': 'Địa chỉ email',
    'account.profilePage.phone': 'Số điện thoại',
    'account.profilePage.notProvided': 'Chưa cung cấp',
    'account.profilePage.readOnly': 'Chỉ đọc',
    'account.profilePage.save': 'Lưu thay đổi',
    'account.profilePage.saving': 'Đang lưu thay đổi...',
    'account.profilePage.reset': 'Hủy thay đổi',
    'account.profilePage.loading': 'Đang tải hồ sơ...',
    'account.profilePage.loadError': 'Không thể tải hồ sơ.',
    'account.profilePage.saveError': 'Không thể lưu hồ sơ.',
    'account.profilePage.saveSuccess': 'Hồ sơ đã được cập nhật.',
    'account.profilePage.nameRequired': 'Vui lòng nhập tên hiển thị.',
    'account.profilePage.nameMin': 'Tên hiển thị phải có ít nhất 2 ký tự.',
    'account.profilePage.nameMax': 'Tên hiển thị không được vượt quá 150 ký tự.',
    'account.profilePage.avatarTitle': 'Ảnh đại diện',
    'account.profilePage.avatarFileHint': 'JPEG, PNG hoặc WebP, tối đa 5 MB.',
    'account.profilePage.avatarChoose': 'Chọn ảnh',
    'account.profilePage.avatarChange': 'Chọn ảnh khác',
    'account.profilePage.avatarUpload': 'Tải ảnh lên',
    'account.profilePage.avatarUploading': 'Đang tải ảnh lên...',
    'account.profilePage.avatarReadyStatus': 'Ảnh đã tải lên. Lưu thay đổi để áp dụng.',
    'account.profilePage.avatarRemovalPending': 'Ảnh sẽ được xóa khi bạn lưu.',
    'account.profilePage.avatarRemove': 'Xóa ảnh',
    'account.profilePage.avatarUndoRemove': 'Hoàn tác xóa',
    'account.profilePage.avatarDiscard': 'Hủy thay đổi ảnh',
    'account.profilePage.avatarRemoveTitle': 'Xóa ảnh đại diện?',
    'account.profilePage.avatarRemoveDescription': 'Thay đổi sẽ được áp dụng khi bạn lưu.',
    'account.profilePage.avatarRemoveConfirm': 'Xóa ảnh',
    'account.profilePage.cancel': 'Hủy',
    'account.profilePage.leaveTitle': 'Rời khỏi mà không lưu?',
    'account.profilePage.leaveDescription': 'Các thay đổi chưa lưu sẽ bị mất.',
    'account.profilePage.stay': 'Ở lại trang',
    'account.profilePage.leave': 'Rời khỏi trang',
    'playerMatch.discovery.retry': 'Thử lại',
  };
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, opts?: Record<string, unknown>) => {
        if (key === 'account.profilePage.avatarPreview') {
          return `Ảnh đại diện của ${String(opts?.name ?? '')}`;
        }
        if (key === 'account.profilePage.avatarPreviewStatus') {
          return `Xem trước: ${String(opts?.fileName ?? '')}`;
        }
        return labels[key] ?? key;
      },
      i18n: { language: 'vi', exists: () => false },
    }),
  };
});

vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: Object.assign(
    (selector?: (state: typeof authState) => unknown) =>
      selector ? selector(authState) : authState,
    { getState: () => authState },
  ),
}));

vi.mock('@/features/profile/api/profile.api', () => ({
  profileApi: {
    getMyProfile: apiMocks.getMyProfile,
    updateMyProfile: apiMocks.updateMyProfile,
    uploadAvatar: apiMocks.uploadAvatar,
  },
}));

const sampleProfile: MyProfile = {
  userId: 'u1',
  customerId: 'c1',
  displayName: 'Nguyễn Văn A',
  email: 'vana@example.com',
  phoneNumber: '0909123456',
  avatar: {
    fileId: 'f1',
    url: 'https://cdn.example.com/avatar.png',
    fileName: 'avatar.png',
  },
  updatedAt: '2026-12-01T10:00:00Z',
};

function renderProfilePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      { path: '/my-profile', element: <MyProfilePage /> },
      { path: '/other', element: <div>Other page</div> },
    ],
    { initialEntries: ['/my-profile'] },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = vi.fn(() => 'blob:preview-avatar');
  URL.revokeObjectURL = vi.fn();
  apiMocks.getMyProfile.mockResolvedValue(sampleProfile);
  apiMocks.updateMyProfile.mockImplementation(async (req: { displayName: string }) => ({
    ...sampleProfile,
    displayName: req.displayName,
  }));
  apiMocks.uploadAvatar.mockResolvedValue({
    fileId: 'f2',
    url: 'https://cdn.example.com/avatar-new.png',
    fileName: 'new.png',
  });
});

afterEach(() => {
  cleanup();
});

it('renders retry state on load failure and retries cleanly', async () => {
  apiMocks.getMyProfile.mockRejectedValueOnce(new Error('Network error'));
  renderProfilePage();

  await screen.findByText('Hồ sơ của tôi');
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

  await waitFor(() => {
    expect(apiMocks.getMyProfile).toHaveBeenCalledTimes(2);
  });
  await screen.findByDisplayValue('Nguyễn Văn A');
});

it('displays read-only email and phone badges and saves updated displayName', async () => {
  renderProfilePage();

  const nameInput = await screen.findByLabelText('Tên hiển thị');
  const emailInput = screen.getByLabelText('Địa chỉ email') as HTMLInputElement;
  const phoneInput = screen.getByLabelText('Số điện thoại') as HTMLInputElement;

  expect(emailInput.readOnly).toBe(true);
  expect(phoneInput.readOnly).toBe(true);
  expect(screen.getAllByText('Chỉ đọc')).toHaveLength(2);

  fireEvent.change(nameInput, { target: { value: 'Trần Thị B' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

  await waitFor(() => {
    expect(apiMocks.updateMyProfile).toHaveBeenCalledWith({ displayName: 'Trần Thị B' }, expect.anything());
  });
  expect(await screen.findByText('Hồ sơ đã được cập nhật.')).toBeTruthy();
});

it('supports uploading a new avatar, removing avatar via dialog, and blocking unsaved navigation', async () => {
  const { router } = renderProfilePage();
  await screen.findByLabelText('Tên hiển thị');

  // Upload new avatar
  const fileInput = document.getElementById('profile-avatar-file') as HTMLInputElement;
  const file = new File(['png-bytes'], 'photo.png', { type: 'image/png' });
  fireEvent.change(fileInput, { target: { files: [file] } });

  await screen.findByText('Xem trước: photo.png');
  fireEvent.click(screen.getByRole('button', { name: 'Tải ảnh lên' }));
  await screen.findByText('Ảnh đã tải lên. Lưu thay đổi để áp dụng.');

  fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => {
    expect(apiMocks.updateMyProfile).toHaveBeenCalledWith(
      { displayName: 'Nguyễn Văn A', avatarFileId: 'f2' },
      expect.anything(),
    );
  });

  // Remove existing avatar -> undo -> verify unsaved blocker on edit
  fireEvent.click(screen.getByRole('button', { name: 'Xóa ảnh' }));
  const removeDialog = await screen.findByRole('dialog');
  fireEvent.click(within(removeDialog).getByRole('button', { name: 'Xóa ảnh' }));
  expect(screen.getByText('Ảnh sẽ được xóa khi bạn lưu.')).toBeTruthy();

  await router.navigate('/other');
  const leaveDialog = await screen.findByRole('dialog');
  expect(within(leaveDialog).getByText('Rời khỏi mà không lưu?')).toBeTruthy();
  fireEvent.click(within(leaveDialog).getByRole('button', { name: 'Rời khỏi trang' }));
  await screen.findByText('Other page');
});
