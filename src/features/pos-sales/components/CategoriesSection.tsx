import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SearchX,
  Tags,
  X,
} from 'lucide-react';
import { ManagementEmptyState } from '@/components/management/ManagementEmptyState';
import { StatCard, StatCardGrid, StatCardSkeleton } from '@/components/management/StatCard';
import { StatusBadge } from '@/components/management/StatusBadge';
import { TableSkeleton } from '@/components/management/TableSkeleton';
import { tableStyles } from '@/components/management/table-styles';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuthorization } from '@/features/auth/authorization';
import { queryClient } from '@/lib/query-client';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { PERMISSIONS as P } from '@/shared/constants/permissions';
import { posSalesApi } from '../api';
import type { ProductCategory } from '../types';

type StatusFilter = 'all' | 'active' | 'inactive';

const CATEGORIES_QUERY_KEY = ['pos-sales', 'management', 'categories'] as const;

const fieldInputClass =
  'h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20';

const fieldLabelClass = 'mb-1.5 block text-sm font-semibold text-slate-700';

const invalidateCatalogViews = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'categories'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'catalog-products'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'management', 'branch-products'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'catalog'] }),
    queryClient.invalidateQueries({ queryKey: ['pos-sales', 'products'] }),
  ]);

function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
    return 'Bạn không có quyền truy cập dữ liệu hoặc chi nhánh này.';
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

function notifyError(error: unknown) {
  toast.error('Không thể hoàn tất', getErrorMessage(error));
}

