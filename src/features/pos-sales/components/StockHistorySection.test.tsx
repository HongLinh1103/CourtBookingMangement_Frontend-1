// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { StockHistorySection } from './StockHistorySection';

const mock = vi.hoisted(() => ({
  getMovements: vi.fn(),
  getInventoryCategories: vi.fn(),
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
    getMovements: mock.getMovements,
    getInventoryCategories: mock.getInventoryCategories,
  },
}));

const incomingSample = {
  items: [
    {
      id: 'm1',
      productId: 'p1',
      productCode: 'SP01',
      sku: 'DRINK-001',
      productName: 'Nước suối Aquafina',
      categoryName: 'Nước uống',
      unit: 'chai',
      unitCost: 5000,
      supplierName: 'Công ty ABC',
      isDraft: true,
      orderCode: null,
      movementType: 'GOODS_RECEIPT',
      quantity: 20,
      quantityBefore: 10,
      quantityAfter: 30,
      referenceType: 'GOODS_RECEIPT',
      referenceId: 'rec-1',
      notes: null,
      createdAt: '2026-12-01T10:00:00Z',
    },
  ],
  metadata: {
    pageNumber: 1,
    pageSize: 20,
    totalCount: 1,
    totalPages: 1,
  },
};

const outgoingSample = {
  items: [
    {
      id: 'm2',
      productId: 'p1',
      productCode: 'SP01',
      sku: 'DRINK-001',
      productName: 'Nước suối Aquafina',
      categoryName: 'Nước uống',
      unit: 'chai',
      unitCost: null,
      supplierName: null,
      isDraft: false,
      orderCode: 'ORD-1001',
      movementType: 'SALE',
      quantity: -2,
      quantityBefore: 24,
      quantityAfter: 22,
      referenceType: 'SALES_ORDER',
      referenceId: 'ord-1',
      notes: null,
      createdAt: '2026-12-01T11:00:00Z',
    },
  ],
  metadata: {
    pageNumber: 1,
    pageSize: 20,
    totalCount: 1,
    totalPages: 1,
  },
};

function renderSection(direction: 'in' | 'out') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <StockHistorySection branchId="branch-1" direction={direction} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mock.getMovements.mockReset().mockResolvedValue(incomingSample);
  mock.getInventoryCategories.mockReset().mockResolvedValue([{ id: 'c1', name: 'Nước uống' }]);
});

afterEach(cleanup);

it('renders incoming receipts with draft status, actions, and search filtering', async () => {
  renderSection('in');

  expect(await screen.findAllByText('Nước suối Aquafina')).toHaveLength(2);
  expect(screen.getAllByText('Nháp')).toHaveLength(2);
  expect(screen.getAllByText(/Công ty ABC/)).toHaveLength(2);
  expect(screen.getAllByRole('link', { name: 'Xem' })).toHaveLength(2);
  expect(screen.getAllByRole('link', { name: 'Sửa' })).toHaveLength(2);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm theo tên sản phẩm' }), {
    target: { value: 'Aquafina' },
  });

  await waitFor(() =>
    expect(mock.getMovements).toHaveBeenLastCalledWith(
      'branch-1',
      expect.objectContaining({
        movementType: 'GOODS_RECEIPT',
        includeDraftReceipts: true,
        search: 'Aquafina',
        page: 1,
      }),
    ),
  );
});

it('renders outgoing POS movements with order code and before/after stock trail', async () => {
  mock.getMovements.mockResolvedValue(outgoingSample);
  renderSection('out');

  expect(await screen.findAllByText('Nước suối Aquafina')).toHaveLength(2);
  expect(screen.getAllByText('ORD-1001')).toHaveLength(2);
  expect(screen.getAllByText('24')).toHaveLength(1);
  expect(screen.getAllByText('22')).toHaveLength(1);
  expect(screen.queryByRole('link', { name: 'Nhập kho' })).toBeNull();
});

it('filters receipts by custom month picker and category dropdown', async () => {
  renderSection('in');
  await screen.findAllByText('Nước suối Aquafina');

  const monthTrigger = screen.getByRole('button', { name: 'Tháng' });
  fireEvent.click(monthTrigger);
  fireEvent.click(screen.getByRole('button', { name: 'Tháng 12' }));

  const currentYear = new Date().getFullYear();
  await waitFor(() =>
    expect(mock.getMovements).toHaveBeenLastCalledWith(
      'branch-1',
      expect.objectContaining({ month: `${currentYear}-12-01`, page: 1 }),
    ),
  );
  expect(screen.getByText(`Tháng 12 / ${currentYear}`)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Xóa chọn tháng' }));
  await waitFor(() =>
    expect(mock.getMovements).toHaveBeenLastCalledWith(
      'branch-1',
      expect.objectContaining({ month: undefined, page: 1 }),
    ),
  );
});
