// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import CommercePage from './CommercePage';

const mock = vi.hoisted(() => ({
  getBranchProducts: vi.fn(),
  getCategories: vi.fn(),
  getInventory: vi.fn(),
  checkout: vi.fn(),
  getOrders: vi.fn(),
  getReport: vi.fn(),
}));

vi.mock('react-i18next', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key, i18n: { language: 'vi' } }),
  };
});
vi.mock('@/features/auth/authorization', () => ({
  useAuthorization: () => ({
    hasPermission: () => true,
    hasAnyPermission: () => true,
    hasAllPermissions: () => true,
  }),
}));
vi.mock('@/components/branches/BranchSelector', () => ({
  BranchSelector: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select aria-label="Chi nhánh đang thao tác" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="b1">Branch 1</option>
    </select>
  ),
}));
vi.mock('../api', () => ({
  posSalesApi: {
    getBranchProducts: mock.getBranchProducts,
    getCategories: mock.getCategories,
    getInventory: mock.getInventory,
    checkout: mock.checkout,
    getOrders: mock.getOrders,
    getReport: mock.getReport,
  },
}));

const sampleProducts = [
  {
    productId: 'p1',
    productCode: 'SP01',
    categoryId: 'c1',
    categoryName: 'Nước uống',
    sku: 'DRINK-001',
    barcode: null,
    name: 'Nước suối Aquafina',
    unit: 'chai',
    trackInventory: true,
    sellingPrice: 10000,
    costPrice: 5000,
    defaultCostPrice: 5000,
    isAvailableForSale: true,
    isActive: true,
    displayOrder: 1,
  },
];

const sampleInventory = {
  items: [
    {
      productId: 'p1',
      sku: 'DRINK-001',
      barcode: null,
      productName: 'Nước suối Aquafina',
      categoryName: 'Nước uống',
      unit: 'chai',
      quantityOnHand: 20,
      quantityReserved: 0,
      availableQuantity: 20,
      reorderLevel: 5,
      updatedAt: '2026-12-01T10:00:00Z',
    },
  ],
  metadata: { pageNumber: 1, pageSize: 100, totalCount: 1, totalPages: 1 },
};

function renderPage(initialEntry: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={client}>
        <CommercePage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.setItem('pos-sales.branchId', 'b1');
  mock.getBranchProducts.mockReset().mockResolvedValue(sampleProducts);
  mock.getCategories.mockReset().mockResolvedValue([
    { id: 'c1', code: 'NUOC', name: 'Nước uống', description: null, displayOrder: 1, isActive: true },
  ]);
  mock.getInventory.mockReset().mockResolvedValue(sampleInventory);
  mock.checkout.mockReset().mockResolvedValue({
    id: 'o1',
    branchId: 'b1',
    orderCode: 'ORD-001',
    customerName: null,
    status: 'COMPLETED',
    totalAmount: 10000,
    paidAmount: 10000,
    paymentMethodCode: 'CASH',
    paymentStatus: 'PAID',
    invoiceId: null,
    invoiceNumber: null,
    createdAt: '2026-12-01T10:00:00Z',
    customerId: null,
    bookingId: null,
    subtotalAmount: 10000,
    discountAmount: 0,
    notes: null,
    completedAt: '2026-12-01T10:00:00Z',
    items: [],
  });
  mock.getOrders.mockReset().mockResolvedValue({
    items: [
      {
        id: 'o1',
        branchId: 'b1',
        orderCode: 'ORD-001',
        customerName: 'Nguyen Van A',
        status: 'COMPLETED',
        totalAmount: 50000,
        paidAmount: 50000,
        paymentMethodCode: 'CASH',
        paymentStatus: 'PAID',
        invoiceId: 'inv-1',
        invoiceNumber: 'INV-001',
        createdAt: '2026-12-01T10:00:00Z',
      },
    ],
    metadata: {
      pageNumber: 1,
      pageSize: 10,
      totalCount: 15,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true,
    },
  });
  mock.getReport.mockReset().mockResolvedValue({
    from: '2026-12-01',
    to: '2026-12-01',
    completedOrderCount: 3,
    grossSales: 150000,
    refunds: 0,
    netSales: 150000,
    dailySales: [{ date: '2026-12-01', orderCount: 3, grossSales: 150000, refunds: 0 }],
    topProducts: [{ productId: 'p1', sku: 'DRINK-001', productName: 'Nước suối Aquafina', quantitySold: 10, grossSales: 100000 }],
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('adds product to cart, uses quick cash chip, and completes cash checkout', async () => {
  renderPage('/pos-sales');

  const productCard = await screen.findByRole('button', { name: /Nước suối Aquafina/ });
  fireEvent.click(productCard);

  expect(screen.getByText('Trong giỏ: 1')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Đủ tiền' }));
  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán' }));

  await waitFor(() =>
    expect(mock.checkout).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({
        paymentMethodCode: 'CASH',
        cashTendered: 10000,
        items: [{ productId: 'p1', quantity: 1 }],
      }),
    ),
  );
  expect(await screen.findByText(/Thanh toán hoàn tất · ORD-001/)).toBeTruthy();
});

it('renders orders report KPIs, switches date preset, filters by payment method, and paginates orders', async () => {
  renderPage('/pos-sales?tab=orders');

  expect(await screen.findAllByText('ORD-001')).toHaveLength(2);
  expect(screen.getByText('Đơn hoàn tất')).toBeTruthy();
  expect(screen.getByText('15 đơn')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: '7 ngày' }));
  await waitFor(() => expect(mock.getReport).toHaveBeenCalledTimes(2));

  fireEvent.click(screen.getByRole('button', { name: 'management.pagination.next' }));
  await waitFor(() =>
    expect(mock.getOrders).toHaveBeenLastCalledWith('b1', {
      paymentMethodCode: undefined,
      page: 2,
      pageSize: 10,
    }),
  );

  const paymentSelect = screen.getByRole('combobox', { name: 'Phương thức thanh toán' });
  fireEvent.keyDown(paymentSelect, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: 'Chuyển khoản' }));

  await waitFor(() =>
    expect(mock.getOrders).toHaveBeenLastCalledWith('b1', {
      paymentMethodCode: 'BANK_TRANSFER',
      page: 1,
      pageSize: 10,
    }),
  );
});

