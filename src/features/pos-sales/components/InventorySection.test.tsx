// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { InventorySection } from './InventorySection';

const mock = vi.hoisted(() => ({
  getInventory: vi.fn(),
  getInventoryCategories: vi.fn(),
  adjustInventory: vi.fn(),
  setReorderLevel: vi.fn(),
}));

vi.mock('react-i18next', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key, i18n: { language: 'vi' } }),
  };
});
vi.mock('@/features/auth/authorization', () => ({
  useAuthorization: () => ({ hasPermission: () => true }),
}));
vi.mock('../api', () => ({
  posSalesApi: {
    getInventory: mock.getInventory,
    getInventoryCategories: mock.getInventoryCategories,
    adjustInventory: mock.adjustInventory,
    setReorderLevel: mock.setReorderLevel,
  },
}));

const sampleInventory = {
  items: [
    {
      productId: 'p1',
      sku: 'DRINK-001',
      barcode: null,
      productName: 'Nước suối Aquafina',
      categoryName: 'Nước uống',
      unit: 'chai',
      quantityOnHand: 24,
      quantityReserved: 2,
      availableQuantity: 22,
      reorderLevel: 10,
      updatedAt: '2026-12-01T10:00:00Z',
    },
    {
      productId: 'p2',
      sku: 'SHUTTLE-01',
      barcode: null,
      productName: 'Ống cầu Yonex',
      categoryName: 'Cầu lông',
      unit: 'ống',
      quantityOnHand: 4,
      quantityReserved: 0,
      availableQuantity: 4,
      reorderLevel: 5,
      updatedAt: '2026-12-01T10:00:00Z',
    },
  ],
  metadata: {
    pageNumber: 1,
    pageSize: 20,
    totalCount: 2,
    totalPages: 1,
  },
};

function renderWithClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <InventorySection branchId="branch-1" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mock.getInventory.mockReset().mockResolvedValue(sampleInventory);
  mock.getInventoryCategories.mockReset().mockResolvedValue([{ id: 'c1', name: 'Nước uống' }]);
  mock.adjustInventory.mockReset().mockResolvedValue({});
  mock.setReorderLevel.mockReset().mockResolvedValue({});
});

afterEach(cleanup);

it('renders inventory items, triggers status tab queries, and opens adjustment modal', async () => {
  renderWithClient();

  expect(await screen.findAllByText('Nước suối Aquafina')).toHaveLength(2);
  expect(screen.getAllByText('DRINK-001')).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: 'Sắp hết' }));
  await waitFor(() =>
    expect(mock.getInventory).toHaveBeenLastCalledWith(
      'branch-1',
      expect.objectContaining({ stockStatus: 'LOW_STOCK', page: 1 }),
    ),
  );

  const adjustButtons = await screen.findAllByRole('button', { name: 'Điều chỉnh' });
  fireEvent.click(adjustButtons[0]);

  fireEvent.change(screen.getByPlaceholderText('Nhập số lượng...'), { target: { value: '5' } });
  expect(screen.getByText('27 chai')).toBeTruthy();

  fireEvent.change(screen.getByPlaceholderText('VD: Kiểm kê cuối ngày, hàng hư hỏng...'), {
    target: { value: 'Nhập bổ sung' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));

  await waitFor(() =>
    expect(mock.adjustInventory).toHaveBeenCalledWith('branch-1', {
      productId: 'p1',
      movementType: 'ADJUSTMENT_IN',
      quantity: 5,
      notes: 'Nhập bổ sung',
    }),
  );
});

it('updates reorder level through the reorder modal', async () => {
  renderWithClient();
  await screen.findAllByText('Nước suối Aquafina');

  const reorderButtons = screen.getAllByRole('button', { name: /^Định mức/ });
  fireEvent.click(reorderButtons[0]);

  const input = screen.getByRole('spinbutton');
  fireEvent.change(input, { target: { value: '15' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu định mức' }));

  await waitFor(() =>
    expect(mock.setReorderLevel).toHaveBeenCalledWith('branch-1', 'p1', 15),
  );
});

it('filters inventory using category and status Radix Select dropdowns', async () => {
  renderWithClient();
  await screen.findAllByText('Nước suối Aquafina');

  const categoryTrigger = screen.getByRole('combobox', { name: 'Danh mục' });
  fireEvent.keyDown(categoryTrigger, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: 'Nước uống' }));

  await waitFor(() =>
    expect(mock.getInventory).toHaveBeenLastCalledWith(
      'branch-1',
      expect.objectContaining({ categoryId: 'c1', page: 1 }),
    ),
  );

  const statusTrigger = screen.getByRole('combobox', { name: 'Trạng thái tồn kho' });
  fireEvent.keyDown(statusTrigger, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: 'Hết hàng' }));

  await waitFor(() =>
    expect(mock.getInventory).toHaveBeenLastCalledWith(
      'branch-1',
      expect.objectContaining({ stockStatus: 'OUT_OF_STOCK', page: 1 }),
    ),
  );
});
