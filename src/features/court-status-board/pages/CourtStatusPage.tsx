import { useSearchParams } from 'react-router';
import React, { useCallback, useMemo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/lib/toast';
import { SchedulerService } from '../services/scheduler.service';
import { useCourtStatus } from '../hooks/useCourtStatus';
import { useCourtStatusFilters } from '../hooks/useCourtStatusFilters';
import { useCourtStatusSocket } from '../hooks/useCourtStatusSocket';
import { useCourtStatusStore } from '../store/court-status.store';
import { useMyBranches } from '@/hooks/branches/useMyBranches';
import { CourtStatusFilters } from '../components/CourtStatusFilters';
import { LegendBar } from '../components/LegendBar';
import {
  CourtScheduleBoard,
  type CourtScheduleBoardCourt,
  type CourtScheduleBoardBooking,
} from '@/features/court-status/components/CourtScheduleBoard';
import { SelectedScheduleSummary } from '@/features/court-status/components/SelectedScheduleSummary';
import { CourtSelectionStatus } from '@/features/court-status/components/CourtSelectionStatus';
import { useRealtimeCourtSelection } from '@/features/court-status/hooks/useRealtimeCourtSelection';
import { BookingDetailDrawer } from '../components/BookingDetailDrawer';
import { CreateBookingDialog } from '@/features/bookings/components/CreateBookingDialog';
import { EditBookingDialog } from '../components/EditBookingDialog';
import type { MultiCourtBookingSelection } from '@/features/bookings/types/booking.types';
import { CourtStatusBoardSkeleton } from '../components/CourtStatusBoardSkeleton';
import { ErrorState } from '../components/ErrorState';
import { EmptyState } from '../components/EmptyState';
import type { BookingItem } from '../types/booking';
import { WorkspaceHeader } from '@/components/layout/WorkspaceHeader';
import { formatBookingDateToApi, formatTimeToApi } from '@/features/bookings/utils/booking.mapper';
import { useAuthorization } from '@/features/auth/authorization';
import { PERMISSIONS as P } from '@/shared/constants/permissions';

export const CourtStatusPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedBookingId = searchParams.get('bookingId') ?? undefined;
  const { hasPermission, hasAllPermissions } = useAuthorization();
  const canCreate = hasPermission(P.BOOKING_CREATE);
  const canUpdate = hasPermission(P.BOOKING_UPDATE);
  const canUpdateStatus = hasPermission(P.BOOKING_STATUS_UPDATE);
  const canCancel = hasAllPermissions([P.BOOKING_CANCEL, P.BOOKING_STATUS_UPDATE]);

  // Branch list from backend API
  const {
    data: myBranches = [],
    isLoading: isBranchesLoading,
    isError: isBranchesError,
    error: branchesError,
    refetch: refetchBranches,
  } = useMyBranches();

  // Filters hook
  const {
    selectedDate,
    selectedBranch,
    selectedCourtGroup,
    slotInterval,
    filterParams,
    handleDateChange,
    handleBranchChange,
    handleGroupChange,
    handleIntervalChange,
  } = useCourtStatusFilters();

  // Auto-select branch logic
  useEffect(() => {
    if (myBranches.length === 0) return;
    const requestedBranch = searchParams.get('branchId');
    if (myBranches.some((branch) => branch.id === requestedBranch)) return;

    const branchExists = myBranches.some((b) => b.id === selectedBranch);
    if (!selectedBranch || !branchExists) {
      handleBranchChange(myBranches[0]!.id);
    }
  }, [myBranches, selectedBranch, handleBranchChange, searchParams]);

  // Server state query & mutations
  const {
    courts,
    bookings,
    groups = [],
    openTime,
    closeTime,
    isLoading,
    isError,
    error,
    refetch,
    updateBooking,
    isUpdating,
    checkIn,
    checkOut,
  } = useCourtStatus(filterParams);

  // Real-time socket events
  useCourtStatusSocket();

  // Zustand modal/drawer store
  const zoomLevel = useCourtStatusStore((s) => s.zoomLevel);
  const setZoomLevel = useCourtStatusStore((s) => s.setZoomLevel);
  const selectedBooking = useCourtStatusStore((s) => s.selectedBooking);
  const editingBooking = useCourtStatusStore((s) => s.editingBooking);
  const isCreateDialogOpen = useCourtStatusStore((s) => s.isCreateDialogOpen);
  const isDetailDrawerOpen = useCourtStatusStore((s) => s.isDetailDrawerOpen);
  const createDialogDefaultValues = useCourtStatusStore((s) => s.createDialogDefaultValues);

  const openCreateDialog = useCourtStatusStore((s) => s.openCreateDialog);
  const closeCreateDialog = useCourtStatusStore((s) => s.closeCreateDialog);
  const openEditDialog = useCourtStatusStore((s) => s.openEditDialog);
  const openDetailDrawer = useCourtStatusStore((s) => s.openDetailDrawer);
  const closeDetailDrawer = useCourtStatusStore((s) => s.closeDetailDrawer);
  const closeBookingDetails = () => {
    closeDetailDrawer();
    if (linkedBookingId) {
      const next = new URLSearchParams(searchParams);
      next.delete('bookingId');
      setSearchParams(next, { replace: true });
    }
  };

  const isPastDate = useMemo(() => SchedulerService.isPastDate(selectedDate), [selectedDate]);
  const filteredCourts = useMemo(() => {
    if (!selectedCourtGroup || selectedCourtGroup === 'all') return courts;
    return courts.filter((court) => court.courtGroupId === selectedCourtGroup);
  }, [courts, selectedCourtGroup]);

  // Board adapters
  const boardCourts = useMemo<CourtScheduleBoardCourt[]>(() => {
    return filteredCourts.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.isActive ? 'active' : 'inactive',
      pricePerHour: c.pricePerHour,
    }));
  }, [filteredCourts]);

  const boardBookings = useMemo<CourtScheduleBoardBooking[]>(() => {
    return bookings.map((b) => ({
      id: b.id,
      courtId: b.courtId,
      courtName: b.courtName,
      customerName: b.customerName,
      phoneNumber: b.phoneNumber,
      bookingDate: b.date || selectedDate,
      startTime: b.startTime,
      endTime: b.endTime,
      bookingType: b.bookingType,
      bookingStatus: b.bookingStatus,
      paymentStatus: b.paymentStatus,
      color: b.color,
      notes: b.notes,
      checkedIn: b.checkedIn,
      checkedOut: b.checkedOut,
    }));
  }, [bookings, selectedDate]);

  const refreshBookings = useCallback(() => { void refetch(); }, [refetch]);
  const realtime = useRealtimeCourtSelection(selectedBranch, selectedDate, boardCourts, refreshBookings, 60, canCreate);
  const { normalizedRanges, totalDurationHours, totalCourtCount, removeRange, removeCourt, clearSelection } = realtime;
  const { holdId, ownerSessionId } = realtime;
  const [dialogHoldId, setDialogHoldId] = useState<string | null>(null);
  const hasSelection = normalizedRanges.length > 0;
  const handleToggleSlot = (court: CourtScheduleBoardCourt, slotTime: string) => {
    realtime.toggleSlot(court.id, slotTime);
  };

  const handleOpenCreateBooking = useCallback(
    (initial?: {
      branchId?: string;
      courtId?: string;
      courtName?: string;
      date?: string;
      bookingDate?: string;
      startTime?: string;
      endTime?: string;
    }) => {
      const targetDate = initial?.bookingDate ?? initial?.date ?? selectedDate;
      if (SchedulerService.isPastDate(targetDate)) {
        toast.error(
          t('courtStatus.pastDateAlert', 'Cannot create bookings for past dates.'),
          'Không thể đặt lịch cho các ngày trong quá khứ.',
        );
        return;
      }
      setDialogHoldId(holdId ?? null);
      openCreateDialog({
        branchId: initial?.branchId ?? selectedBranch,
        date: targetDate,
        bookingDate: targetDate,
        ...initial,
      });
    },
    [openCreateDialog, selectedDate, selectedBranch, holdId, t],
  );

  const [requestedCancelId, setRequestedCancelId] = useState<string | null>(null);
  const handleCancelBooking = (booking: CourtScheduleBoardBooking) => {
    const found = bookings.find((item) => item.id === booking.id);
    if (!found) return;
    setRequestedCancelId(found.id);
    openDetailDrawer(found);
  };

  const handleCheckIn = useCallback(
    async (booking: CourtScheduleBoardBooking | BookingItem) => {
      await checkIn(booking.id);
    },
    [checkIn],
  );

  const handleCheckOut = useCallback(
    async (booking: CourtScheduleBoardBooking | BookingItem) => {
      await checkOut(booking.id);
    },
    [checkOut],
  );

  const handleCreateInvoice = useCallback((booking: CourtScheduleBoardBooking | BookingItem) => {
    alert(`Tạo hóa đơn cho lịch đặt ${booking.customerName}`);
  }, []);

  const handleSubmitBooking = useCallback(
    async (payload: Partial<BookingItem>) => {
      if (payload.id) {
        await updateBooking({ id: payload.id, data: payload });
      }
    },
    [updateBooking],
  );

  // Multi-court booking selection mapped losslessly to CreateBookingDialog
  const createSelection = useMemo<MultiCourtBookingSelection | null>(() => {
    if (normalizedRanges.length > 0 && selectedBranch) {
      const primaryRange = normalizedRanges[0]!;
      const courtsMap = new Map<string, string>();
      for (const r of normalizedRanges) {
        courtsMap.set(r.courtId, r.courtName);
      }
      const selectedCourtsList = Array.from(courtsMap.entries()).map(([courtId, courtName]) => ({
        courtId,
        courtName,
      }));

      return {
        branchId: selectedBranch,
        selectionHoldId: holdId ?? undefined,
        ownerSessionId,
        bookingDate: formatBookingDateToApi(selectedDate),
        startTime: formatTimeToApi(primaryRange.startTime),
        endTime: formatTimeToApi(primaryRange.endTime),
        courts: selectedCourtsList,
        details: normalizedRanges.map((range) => ({
          courtId: range.courtId,
          courtName: range.courtName,
          bookingDate: formatBookingDateToApi(range.bookingDate),
          startTime: formatTimeToApi(range.startTime),
          endTime: formatTimeToApi(range.endTime),
        })),
      };
    }

    // Fallback if dialog opened without slot selection (e.g. from event button or empty state)
    const defaults = createDialogDefaultValues;
    const court = courts.find((item) => item.id === defaults?.courtId) ?? courts[0];
    const fallbackCourts = court ? [{ courtId: court.id, courtName: court.name }] : [];
    if (!selectedBranch || fallbackCourts.length === 0) return null;
    return {
      branchId: selectedBranch,
      bookingDate: defaults?.bookingDate ?? defaults?.date ?? selectedDate,
      startTime: defaults?.startTime ? formatTimeToApi(defaults.startTime) : '08:00:00',
      endTime: defaults?.endTime ? formatTimeToApi(defaults.endTime) : '09:00:00',
      courts: fallbackCourts,
    };
  }, [normalizedRanges, holdId, ownerSessionId, selectedBranch, selectedDate, createDialogDefaultValues, courts]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#0d6838] text-white">
      <WorkspaceHeader />

      {/* Filter Section */}
      <section aria-label="Bộ lọc trạng thái sân" className="border-b border-white/10 bg-[#0d6838]">
        <CourtStatusFilters
          branches={myBranches}
          groups={groups}
          selectedBranch={selectedBranch}
          selectedGroup={selectedCourtGroup}
          selectedDate={selectedDate}
          slotInterval={slotInterval}
          isLoading={isLoading}
          isBranchesLoading={isBranchesLoading}
          isBranchesError={isBranchesError}
          onRetryBranches={() => void refetchBranches()}
          onBranchChange={handleBranchChange}
          onGroupChange={handleGroupChange}
          onDateChange={handleDateChange}
          onIntervalChange={handleIntervalChange}
          onRefresh={() => refetch()}
        />
      </section>

      {/* Legend Section */}
      <section
        aria-label="Chú thích màu trạng thái"
        className="border-b border-white/10 bg-[#0b5129]/90"
      >
        <LegendBar />
      </section>

      {/* Main Content Area */}
      <main className="relative flex h-full w-full flex-1 flex-col overflow-hidden bg-white">
        {isBranchesLoading || (isLoading && Boolean(selectedBranch)) ? (
          <CourtStatusBoardSkeleton />
        ) : isBranchesError ? (
          <div className="p-6">
            <ErrorState
              title={t('courtStatus.filters.branchLoadError', 'Failed to load branches')}
              message={
                branchesError?.message ||
                t('courtStatus.branchLoadErrorDesc', 'Unable to retrieve your branch list.')
              }
              onRetry={() => void refetchBranches()}
            />
          </div>
        ) : myBranches.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={t('courtStatus.noBranches', 'No branches available')}
              description={t(
                'courtStatus.noBranchesDesc',
                'No branches found for your account. Please contact the administrator.',
              )}
              date={selectedDate}
            />
          </div>
        ) : isError ? (
          <div className="p-6">
            <ErrorState
              title={t('courtStatus.error.title', 'Failed to load court schedule')}
              message={(error as Error)?.message || t('courtStatus.error.tryAgain', 'Try Again')}
              onRetry={() => refetch()}
            />
          </div>
        ) : courts.length === 0 ? (
          <div className="p-6">
            <EmptyState
              date={selectedDate}
              onCreateBooking={
                isPastDate || !canCreate
                  ? undefined
                  : () => handleOpenCreateBooking({ date: selectedDate })
              }
            />
          </div>
        ) : (
          <div className="flex h-full w-full flex-1 flex-col overflow-hidden pb-16">
            <CourtScheduleBoard
              courts={boardCourts}
              bookings={boardBookings}
              selectedDate={selectedDate}
              openTime={openTime}
              closeTime={closeTime}
              slotInterval={slotInterval}
              zoomLevel={zoomLevel}
              onZoomChange={setZoomLevel}
              getRealtimeState={realtime.getState}
              branchToday={realtime.branchToday}
              selectionReady={realtime.ready && canCreate}
              onToggleSlot={canCreate ? handleToggleSlot : () => undefined}
              onSelectBooking={(b) => {
                const found = bookings.find((item) => item.id === b.id);
                if (found) openDetailDrawer(found);
              }}
              onEditBooking={
                canUpdate
                  ? (b) => {
                      const found = bookings.find((item) => item.id === b.id);
                      if (found) openEditDialog(found);
                    }
                  : undefined
              }
              onCheckIn={canUpdateStatus ? handleCheckIn : undefined}
              onCheckOut={canUpdateStatus ? handleCheckOut : undefined}
              onCreateInvoice={hasPermission(P.PAYMENT_CREATE) ? handleCreateInvoice : undefined}
              onCancelBooking={canCancel ? handleCancelBooking : undefined}
            />

            <CourtSelectionStatus connected={realtime.connected} remaining={realtime.remaining} />
            {/* Selected Schedule Summary Bar */}
            {canCreate && hasSelection && (
              <SelectedScheduleSummary
                ranges={normalizedRanges}
                totalDurationHours={totalDurationHours}
                totalCourtCount={totalCourtCount}
                disabled={realtime.busy}
                onRemoveRange={removeRange}
                onClearAll={clearSelection}
                onConfirm={() => {
                  if (!holdId) return;
                  setDialogHoldId(holdId);
                  openCreateDialog();
                }}
                confirmLabel={t('courtStatus.bottom.book', 'Đặt lịch')}
              />
            )}
          </div>
        )}
      </main>

      {/* Booking Detail Drawer (Sheet) */}
      <BookingDetailDrawer
        key={linkedBookingId ?? selectedBooking?.id}
        bookingId={linkedBookingId ?? selectedBooking?.id}
        booking={linkedBookingId ? undefined : selectedBooking}
        isOpen={Boolean(linkedBookingId) || isDetailDrawerOpen}
        requestedCancelId={requestedCancelId}
        onDismissCancelRequest={() => setRequestedCancelId(null)}
        onClose={() => {
          setRequestedCancelId(null);
          closeBookingDetails();
        }}
        onEdit={(b) => {
          closeBookingDetails();
          openEditDialog(b);
        }}
        onCheckIn={handleCheckIn}
        courts={courts.filter((court) => court.isActive)}
      />

      {/* Create / Edit Booking Modal Dialog */}
      {editingBooking && canUpdate ? (
        <EditBookingDialog
          isOpen={isCreateDialogOpen}
          onClose={closeCreateDialog}
          courts={courts}
          branchId={selectedBranch}
          editingBooking={editingBooking}
          onSubmitBooking={handleSubmitBooking}
          isLoading={isUpdating}
        />
      ) : canCreate && !editingBooking ? (
        <CreateBookingDialog
          isOpen={isCreateDialogOpen}
          onClose={() => {
            setDialogHoldId(null);
            closeCreateDialog();
          }}
          mode="ADMIN"
          selection={dialogHoldId && dialogHoldId !== holdId ? null : createSelection}
          onRemoveCourt={removeCourt}
          onBookingCreated={() => {
            void refetch();
          }}
        />
      ) : null}
    </div>
  );
};

export default CourtStatusPage;
