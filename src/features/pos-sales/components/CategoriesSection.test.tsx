// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CategoriesSection } from './CategoriesSection';

const mock = vi.hoisted(() => ({
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deactivateCategory: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }),
}));
vi.mock('@/features/auth/authorization', () => ({
  useAuthorization: () => ({ hasPermission: () => true }),
}));
vi.mock('../api', () => ({
  posSalesApi: {
    getCategories: mock.getCategories,
    createCategory: mock.createCategory,
    updateCategory: mock.updateCategory,
    deactivateCategory: mock.deactivateCategory,
  },
}));

const sampleCategories = [
  { id: 'c1', code: 'NUOC_UONG', name: 'Nước uống', description: 'Đồ uống lạnh', displayOrder: 1, isActive: true },
  { id: 'c2', code: 'CAU_LONG', name: 'Cầu lông', description: null, displayOrder: 2, isActive: false },
];

function renderWithClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <CategoriesSection />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mock.getCategories.mockReset().mockResolvedValue(sampleCategories);
  mock.createCategory.mockReset().mockResolvedValue({});
  mock.updateCategory.mockReset().mockResolvedValue({});
  mock.deactivateCategory.mockReset().mockResolvedValue({});
});

afterEach(cleanup);

it('displays KPI stats, filters by search and status tabs, and shows empty filter reset', async () => {
  renderWithClient();

  expect(await screen.findAllByText('NUOC_UONG')).toHaveLength(2);
  expect(screen.getAllByText('CAU_LONG')).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: /Đã ẩn/ }));
  expect(screen.queryByText('NUOC_UONG')).toBeNull();
  expect(screen.getAllByText('CAU_LONG')).toHaveLength(2);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm kiếm danh mục' }), {
    target: { value: 'khong-ton-tai' },
  });
  expect(screen.getByText('Không tìm thấy danh mục phù hợp')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Đặt lại bộ lọc' }));
  expect(screen.getAllByText('NUOC_UONG')).toHaveLength(2);
});

it('creates a new category through the modal form', async () => {
  renderWithClient();
  await screen.findAllByText('NUOC_UONG');

  fireEvent.click(screen.getByRole('button', { name: 'Thêm danh mục mới' }));
  fireEvent.change(screen.getByPlaceholderText('VD: NUOC_UONG'), { target: { value: 'DO_AN' } });
  fireEvent.change(screen.getByPlaceholderText('VD: Nước uống'), { target: { value: 'Đồ ăn nhẹ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

  await waitFor(() =>
    expect(mock.createCategory).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'DO_AN', name: 'Đồ ăn nhẹ', isActive: true }),
    ),
  );
});

