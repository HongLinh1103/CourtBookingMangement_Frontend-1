import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { BookingDetailDto } from '@/features/bookings/types/booking.types';
import { BOOKING_QUERY_KEYS } from '@/features/bookings/api/booking.query';
import { toast } from '@/lib/toast';
import { request } from '@/lib/axios';
import { formatTimeToApi } from '@/features/bookings/utils/booking.mapper';

type Slot = NonNullable<BookingDetailDto['details']>[number];
type Court = { id: string; name: string };
const inputClass = 'mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm';

export function CashBookingScheduleDialog({ booking, selectedSlot, courts, onClose, onSave }: {
  booking: BookingDetailDto;
  selectedSlot: Slot;
  courts: Court[];
  onClose: () => void;
  onSave: () => void;
}) {
  const queryClient = useQueryClient();
  const slots = booking.details ?? [];
  const [customerName, setCustomerName] = useState(booking.customerName);
  const [phoneNumber, setPhoneNumber] = useState(booking.phoneNumber);
  const [slot, setSlot] = useState(selectedSlot);
  const [courtId, setCourtId] = useState(selectedSlot.courtId);
  const [start, setStart] = useState(selectedSlot.startTime.slice(0, 5));
  const [end, setEnd] = useState(selectedSlot.endTime.slice(0, 5));
  const save = useMutation({
    mutationFn: () => request<boolean>({
      url: `/bookings/${booking.bookingId}/cash-schedule`,
      method: 'PUT',
      data: {
        customerName: customerName.trim(),
        phoneNumber: phoneNumber.trim(),
        detailId: slot.bookingDetailId,
        courtId,
        startTime: formatTimeToApi(start),
        endTime: formatTimeToApi(end),
      },
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.courtStatus });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.all });
      toast.success('Cập nhật lịch đặt sân thành công');
      onSave();
    },
    retry: false,
  });

  const canSave = Boolean(customerName.trim() && phoneNumber.trim() && start && end > start);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSave && !save.isPending) save.mutate();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent closeDisabled={save.isPending}>
        <DialogHeader>
          <DialogTitle>Chỉnh sửa lịch đặt sân</DialogTitle>
          <DialogDescription>{booking.customerName} · {booking.bookingCode}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Tên khách hàng
              <input type="text" required maxLength={100} className={inputClass} value={customerName}
                disabled={save.isPending} onChange={(event) => setCustomerName(event.target.value)} />
            </label>
            <label className="text-sm font-medium">
              Số điện thoại
              <input type="tel" required maxLength={20} className={inputClass} value={phoneNumber}
                disabled={save.isPending} onChange={(event) => setPhoneNumber(event.target.value)} />
            </label>
          </div>
          {slots.length > 1 && (
            <label className="block text-sm font-medium">
              Khung giờ cần sửa
              <select className={inputClass} disabled={save.isPending} value={slot.bookingDetailId} onChange={(event) => {
                const next = slots.find((item) => item.bookingDetailId === event.target.value);
                if (!next) return;
                setSlot(next);
                setCourtId(next.courtId);
                setStart(next.startTime.slice(0, 5));
                setEnd(next.endTime.slice(0, 5));
                save.reset();
              }}>
                {slots.map((item) => (
                  <option key={item.bookingDetailId} value={item.bookingDetailId}>
                    {item.courtName} · {item.bookingDate} · {item.startTime.slice(0, 5)}–{item.endTime.slice(0, 5)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-sm font-medium">
            Sân
            <select className={inputClass} value={courtId} disabled={save.isPending} onChange={(event) => setCourtId(event.target.value)}>
              {!courts.some((court) => court.id === slot.courtId) && <option value={slot.courtId}>{slot.courtName}</option>}
              {courts.map((court) => <option key={court.id} value={court.id}>{court.name}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium">
              Giờ bắt đầu
              <input type="time" required className={inputClass} value={start} disabled={save.isPending} onChange={(event) => setStart(event.target.value)} />
            </label>
            <label className="text-sm font-medium">
              Giờ kết thúc
              <input type="time" required className={inputClass} value={end} disabled={save.isPending} onChange={(event) => setEnd(event.target.value)} />
            </label>
          </div>
          {start && end && end <= start && <p role="alert" className="text-sm text-red-700">Giờ kết thúc phải sau giờ bắt đầu.</p>}
          {save.isError && <p role="alert" className="text-sm text-red-700">{save.error.message || 'Không thể cập nhật lịch đặt sân.'}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Đóng</Button>
            <Button type="submit" loading={save.isPending} disabled={save.isPending || !canSave}>Lưu thay đổi</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
