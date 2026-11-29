import { DEFAULT_CLOSE_TIME, DEFAULT_OPEN_TIME } from '@/lib/branch-hours';
import type { Branch, CreateBranchInput } from '@/types/branch';
import type { BranchDetailDto, UpdateBranchRequest } from '../types/branch-detail.types';
import { formatTimeRange, formatTimeSpan, mapPricingTypeLabel, normalizeBranchImages } from './branch-detail.mapper';

export const toBranchEditForm = (branch: BranchDetailDto): Branch => {
  const hours = branch.operatingHours?.[0];
  const courts = branch.courts ?? [];
  return {
    id: branch.id,
    branchName: branch.name,
    slug: '',
    phone: branch.phoneNumber,
    description: branch.description ?? '',
    city: branch.city,
    district: branch.district,
    address: branch.address,
    latitude: branch.latitude ?? undefined,
    longitude: branch.longitude ?? undefined,
    openTime: hours ? formatTimeSpan(hours.openTime) : DEFAULT_OPEN_TIME,
    closeTime: hours ? formatTimeSpan(hours.closeTime) : DEFAULT_CLOSE_TIME,
    amenityIds: branch.amenityIds ?? branch.branchAmenities?.map(({ id }) => id) ?? [],
    images: normalizeBranchImages(branch.images).sort((a, b) => a.sortOrder - b.sortOrder).map(({ imageUrl }) => imageUrl),
    pricing: (branch.branchPricings ?? []).map((rate, index) => ({
      id: `existing-rate-${index}`,
      name: mapPricingTypeLabel(rate.pricingType),
      timeRange: formatTimeRange(rate.startTime, rate.endTime),
      pricePerHour: rate.pricePerHour,
    })),
    courts: courts.map((court) => ({
      id: String(court.courtNumber),
      name: court.name,
      surface: 'bwf_mat',
      category: 'standard',
      status: court.isActive ? 'available' : 'maintenance',
    })),
    totalCourts: courts.length,
    status: branch.isActive ? 'active' : 'inactive',
    createdAt: branch.createdAt ?? '',
    updatedAt: branch.updatedAt ?? '',
  };
};

const clockTime = (time: string) => time.length === 5 ? `${time}:00` : time;

export const toBranchUpdateRequest = (values: CreateBranchInput, branch: BranchDetailDto): UpdateBranchRequest => {
  const initial = toBranchEditForm(branch);
  const hours = branch.operatingHours ?? [];
  const originalRates = branch.branchPricings ?? [];
  let nextCourtNumber = Math.max(0, ...(branch.courts ?? []).map(({ courtNumber }) => courtNumber)) + 1;

  return {
    name: values.branchName,
    phoneNumber: values.phone,
    description: values.description ?? '',
    city: values.city,
    district: values.district,
    address: values.address,
    latitude: Number.isFinite(values.latitude) ? values.latitude ?? null : null,
    longitude: Number.isFinite(values.longitude) ? values.longitude ?? null : null,
    timeZone: branch.timeZone ?? 'Asia/Ho_Chi_Minh',
    supportsInstantBooking: branch.supportsInstantBooking ?? true,
    amenityIds: values.amenityIds,
    images: values.images.length === initial.images.length &&
      values.images.every((url, index) => url === initial.images[index])
      ? normalizeBranchImages(branch.images)
      : values.images.map((imageUrl, sortOrder) => ({ imageUrl, sortOrder })),
    operatingHours: values.openTime === initial.openTime && values.closeTime === initial.closeTime
      ? hours
      : [{
          openTime: clockTime(values.openTime),
          closeTime: clockTime(values.closeTime),
          isClosed: hours[0]?.isClosed ?? false,
        }, ...hours.slice(1)],
    courts: values.courts.map((court) => ({
      courtNumber: court.id ? Number(court.id) : nextCourtNumber++,
      name: court.name,
      isActive: court.status === 'available',
    })),
    branchPricings: values.pricing.map((rate) => {
      const index = initial.pricing.findIndex(({ id }) => id === rate.id);
      const original = originalRates[index];
      if (original && rate.timeRange === initial.pricing[index]?.timeRange) {
        return { ...original, pricePerHour: rate.pricePerHour };
      }
      const [start, end] = rate.timeRange.split(/\s*[-–—]\s*/);
      return {
        pricingType: original?.pricingType ?? 'NORMAL',
        startTime: clockTime(start ?? ''),
        endTime: clockTime(end ?? ''),
        pricePerHour: rate.pricePerHour,
      };
    }),
  };
};
