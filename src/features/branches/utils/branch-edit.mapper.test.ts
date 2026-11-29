import { expect, it } from 'vitest';
import type { BranchDetailDto } from '../types/branch-detail.types';
import { toBranchEditForm, toBranchUpdateRequest } from './branch-edit.mapper';

it('preloads the API detail and preserves existing values when only the branch name is edited', () => {
  const branch: BranchDetailDto = {
    id: 'branch-id',
    name: 'Original branch',
    description: 'Description',
    address: '123 Main Street',
    city: 'Other City',
    district: 'Other District',
    phoneNumber: '0900000000',
    latitude: 0,
    longitude: null,
    isActive: false,
    timeZone: 'Asia/Bangkok',
    supportsInstantBooking: false,
    branchAmenities: [{ id: 'amenity-id', name: 'Parking' }],
    images: [{ imageUrl: 'https://example.test/a.jpg', sortOrder: 4 }],
    operatingHours: [{ openTime: '06:00:05', closeTime: '21:00:30', isClosed: false }],
    courts: [{ courtNumber: 7, name: 'Court 7', isActive: false }],
    branchPricings: [{ pricingType: 'PEAK', startTime: '17:00:00', endTime: '20:00:00', pricePerHour: 180000 }],
  };

  const form = toBranchEditForm(branch);
  expect(form).toMatchObject({
    branchName: 'Original branch', phone: '0900000000', city: 'Other City',
    district: 'Other District', openTime: '06:00', closeTime: '21:00',
    amenityIds: ['amenity-id'], courts: [{ id: '7', name: 'Court 7', status: 'maintenance' }],
  });

  expect(toBranchUpdateRequest({ ...form, branchName: 'Updated branch' }, branch)).toMatchObject({
    name: 'Updated branch', phoneNumber: branch.phoneNumber,
    latitude: 0, longitude: null, timeZone: 'Asia/Bangkok', supportsInstantBooking: false,
    operatingHours: branch.operatingHours, courts: branch.courts,
    images: branch.images, branchPricings: branch.branchPricings,
  });
});
