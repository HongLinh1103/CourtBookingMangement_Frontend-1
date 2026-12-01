// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import StaffManagementPage from './StaffManagementPage';
import type { StaffListItem, StaffOwnedBranch } from '../types/staff.types';

const apiMocks = vi.hoisted(() => ({
  getStaffList: vi.fn(),
  getStaffBranches: vi.fn(),
  getStaffDetail: vi.fn(),
  createStaff: vi.fn(),
  updateStaff: vi.fn(),
  deactivateStaff: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: { id: 'owner-1', role: 'BranchOwner' },
  isAuthenticated: () => true,
}));

vi.mock('react-i18next', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  const labels: Record<string, string> = {
    'staffManagement.title': 'Quản lý nhân viên',
    'staffManagement.description': 'Quản lý tài khoản và phân công nhân viên.',
    'staffManagement.refresh': 'Làm mới',
    'staffManagement.add': 'Thêm nhân viên',
    'staffManagement.search': 'Tìm kiếm',
    'staffManagement.searchPlaceholder': 'Tên, email, số điện thoại hoặc mã nhân viên',
    'staffManagement.branch': 'Chi nhánh',
    'staffManagement.allBranches': 'Tất cả chi nhánh sở hữu',
    'staffManagement.status': 'Trạng thái tài khoản',
    'staffManagement.all': 'Tất cả',
    'staffManagement.sortBy': 'Sắp xếp theo',
    'staffManagement.sortDirection': 'Thứ tự',
    'staffManagement.ascending': 'Tăng dần',
    'staffManagement.descending': 'Giảm dần',
    'staffManagement.items': 'nhân viên',
    'staffManagement.empty': 'Chưa có nhân viên',
    'staffManagement.emptyDescription': 'Chưa có nhân viên nào.',
    'staffManagement.noResults': 'Không tìm thấy nhân viên phù hợp',
    'staffManagement.noResultsDescription': 'Thử thay đổi bộ lọc.',
    'staffManagement.statusValues.ACTIVE': 'Đang hoạt động',
    'staffManagement.statusValues.INACTIVE': 'Ngừng hoạt động',
    'staffManagement.sortFields.createdAt': 'Ngày tạo',
    'staffManagement.sortFields.displayName': 'Tên nhân viên',
    'staffManagement.sortFields.email': 'Email',
    'staffManagement.sortFields.staffCode': 'Mã nhân viên',
    'staffManagement.sortFields.status': 'Trạng thái',
    'staffManagement.sortFields.lastLoginAt': 'Đăng nhập gần nhất',
    'staffManagement.columns.actions': 'Thao tác',
    'staffManagement.columns.staffCode': 'Mã nhân viên',
    'staffManagement.columns.staff': 'Tên nhân viên',
    'staffManagement.columns.email': 'Email',
    'staffManagement.columns.phoneNumber': 'Số điện thoại',
    'staffManagement.columns.assignments': 'Chi nhánh',
    'staffManagement.columns.lastLogin': 'Đăng nhập gần nhất',
    'staffManagement.columns.status': 'Trạng thái',
    'staffManagement.columns.created': 'Ngày tạo',
    'staffManagement.manage.edit': 'Sửa',
    'staffManagement.manage.delete': 'Xóa',
    'staffManagement.manage.editTitle': 'Sửa thông tin nhân viên',
    'staffManagement.manage.editDescription': 'Cập nhật thông tin nhân viên.',
    'staffManagement.manage.editSuccess': 'Cập nhật thành công',
    'staffManagement.manage.deactivateTitle': 'Ngừng hoạt động nhân viên',
    'staffManagement.manage.deactivateDescription': 'Xác nhận ngừng hoạt động.',
    'staffManagement.manage.deactivateSuccess': 'Đã ngừng hoạt động',
    'staffManagement.manage.save': 'Lưu',
    'staffManagement.manage.confirm': 'Xác nhận',
    'staffManagement.create.title': 'Thêm nhân viên',
    'staffManagement.create.explanation': 'Tạo tài khoản nhân viên mới.',
    'staffManagement.create.fields.displayName': 'Tên nhân viên',
    'staffManagement.create.fields.email': 'Email',
    'staffManagement.create.fields.phoneNumber': 'Số điện thoại',
    'staffManagement.create.fields.password': 'Mật khẩu',
    'staffManagement.create.fields.employmentStartDate': 'Ngày bắt đầu làm việc',
    'staffManagement.create.fields.staffCode': 'Mã nhân viên',
    'staffManagement.create.fields.notes': 'Ghi chú',
    'staffManagement.create.fields.branches': 'Chi nhánh',
    'staffManagement.create.generatedCode': 'Tự động tạo',
    'staffManagement.create.cancel': 'Hủy',
    'staffManagement.create.submit': 'Tạo nhân viên',
    'staffManagement.create.created': 'Tạo nhân viên thành công',
    'staffManagement.create.done': 'Xong',
    'management.filters.reset': 'Đặt lại',
  };
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, opts?: string | Record<string, unknown>) =>
        labels[key] ?? (typeof opts === 'string' ? opts : key),
      i18n: { language: 'vi', exists: () => false },
    }),
  };
});

vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: (selector?: (state: typeof authState) => unknown) =>
    selector ? selector(authState) : authState,
}));

vi.mock('../api/staff-management.api', () => ({
  getStaffList: apiMocks.getStaffList,
  getStaffBranches: apiMocks.getStaffBranches,
  getStaffDetail: apiMocks.getStaffDetail,
  createStaff: apiMocks.createStaff,
  updateStaff: apiMocks.updateStaff,
  deactivateStaff: apiMocks.deactivateStaff,
  resendStaffActivation: vi.fn(),
}));