export const CategoriesSection = () => {
  const { hasPermission } = useAuthorization();
  const canCreate = hasPermission(P.PRODUCT_CREATE);
  const canUpdate = hasPermission(P.PRODUCT_UPDATE);
  const canDeactivate = hasPermission(P.PRODUCT_DEACTIVATE);

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: () => posSalesApi.getCategories(),
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductCategory | null>(null);
  const [toDeactivate, setToDeactivate] = useState<ProductCategory | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const resetForm = () => {
    setEditing(null);
    setCode('');
    setName('');
    setDescription('');
    setDisplayOrder('0');
    setIsActive(true);
  };

  const openCreate = () => {
    resetForm();
    const nextOrder = categoriesQuery.data?.length ?? 0;
    setDisplayOrder(String(nextOrder));
    setFormOpen(true);
  };

  const openEdit = (category: ProductCategory) => {
    setEditing(category);
    setCode(category.code);
    setName(category.name);
    setDescription(category.description ?? '');
    setDisplayOrder(String(category.displayOrder ?? 0));
    setIsActive(category.isActive);
    setFormOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const parsedOrder = Math.max(0, Number.parseInt(displayOrder, 10) || 0);
      const payload = {
        code: code.trim(),
        name: name.trim(),
        description: description.trim() || undefined,
        displayOrder: parsedOrder,
        isActive,
      };
      return editing
        ? posSalesApi.updateCategory(editing.id, payload)
        : posSalesApi.createCategory(payload);
    },
    onSuccess: async () => {
      await invalidateCatalogViews();
      toast.success(editing ? 'Danh mục đã được cập nhật.' : 'Danh mục đã được tạo.');
      resetForm();
      setFormOpen(false);
    },
    onError: notifyError,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => posSalesApi.deactivateCategory(id),
    onSuccess: async () => {
      await invalidateCatalogViews();
      setToDeactivate(null);
      toast.success('Đã ngừng hoạt động danh mục.');
    },
    onError: notifyError,
  });

  const reactivate = useMutation({
    mutationFn: (category: ProductCategory) =>
      posSalesApi.updateCategory(category.id, {
        code: category.code,
        name: category.name,
        description: category.description ?? undefined,
        displayOrder: category.displayOrder,
        isActive: true,
      }),
    onSuccess: async () => {
      await invalidateCatalogViews();
      toast.success('Đã kích hoạt lại danh mục.');
    },
    onError: notifyError,
  });

  const categories = useMemo(
    () =>
      [...(categoriesQuery.data ?? [])].sort(
        (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
      ),
    [categoriesQuery.data],
  );

  const activeCount = useMemo(() => categories.filter((c) => c.isActive).length, [categories]);
  const inactiveCount = categories.length - activeCount;

  const filteredCategories = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return categories.filter((category) => {
      if (statusFilter === 'active' && !category.isActive) return false;
      if (statusFilter === 'inactive' && category.isActive) return false;
      if (!keyword) return true;
      return (
        category.code.toLowerCase().includes(keyword) ||
        category.name.toLowerCase().includes(keyword) ||
        (category.description ?? '').toLowerCase().includes(keyword)
      );
    });
  }, [categories, search, statusFilter]);

  const hasActiveFilters = search.trim().length > 0 || statusFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <div className="space-y-5">
      {categoriesQuery.isLoading ? (
        <StatCardGrid className="lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <StatCardSkeleton key={idx} />
          ))}
        </StatCardGrid>
      ) : (
        <StatCardGrid className="lg:grid-cols-3">
          <StatCard
            label="Tổng danh mục"
            value={categories.length}
            icon={Tags}
            tone="neutral"
          />
          <StatCard
            label="Đang hoạt động"
            value={activeCount}
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label="Đã ẩn"
            value={inactiveCount}
            icon={EyeOff}
            tone={inactiveCount > 0 ? 'warning' : 'neutral'}
          />
        </StatCardGrid>
      )}

      <section
        aria-label="Danh mục sản phẩm"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
              <Tags aria-hidden className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Danh mục sản phẩm
                </h2>
                {categoriesQuery.data && (
                  <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    {categories.length} danh mục
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Phân loại hàng hóa và dịch vụ hiển thị trên màn hình bán hàng POS.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              disabled={categoriesQuery.isFetching}
              onClick={() => void categoriesQuery.refetch()}
            >
              <RefreshCw
                aria-hidden
                className={cn('size-4', categoriesQuery.isFetching && 'animate-spin')}
              />
              <span>Làm mới</span>
            </Button>

            {canCreate && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="min-h-11 rounded-xl"
                onClick={openCreate}
              >
                <Plus aria-hidden className="size-4" strokeWidth={2.5} />
                <span>Thêm danh mục mới</span>
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="relative w-full sm:max-w-sm">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo mã hoặc tên danh mục..."
              aria-label="Tìm kiếm danh mục"
              className={cn(
                'h-10 w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20',
                search && 'pr-9',
              )}
            />
            {search && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 self-start rounded-xl border border-slate-200/80 bg-white p-1 shadow-2xs sm:self-auto">
            {(
              [
                { key: 'all', label: 'Tất cả', count: categories.length },
                { key: 'active', label: 'Đang hoạt động', count: activeCount },
                { key: 'inactive', label: 'Đã ẩn', count: inactiveCount },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all sm:text-sm',
                    active
                      ? 'bg-brand-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[11px] leading-none font-bold',
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700',
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {categoriesQuery.isLoading ? (
          <div role="status" className="p-4">
            <span className="sr-only">Đang tải danh mục...</span>
            <TableSkeleton rows={5} />
          </div>
        ) : categoriesQuery.isError ? (
          <div role="alert" className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="grid size-14 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
              <AlertTriangle aria-hidden className="size-7" />
            </div>
            <p className="text-sm font-medium text-slate-700">
              {getErrorMessage(categoriesQuery.error)}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl"
              onClick={() => void categoriesQuery.refetch()}
            >
              <RefreshCw aria-hidden className="size-4" />
              <span>Thử lại</span>
            </Button>
          </div>
        ) : filteredCategories.length === 0 ? (
          <ManagementEmptyState
            className="rounded-none border-0 shadow-none"
            icon={
              hasActiveFilters ? (
                <SearchX aria-hidden className="size-7" />
              ) : (
                <Tags aria-hidden className="size-7" />
              )
            }
            title={
              hasActiveFilters
                ? 'Không tìm thấy danh mục phù hợp'
                : 'Chưa có danh mục sản phẩm'
            }
            description={
              hasActiveFilters
                ? 'Hãy thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc trạng thái khác.'
                : 'Tạo danh mục đầu tiên để sắp xếp đồ uống, cầu lông và dịch vụ bán hàng.'
            }
            actions={
              hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  onClick={resetFilters}
                >
                  <RotateCcw aria-hidden className="size-4" />
                  <span>Đặt lại bộ lọc</span>
                </Button>
              ) : canCreate ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  onClick={openCreate}
                >
                  <Plus aria-hidden className="size-4" />
                  <span>Thêm danh mục mới</span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left">
                <thead className={tableStyles.head}>
                  <tr>
                    <th className={tableStyles.th}>Mã danh mục</th>
                    <th className={tableStyles.th}>Tên danh mục</th>
                    <th className={tableStyles.th}>Thứ tự</th>
                    <th className={tableStyles.th}>Trạng thái</th>
                    <th className={cn(tableStyles.th, 'text-right')}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className={tableStyles.body}>
                  {filteredCategories.map((category) => (
                    <tr key={category.id} className={tableStyles.row}>
                      <td className={tableStyles.td}>
                        <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                          {category.code}
                        </span>
                      </td>
                      <td className={tableStyles.td}>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{category.name}</p>
                          {category.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                              {category.description}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className={tableStyles.td}>
                        <span className="inline-flex min-w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                          {category.displayOrder}
                        </span>
                      </td>
                      <td className={tableStyles.td}>
                        <StatusBadge status={category.isActive ? 'active' : 'inactive'}>
                          {category.isActive ? 'Đang hoạt động' : 'Đã ẩn'}
                        </StatusBadge>
                      </td>
                      <td className={cn(tableStyles.td, 'text-right')}>
                        <div className="inline-flex items-center justify-end gap-2">
                          {canUpdate && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-9 rounded-xl px-3"
                              onClick={() => openEdit(category)}
                            >
                              <Pencil aria-hidden className="size-3.5" />
                              <span>Sửa</span>
                            </Button>
                          )}
                          {canDeactivate && category.isActive && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-9 rounded-xl px-3 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              onClick={() => setToDeactivate(category)}
                            >
                              <EyeOff aria-hidden className="size-3.5" />
                              <span>Ngừng</span>
                            </Button>
                          )}
                          {canUpdate && !category.isActive && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={reactivate.isPending}
                              className="h-9 rounded-xl px-3 text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50"
                              onClick={() => reactivate.mutate(category)}
                            >
                              <CheckCircle2 aria-hidden className="size-3.5" />
                              <span>Kích hoạt</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className={tableStyles.mobileList}>
              {filteredCategories.map((category) => (
                <li key={category.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                        {category.code}
                      </span>
                      <span className="rounded-md bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-500">
                        #{category.displayOrder}
                      </span>
                    </div>
                    <StatusBadge status={category.isActive ? 'active' : 'inactive'}>
                      {category.isActive ? 'Đang hoạt động' : 'Đã ẩn'}
                    </StatusBadge>
                  </div>

                  <div>
                    <p className="font-semibold text-slate-900">{category.name}</p>
                    {category.description && (
                      <p className="mt-0.5 text-xs text-slate-500">{category.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {canUpdate && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-11 flex-1 rounded-xl"
                        onClick={() => openEdit(category)}
                      >
                        <Pencil aria-hidden className="size-4" />
                        <span>Sửa</span>
                      </Button>
                    )}
                    {canDeactivate && category.isActive && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-11 flex-1 rounded-xl hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        onClick={() => setToDeactivate(category)}
                      >
                        <EyeOff aria-hidden className="size-4" />
                        <span>Ngừng</span>
                      </Button>
                    )}
                    {canUpdate && !category.isActive && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={reactivate.isPending}
                        className="min-h-11 flex-1 rounded-xl text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50"
                        onClick={() => reactivate.mutate(category)}
                      >
                        <CheckCircle2 aria-hidden className="size-4" />
                        <span>Kích hoạt</span>
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {toDeactivate && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !deactivate.isPending) setToDeactivate(null);
          }}
        >
          <DialogContent closeDisabled={deactivate.isPending} className="sm:max-w-md">
            <DialogHeader>
              <div className="flex items-start gap-3 pr-6">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-red-200 bg-red-50 text-red-600">
                  <AlertTriangle aria-hidden className="size-5" />
                </div>
                <div>
                  <DialogTitle>Xác nhận ngừng hoạt động</DialogTitle>
                  <DialogDescription className="mt-1">
                    Bạn có muốn ngừng hoạt động danh mục “{toDeactivate.name}”? Danh mục sẽ tạm ẩn khỏi màn hình bán hàng POS.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <DialogFooter className="gap-2 pt-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 rounded-xl"
                disabled={deactivate.isPending}
                onClick={() => setToDeactivate(null)}
              >
                Quay lại
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="min-h-11 rounded-xl"
                disabled={deactivate.isPending}
                onClick={() => deactivate.mutate(toDeactivate.id)}
              >
                {deactivate.isPending ? (
                  <>
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : (
                  'Xác nhận ngừng'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {formOpen && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !save.isPending) setFormOpen(false);
          }}
        >
          <DialogContent
            closeDisabled={save.isPending}
            className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
          >
            <DialogHeader>
              <div className="flex items-start gap-3 pr-6">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
                  <Tags aria-hidden className="size-5" />
                </div>
                <div>
                  <DialogTitle>
                    {editing ? 'Cập nhật danh mục' : 'Thêm danh mục mới'}
                  </DialogTitle>
                  <DialogDescription className="mt-1">
                    Thiết lập mã, tên và thứ tự hiển thị danh mục sản phẩm cho hệ thống POS.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form className="space-y-4 pt-1" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block sm:col-span-2">
                  <span className={fieldLabelClass}>Mã danh mục</span>
                  <input
                    className={cn(fieldInputClass, 'font-mono uppercase')}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="VD: NUOC_UONG"
                    required
                  />
                </label>

                <label className="block">
                  <span className={fieldLabelClass}>Thứ tự hiển thị</span>
                  <input
                    type="number"
                    min={0}
                    className={fieldInputClass}
                    value={displayOrder}
                    onChange={(event) => setDisplayOrder(event.target.value)}
                  />
                </label>
              </div>

              <label className="block">
                <span className={fieldLabelClass}>Tên danh mục</span>
                <input
                  className={fieldInputClass}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="VD: Nước uống"
                  required
                />
              </label>

              <label className="block">
                <span className={fieldLabelClass}>Mô tả</span>
                <textarea
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Mô tả ngắn về nhóm sản phẩm hoặc dịch vụ..."
                />
              </label>

              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                <div>
                  <span className="block text-sm font-semibold text-slate-800">
                    Đang hoạt động
                  </span>
                  <span className="block text-xs text-slate-500">
                    Cho phép hiển thị danh mục này khi chọn sản phẩm bán hàng.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) => setIsActive(event.target.checked)}
                  className="size-4 cursor-pointer rounded border-slate-300 accent-brand-600"
                />
              </label>

              <DialogFooter className="gap-2 pt-2 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={save.isPending}
                  onClick={() => setFormOpen(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="min-h-11 rounded-xl"
                  disabled={save.isPending}
                >
                  {save.isPending ? (
                    <>
                      <Loader2 aria-hidden className="size-4 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <Save aria-hidden className="size-4" />
                      <span>Lưu</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

