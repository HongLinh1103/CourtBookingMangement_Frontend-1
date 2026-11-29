import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/axios';
import { BOOKING_QUERY_KEYS } from '@/features/bookings/api/booking.query';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { BookingDetailDto } from '@/features/bookings/types/booking.types';
import { formatCurrency } from '@/features/bookings/utils/booking.mapper';
import {
  Banknote,
  CheckCircle2,
  Receipt,
  User,
  Phone,
  Copy,
  Check,
  MapPin,
} from 'lucide-react';
import { toast } from '@/lib/toast';

export interface BookingPaymentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: BookingDetailDto;
  onPaymentSuccess?: () => void;
}

export const BookingPaymentDialog: React.FC<BookingPaymentDialogProps> = ({
  isOpen,
  onClose,
  booking,
  onPaymentSuccess,
}) => {
  const { t } = useTranslation();

  const totalAmount = booking.totalAmount ?? 0;
  const paidAmount = booking.paidAmount ?? 0;
  const remainingAmount =
    booking.remainingAmount ?? Math.max(0, totalAmount - paidAmount);

  const [cashTendered, setCashTendered] = useState('');
  const [note, setNote] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);

  const queryClient = useQueryClient();
  const counterPath = `/bookings/${booking.bookingId}/counter-payment`;
  const collect = useMutation({
    mutationFn: () => request<boolean>({
      url: counterPath,
      method: 'POST',
      data: {
        method: 'CASH',
        amountDue: remainingAmount,
        cashTendered: Number(cashTendered),
        note: note.trim() || null,
      },
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_KEYS.courtStatus });
      toast.success(t('courtStatus.payment.successTitle', 'Thu tiền thành công!'));
      onPaymentSuccess?.();
      onClose();
    },
    retry: false,
  });
  const isSubmitting = collect.isPending;
  const change = Math.max(0, Number(cashTendered) - remainingAmount);
  const canCollect = remainingAmount > 0
    && Number.isSafeInteger(Number(cashTendered)) && Number(cashTendered) >= remainingAmount;

  const handleCopyCode = async () => {
    const code = booking.bookingCode || booking.bookingId;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      toast.success('Đã sao chép mã đặt sân');
    } catch {
      toast.error('Không thể sao chép');
    }
  };


  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-lg p-0 overflow-hidden sm:rounded-2xl border-slate-200">
        {/* Header with visual accent */}
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 p-5 text-white">
          <DialogHeader className="text-left space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex size-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-md text-white shadow-inner">
                  <Receipt className="size-5" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-white tracking-tight">
                    {t('courtStatus.payment.title', 'Thu tiền đặt sân')}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-blue-100">
                    Ghi nhận thu tiền mặt tại quầy
                  </DialogDescription>
                </div>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* Content body */}
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4 text-xs">
          {/* Customer & Booking Code Card */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold text-[11px]">
                  <User className="size-3.5" />
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-medium">Khách hàng</div>
                  <div className="font-bold text-slate-900 text-xs">
                    {booking.customerName || t('common.guest', 'Khách vãng lai')}
                  </div>
                </div>
              </div>

              {booking.phoneNumber && (
                <a
                  href={`tel:${booking.phoneNumber}`}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 transition-colors shadow-2xs"
                >
                  <Phone className="size-3 text-blue-500" />
                  <span>{booking.phoneNumber}</span>
                </a>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5">
                <span>Mã đặt sân:</span>
                <span className="font-mono font-bold text-slate-900">
                  {booking.bookingCode || booking.bookingId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer rounded"
                  title="Sao chép mã"
                  aria-label="Sao chép mã đặt sân"
                >
                  {copiedCode ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
              </div>

              {booking.branchName && (
                <div className="flex items-center gap-1 text-slate-600">
                  <MapPin className="size-3 text-emerald-600" />
                  <span className="font-medium">{booking.branchName}</span>
                </div>
              )}
            </div>
          </div>

          {/* Amount Balance Overview Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between text-slate-600">
              <span className="text-xs">Tổng chi phí đặt sân:</span>
              <span className="text-xs font-semibold text-slate-900">
                {formatCurrency(totalAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span className="text-xs">Đã thanh toán trước:</span>
              <span className="text-xs font-semibold text-emerald-600">
                {formatCurrency(paidAmount)}
              </span>
            </div>

            <div className="border-t border-dashed border-slate-200 pt-2.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800">Số tiền còn lại phải thu:</span>
                <div className="text-[10px] text-slate-400">Khoản cần thu để thanh toán đủ</div>
              </div>
              <span
                className={`text-base font-extrabold ${
                  remainingAmount > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(remainingAmount)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-800">Phương thức thanh toán</p>
            <div className="flex items-center gap-3 rounded-xl border border-emerald-600 bg-emerald-50/70 p-3 text-emerald-900">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Banknote className="size-4.5" aria-hidden="true" />
              </span>
              <div>
                <div className="text-xs font-bold">Tiền mặt</div>
                <div className="text-[10px] text-slate-500">Thu tại quầy</div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block font-semibold text-slate-800">
              Tiền phải thu
              <input readOnly value={formatCurrency(remainingAmount)} className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold" />
            </label>
            <label className="block font-semibold text-slate-800">
              Tiền khách đưa
              <input type="number" min="0" step="1" inputMode="numeric" value={cashTendered}
                disabled={isSubmitting} onChange={(event) => setCashTendered(event.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <div className="flex flex-wrap gap-2">
              {[...new Set([remainingAmount, 100000, 200000, 500000])].filter((value) => value >= remainingAmount).map((value) => (
                <Button key={value} type="button" variant="outline" size="sm" disabled={isSubmitting}
                  onClick={() => setCashTendered(String(value))}>{formatCurrency(value)}</Button>
              ))}
            </div>
            {cashTendered && Number(cashTendered) < remainingAmount && (
              <p className="text-red-700">Tiền khách đưa chưa đủ.</p>
            )}
            {change > 0 && (
              <div role="status" className="flex justify-between rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-900">
                <span>Tiền thối khách</span><span>{formatCurrency(change)}</span>
              </div>
            )}
          </div>
          {collect.isError && <p role="alert" className="text-red-700">{collect.error.message || 'Không thể ghi nhận thanh toán.'}</p>}

          {/* Note Input */}
          <div className="space-y-1.5">
            <label htmlFor="pay-note-input" className="text-xs font-semibold text-slate-700">
              Ghi chú thanh toán (tùy chọn)
            </label>
            <input
              id="pay-note-input"
              type="text"
              placeholder="VD: Thu tiền mặt tại ca trực sáng..."
              maxLength={500}
              disabled={isSubmitting}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        {/* Dialog Footer with primary action */}
        <DialogFooter className="border-t border-slate-200/80 bg-slate-50/80 px-5 py-3.5 flex flex-row items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="cursor-pointer text-xs font-semibold min-h-[38px] px-4"
          >
            {t('common.cancel', 'Hủy bỏ')}
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => { if (canCollect && !isSubmitting) collect.mutate(); }}
            disabled={isSubmitting || !canCollect}
            className="cursor-pointer gap-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white min-h-[38px] px-5 shadow-xs transition-all"
          >
            <CheckCircle2 className="size-4" />
            <span>Xác nhận thu {formatCurrency(remainingAmount)}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BookingPaymentDialog;
