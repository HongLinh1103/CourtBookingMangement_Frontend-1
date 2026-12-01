import { expect, test } from '@playwright/test';

const origin = process.env.BOOKING_MANAGEMENT_E2E_URL;
const branchId = 'd16eeb1c-0af7-46b4-9122-dd7781e5bb42';
const bookingId = 'e76450e6-283f-4578-a623-babfded57065';
const branchName = 'Chi nhánh kiểm thử';
const bookingCode = 'BK-TEST-001';
const user = { id: 'test-user', fullName: 'Test Staff', roles: ['STAFF'], permissions: ['branch.view', 'booking.view'] };
const slot = {
  bookingDetailId: 'slot-a', courtId: 'court-a', courtName: 'Sân kiểm thử',
  bookingDate: '2026-12-01', startTime: '08:00:00', endTime: '09:00:00', status: 'CONFIRMED',
};
const booking = {
  bookingId, bookingCode, branchId, branchName, createdAt: '2026-11-30T18:00:00Z',
  customerName: 'Khách kiểm thử', slots: [slot], totalAmount: 80_000, revenueAmount: 0,
  currency: 'VND', paymentMethod: 'CASH', bookingStatus: 'CONFIRMED',
};

test.skip(!origin, 'Requires a running frontend. The test supplies mocked API responses.');

test.beforeEach(async ({ page }) => {
  const accessToken = ['e30', Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })).toString('base64url'), 'fixture'].join('.');
  await page.addInitScript((token) => {
    localStorage.setItem('alobo.auth', JSON.stringify({ accessToken: token }));
    localStorage.setItem('i18nextLng', 'vi');
  }, accessToken);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { data: user } }));
});