const BRANCH_ID = '11111111-1111-4111-8111-111111111111';

const sampleBranches: StaffOwnedBranch[] = [
  {
    branchId: BRANCH_ID,
    branchName: 'Sân Hoàng Văn Thụ',
    canCreateStaff: true,
    canUpdateStaff: true,
    canDeactivateStaff: true,
  },
];

const sampleStaff: StaffListItem = {
  userId: 'staff-1',
  displayName: 'Nguyễn Minh Tuấn',
  email: 'tuan@example.com',
  phoneNumber: '0912345678',
  status: 'ACTIVE',
  activationStatus: 'ACTIVE',
  invitationDeliveryStatus: 'SENT',
  staffCode: 'NV001',
  branches: [
    {
      branchId: BRANCH_ID,
      branchName: 'Sân Hoàng Văn Thụ',
      assignmentStatus: 'ACTIVE',
      staffCode: 'NV001',
      jobTitle: 'Thu ngân',
      employmentStartDate: '2026-11-01',
      notes: null,
    },
  ],
  lastLoginAt: '2026-12-01T09:00:00Z',
  createdAt: '2026-11-01T08:00:00Z',
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <StaffManagementPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function selectRadixOption(triggerLabel: string, optionLabel: string) {
  const trigger = await screen.findByRole('combobox', { name: triggerLabel });
  fireEvent.click(trigger);
  const listbox = await screen.findByRole('listbox');
  fireEvent.click(within(listbox).getByRole('option', { name: optionLabel }));
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  apiMocks.getStaffBranches.mockResolvedValue(sampleBranches);
  apiMocks.getStaffList.mockResolvedValue({
    data: [sampleStaff],
    metadata: { pageNumber: 1, pageSize: 20, totalCount: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
  });
  apiMocks.getStaffDetail.mockResolvedValue(sampleStaff);
  apiMocks.createStaff.mockResolvedValue({ ...sampleStaff, staffCode: 'NV002' });
  apiMocks.updateStaff.mockResolvedValue(sampleStaff);
  apiMocks.deactivateStaff.mockResolvedValue({ ...sampleStaff, status: 'INACTIVE' });
});

afterEach(() => {
  cleanup();
});

it('filters staff with search, Radix Select dropdowns, and sort direction toggle', async () => {
  renderPage();

  await screen.findAllByText('Nguyễn Minh Tuấn');

  fireEvent.change(screen.getByPlaceholderText('Tên, email, số điện thoại hoặc mã nhân viên'), {
    target: { value: 'Tuấn' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

  await waitFor(() => {
    expect(apiMocks.getStaffList).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Tuấn', page: 1 }),
    );
  });

  await selectRadixOption('Chi nhánh', 'Sân Hoàng Văn Thụ');
  await selectRadixOption('Trạng thái tài khoản', 'Đang hoạt động');
  await selectRadixOption('Sắp xếp theo', 'Tên nhân viên');

  fireEvent.click(screen.getByRole('button', { name: 'Giảm dần' }));

  await waitFor(() => {
    expect(apiMocks.getStaffList).toHaveBeenLastCalledWith(
      expect.objectContaining({
        branchId: BRANCH_ID,
        status: 'ACTIVE',
        sortBy: 'displayName',
        sortDirection: 'ASC',
      }),
    );
  });

  fireEvent.click(screen.getByRole('button', { name: 'Đặt lại' }));
  await waitFor(() => {
    expect(apiMocks.getStaffList).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 20,
      sortBy: 'createdAt',
      sortDirection: 'DESC',
    });
  });
});

it('creates staff using DatePicker in StaffCreateDialog and opens StaffManageDialog edit flow', async () => {
  renderPage();

  await screen.findAllByText('Nguyễn Minh Tuấn');

  fireEvent.click(screen.getByRole('button', { name: 'Thêm nhân viên' }));
  const createDialog = await screen.findByRole('dialog');

  fireEvent.change(within(createDialog).getByLabelText(/Tên nhân viên/), { target: { value: 'Lê Hồng Ngọc' } });
  fireEvent.change(within(createDialog).getByLabelText(/Email/), { target: { value: 'ngoc@example.com' } });
  fireEvent.change(within(createDialog).getByLabelText(/Số điện thoại/), { target: { value: '0987654321' } });

  fireEvent.click(within(createDialog).getByRole('button', { name: 'Ngày bắt đầu làm việc' }));
  const dateDialog = screen.getByRole('dialog', { name: 'Ngày bắt đầu làm việc' });
  fireEvent.click(within(dateDialog).getByRole('button', { name: 'Hôm nay' }));

  fireEvent.click(within(createDialog).getByRole('checkbox', { name: 'Sân Hoàng Văn Thụ' }));
  fireEvent.click(within(createDialog).getByRole('button', { name: 'Tạo nhân viên' }));

  await waitFor(() => {
    expect(apiMocks.createStaff).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: 'Lê Hồng Ngọc',
        email: 'ngoc@example.com',
        phoneNumber: '0987654321',
        branchIds: [BRANCH_ID],
      }),
      expect.anything(),
    );
  });

  fireEvent.click(within(createDialog).getByRole('button', { name: 'Xong' }));

  const [editBtn] = screen.getAllByRole('button', { name: 'Sửa' });
  fireEvent.click(editBtn);
  const editButton = await screen.findByRole('button', { name: 'Ngày bắt đầu làm việc' });
  expect(editButton).toBeTruthy();
});
