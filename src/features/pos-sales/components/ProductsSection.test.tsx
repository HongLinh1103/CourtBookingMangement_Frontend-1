// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ProductsSection } from './ProductsSection';

const mock = vi.hoisted(() => ({
  getCategories: vi.fn(),
  getInventory: vi.fn(),
  getProductSuppliers: vi.fn(),
  searchCatalogProducts: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deactivateProduct: vi.fn(),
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
    getCategories: mock.getCategories,
    getInventory: mock.getInventory,
    getProductSuppliers: mock.getProductSuppliers,
    searchCatalogProducts: mock.searchCatalogProducts,
    createProduct: mock.createProduct,
    updateProduct: mock.updateProduct,
    deactivateProduct: mock.deactivateProduct,
  },
}));

const sampleCategories = [
  { id: 'c1', code: 'NUOC_UONG', name: 'Nước uống', description: null, displayOrder: 1, isActive: true },
];

const sampleProducts = {
  items: [
    {
      id: 'p1',
      productCode: 'SP01',
      categoryId: 'c1',
      categoryName: 'Nước uống',
      sku: 'DRINK-001',
      barcode: null,
      name: 'Nước suối Aquafina',
      unit: 'chai',
      defaultCostPrice: 5000,
      defaultSellingPrice: 10000,
      trackInventory: true,
      isActive: true,
      description: 'Chai 500ml',
      supplierName: 'Công ty ABC',
    },
  ],
  metadata: {
    pageNumber: 1,
    pageSize: 20,
    totalCount: 1,
    totalPages: 1,
  },
};

function renderWithClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ProductsSection branchId="branch-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mock.getCategories.mockReset().mockResolvedValue(sampleCategories);
  mock.getInventory.mockReset().mockResolvedValue({
    items: [
      {
        productId: 'p1',
        sku: 'DRINK-001',
        barcode: null,
        productName: 'Nước suối Aquafina',
        categoryName: 'Nước uống',
        unit: 'chai',
        quantityOnHand: 24,
        quantityReserved: 0,
        availableQuantity: 24,
        reorderLevel: 5,
        updatedAt: '2026-12-01T10:00:00Z',
      },
    ],
    metadata: { pageNumber: 1, pageSize: 100, totalCount: 1, totalPages: 1 },
  });
  mock.getProductSuppliers.mockReset().mockResolvedValue({ p1: 'Công ty ABC' });
  mock.searchCatalogProducts.mockReset().mockResolvedValue(sampleProducts);
  mock.createProduct.mockReset().mockResolvedValue({});
  mock.updateProduct.mockReset().mockResolvedValue({});
  mock.deactivateProduct.mockReset().mockResolvedValue({});
});

afterEach(cleanup);

it('renders product rows and filters by status tab and search keyword', async () => {
  renderWithClient();

  expect(await screen.findAllByText('Nước suối Aquafina')).toHaveLength(2);
  expect(screen.getAllByText('SP01')).toHaveLength(2);
  expect(screen.getAllByText('24')).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: 'Đã ngưng' }));
  await waitFor(() =>
    expect(mock.searchCatalogProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ isActive: false, page: 1 }),
    ),
  );

  fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm theo mã sản phẩm, tên hoặc danh mục' }), {
    target: { value: 'Aquafina' },
  });
  await waitFor(() =>
    expect(mock.searchCatalogProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Aquafina', page: 1 }),
    ),
  );
});

it('opens the create modal, selects category, and saves a product', async () => {
  renderWithClient();
  await screen.findAllByText('Nước suối Aquafina');

  fireEvent.click(screen.getByRole('button', { name: 'Thêm sản phẩm mới' }));

  const categoryTrigger = screen.getByRole('combobox', { name: 'Danh mục sản phẩm' });
  fireEvent.keyDown(categoryTrigger, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: 'Nước uống' }));

  fireEvent.change(screen.getByPlaceholderText('VD: Nước suối Aquafina 500ml'), {
    target: { value: 'Trà xanh 0 độ' },
  });
  fireEvent.change(screen.getByPlaceholderText('VD: chai, ống, cái'), {
    target: { value: 'chai' },
  });
  const numberInputs = screen.getAllByRole('spinbutton');
  fireEvent.change(numberInputs[1], { target: { value: '15000' } });

  fireEvent.click(screen.getByRole('button', { name: 'Lưu sản phẩm' }));

  await waitFor(() =>
    expect(mock.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'c1',
        name: 'Trà xanh 0 độ',
        unit: 'chai',
        defaultSellingPrice: 15000,
        isActive: true,
      }),
    ),
  );
});