test('booking workspace adapts to six widths and supports filters, paging and detail', async ({ page }) => {
  await page.route('**/api/branches/my-branches', (route) =>
    route.fulfill({ json: { data: [{ id: branchId, name: branchName, ownerId: 'owner' }] } }),
  );
  await page.route(new RegExp(`/api/branches/${branchId}/bookings(?:\\?|$)`), (route) => {
    const params = new URL(route.request().url()).searchParams;
    const pageNumber = Number(params.get('page'));
    const pageSize = Number(params.get('pageSize'));
    const totalRecords = 21;
    const totalPages = Math.ceil(totalRecords / pageSize);
    return route.fulfill({ json: { data: {
      items: [booking], pageNumber, pageSize, totalRecords, totalPages,
      hasPreviousPage: pageNumber > 1, hasNextPage: pageNumber < totalPages,
      summary: { totalBookings: totalRecords, totalAmount: 1_680_000, revenueAmount: 0 },
    } } });
  });
  await page.route(`**/api/branches/${branchId}/bookings/${bookingId}`, (route) => route.fulfill({
    json: { data: { ...booking, slots: [slot, { ...slot, bookingDetailId: 'slot-b', courtName: 'Sân ngoài kỳ', bookingDate: '2026-12-02' }] } },
  }));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/bookings?branchId=${branchId}&date=2026-12-01`);
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader').nth(2)).toHaveText('Chi nhánh');
  await expect(table.getByRole('cell', { name: branchName })).toBeVisible();
  await expect(table.getByRole('cell', { name: /^0\s*₫$/ })).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Đã xác nhận' })).toBeVisible();
  const tableRegion = page.getByRole('region', { name: 'Danh sách đặt sân' });

  for (const width of [375, 768, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('button', { name: bookingCode })).toBeVisible();
    if (width <= 768) {
      await expect(table).toBeHidden();
      await expect(page.getByRole('button', { name: 'Bộ lọc', exact: true })).toBeVisible();
    } else {
      await expect(table).toBeVisible();
      if (width >= 1440) {
        expect(await tableRegion.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
          await tableRegion.evaluate((element) => element.clientWidth),
        );
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }

  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  await expect(page.getByText('30/11/2026 – 06/12/2026')).toBeVisible();
  await page.getByRole('button', { name: 'Kỳ sau' }).click();
  await expect(page.getByText('07/12/2026 – 13/12/2026')).toBeVisible();
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  await expect(page.getByText('01/12/2026 – 31/12/2026')).toBeVisible();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('combobox', { name: 'Số dòng mỗi trang:' }).click();
  await page.getByRole('option', { name: '10', exact: true }).click();
  await expect(page).toHaveURL(/pageSize=10/);
  await expect(page).not.toHaveURL(/page=2/);

  await page.setViewportSize({ width: 375, height: 900 });
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Bộ lọc đặt sân' });
  await filters.getByLabel('Trạng thái').selectOption('CONFIRMED');
  await filters.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(page).toHaveURL(/status=CONFIRMED/);
  await expect(page).not.toHaveURL(/page=2/);
  await page.getByRole('button', { name: bookingCode }).click();
  const detail = page.getByRole('dialog', { name: 'Chi tiết đặt sân' });
  await expect(detail.getByText('Sân kiểm thử, Sân ngoài kỳ', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(detail).toBeHidden();
  await expect(page.getByRole('button', { name: bookingCode })).toBeFocused();
});

test('branch changes clear previous rows and handle loading, retry and empty results', async ({ page }) => {
  const otherBranch = { id: 'e6f8828d-377a-4db1-afe7-ac41dad2048b', name: 'Chi nhánh thứ hai', ownerId: 'owner' };
  const requestedBranchIds: string[] = [];
  let failOtherBranch = true;
  let releaseResponse = () => {};
  const pendingResponse = new Promise<void>((resolve) => { releaseResponse = resolve; });

  await page.route('**/api/branches/my-branches', (route) => route.fulfill({
    json: { data: [{ id: branchId, name: branchName, ownerId: 'owner' }, otherBranch] },
  }));
  await page.route(/\/api\/branches\/[^/]+\/bookings(?:\?|$)/, async (route) => {
    const url = new URL(route.request().url());
    const requested = url.pathname.split('/').at(-2) ?? '';
    requestedBranchIds.push(requested);
    const isOtherBranch = requested === otherBranch.id;
    if (isOtherBranch) {
      await pendingResponse;
      if (failOtherBranch) return route.fulfill({ status: 500, json: { message: 'Fixture server error' } });
    }
    return route.fulfill({ json: { data: {
      items: isOtherBranch ? [] : [booking], pageNumber: 1, pageSize: 20,
      totalRecords: isOtherBranch ? 0 : 1, totalPages: isOtherBranch ? 0 : 1,
      hasPreviousPage: false, hasNextPage: false,
      summary: { totalBookings: isOtherBranch ? 0 : 1, totalAmount: isOtherBranch ? 0 : 80_000, revenueAmount: 0 },
    } } });
  });

  await page.goto(`${origin}/bookings?branchId=forbidden&date=2026-12-01`);
  await expect(page.getByRole('alert')).toHaveText('Bạn không có quyền truy cập chi nhánh trong đường dẫn.');
  expect(requestedBranchIds).toEqual([]);

  const selector = page.getByRole('combobox', { name: 'Chi nhánh', exact: true });
  await selector.click();
  await page.getByRole('option', { name: branchName }).click();
  await expect(page.getByRole('button', { name: bookingCode })).toBeVisible();

  await selector.click();
  await page.getByRole('option', { name: otherBranch.name }).click();
  try {
    await expect(page.getByRole('button', { name: bookingCode })).toBeHidden();
    await expect(page.getByText('Đang tải đặt sân…')).toBeVisible();
  } finally {
    releaseResponse();
  }
  await expect(page.getByRole('alert')).toContainText('Không thể tải dữ liệu.');
  failOtherBranch = false;
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText('Không có đặt sân trong kỳ đã chọn.')).toBeVisible();
  expect(requestedBranchIds.at(-1)).toBe(otherBranch.id);
});
