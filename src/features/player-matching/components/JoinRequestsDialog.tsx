import { useRef, useState } from 'react';
import { CalendarDays, Clock3, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatBookingTime } from '@/features/bookings/utils/booking.mapper';
import dayjs from '@/lib/dayjs';
import { toast } from '@/lib/toast';
import type { HostedPlayerMatch, PlayerMatchJoinRequest } from '../types/player-matching.types';
import {
  useApproveJoinRequest,
  usePlayerMatchJoinRequests,
  useRejectJoinRequest,
} from '../hooks/usePlayerMatching';

interface JoinRequestsDialogProps {
  match:
    | Pick<
        HostedPlayerMatch,
        'id' | 'title' | 'branchName' | 'courtName' | 'matchDate' | 'startTime' | 'endTime'
      > & { status?: string }
    | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RequestCard = ({
  request,
  activeAction,
  error,
  roomTime,
  selected,
  disabled,
  onSelect,
  onReject,
}: {
  request: PlayerMatchJoinRequest;
  activeAction?: 'approve' | 'reject';
  error?: string;
  roomTime: string;
  selected: boolean;
  disabled: boolean;
  onSelect?: (checked: boolean) => void;
  onReject: (request: PlayerMatchJoinRequest) => void;
}) => {
  const { t, i18n } = useTranslation();
  const requestedAt = dayjs(request.requestedAt);
  const fullName = request.fullName?.trim() || t('playerMatch.joinRequests.unknownApplicant');
  const skillLabel = request.skillLevel
    ? t(`playerMatch.skill.${request.skillLevel.toLowerCase()}`, {
        defaultValue: request.skillLevel,
      })
    : null;

  return (
    <article className="border-line bg-surface rounded-xl border p-4">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {onSelect && <input type="checkbox" checked={selected} disabled={disabled} onChange={(event) => onSelect(event.target.checked)}
            aria-label={t('playerMatch.joinRequests.selectApplicant', { name: fullName })}
            className="mt-1 size-4 shrink-0 accent-emerald-700" />}
          <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-content-primary break-words font-semibold">{fullName}</h3>
            {request.phoneNumber && (
              <a href={`tel:${request.phoneNumber}`} className="text-sm font-medium text-emerald-800 hover:underline">
                {request.phoneNumber}
              </a>
            )}
          </div>

          <p className="text-content-secondary mt-1 text-xs">
            {t('playerMatch.joinRequests.requestedAt', {
              date: requestedAt.isValid()
                ? requestedAt
                    .locale(i18n.language.startsWith('vi') ? 'vi' : 'en')
                    .fromNow()
                : request.requestedAt,
            })}
          </p>
          {request.message?.trim() && (
            <div className="mt-2">
              <p className="text-content-secondary text-xs font-semibold">
                {t('playerMatch.joinRequests.applicantMessage')}
              </p>
              <p className="text-content-secondary mt-1 whitespace-pre-wrap text-sm">
                {request.message}
              </p>
            </div>
          )}
        </div>
          </div>
        <div className="shrink-0">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            aria-busy={activeAction === 'reject'}
            aria-label={t('playerMatch.joinRequests.rejectApplicant', {
              name: fullName,
            })}
            onClick={() => onReject(request)}
          >
            {activeAction === 'reject'
              ? t('playerMatch.joinRequests.rejecting')
              : t('playerMatch.joinRequests.reject')}
          </Button>
        </div>
      </div>
      <details className="mt-3 rounded-lg border border-line bg-surface-muted px-3 py-2">
        <summary className="cursor-pointer text-sm font-semibold text-emerald-800">
          {t('playerMatch.joinRequests.applicantDetails')}
        </summary>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-content-secondary">{t('playerMatch.filters.skillLevel')}</dt>
          <dd>{skillLabel ?? t('playerMatch.joinRequests.notShared')}</dd>
          <dt className="text-content-secondary">{t('playerMatch.filters.genderPreference')}</dt>
          <dd>{request.gender
            ? t(`playerMatchingProfile.gender.${request.gender.toLowerCase()}`, { defaultValue: request.gender })
            : t('playerMatch.joinRequests.notShared')}</dd>
          <dt className="text-content-secondary">{t('playerMatch.joinRequests.requestedTime')}</dt>
          <dd>{roomTime}</dd>
          <dt className="text-content-secondary">{t('playerMatch.joinRequests.preferredTime')}</dt>
          <dd>{request.preferredStartTime && request.preferredEndTime
            ? `${formatBookingTime(request.preferredStartTime)} – ${formatBookingTime(request.preferredEndTime)}`
            : t('playerMatch.joinRequests.notShared')}</dd>
        </dl>
      </details>
      {error && (
        <p role="alert" className="text-danger mt-3 text-sm">
          {error}
        </p>
      )}
    </article>
  );
};

const RequestCardSkeleton = () => (
  <div
    aria-hidden="true"
    className="border-line animate-pulse space-y-3 rounded-xl border p-4"
  >
    <div className="bg-surface-muted h-5 w-2/5 rounded" />
    <div className="bg-surface-muted h-4 w-1/4 rounded" />
    <div className="bg-surface-muted h-4 w-1/3 rounded" />
  </div>
);

export const JoinRequestsDialog = ({
  match,
  open,
  onOpenChange,
}: JoinRequestsDialogProps) => {
  const { t } = useTranslation();
  const query = usePlayerMatchJoinRequests(match?.id, 'PENDING', open);
  const approveMutation = useApproveJoinRequest();
  const rejectMutation = useRejectJoinRequest();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [approvingSelected, setApprovingSelected] = useState(false);
  const [filled, setFilled] = useState(false);
  const roomFull = filled || match?.status === "FULL";
  const canApprove = !roomFull && match?.status !== "LOCKED";
  const approveLock = useRef(false);
  const [activeActions, setActiveActions] = useState<Record<string, 'approve' | 'reject'>>({});
  const activeRequestIds = useRef(new Set<string>());
  const requestListRef = useRef<HTMLElement>(null);
  const focusListOnRejectClose = useRef(false);
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({});
  const [rejectRequest, setRejectRequest] = useState<PlayerMatchJoinRequest | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const date = match ? dayjs(match.matchDate) : null;
  const isProcessing = approvingSelected || Object.keys(activeActions).length > 0;
  const pending = query.data ?? [];
  const selected = pending.filter((request) => selectedIds.includes(request.requestId));
  const allSelected = pending.length > 0 && selected.length === pending.length;

  const processAction = async (
    action: 'approve' | 'reject',
    request: PlayerMatchJoinRequest,
    notify = true,
  ) => {
    if (!match || activeRequestIds.current.has(request.requestId)) return false;

    activeRequestIds.current.add(request.requestId);
    setActiveActions((current) => ({ ...current, [request.requestId]: action }));
    setActionErrors((current) => {
      const next = { ...current };
      delete next[request.requestId];
      return next;
    });

    try {
      const variables = {
        matchId: match.id,
        requestId: request.requestId,
        fullName: request.fullName?.trim() || t('playerMatch.joinRequests.unknownApplicant'),
      };
      let full = false;
      if (action === 'approve') {
        full = (await approveMutation.mutateAsync(variables))?.isFull === true;
      } else {
        await rejectMutation.mutateAsync(variables);
      }

      if (notify) toast.success(
        t(`playerMatch.joinRequests.${action}Success`),
        t(`playerMatch.joinRequests.${action}SuccessDescription`, {
          fullName: request.fullName?.trim() || t('playerMatch.joinRequests.unknownApplicant'),
        }),
      );
      return { full };
    } catch (error) {
      const status =
        typeof error === 'object' && error !== null && 'status' in error
          ? error.status
          : undefined;
      const serverMessage =
        typeof error === 'object' && error !== null && 'message' in error
          ? error.message
          : undefined;
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? error.code
          : undefined;
      const message =
        status === 403
          ? t('playerMatch.joinRequests.forbidden')
          : code === 'MATCH_ROOM_FULL'
            ? t('playerMatch.joinRequests.capacityConflict')
            : status === 404 || status === 409
              ? t('playerMatch.joinRequests.requestChanged')
              : typeof serverMessage === 'string' && serverMessage !== 'error.network'
                ? serverMessage
                : t('playerMatch.joinRequests.processFailed');

      if (code === 'MATCH_ROOM_FULL') {
        setFilled(true);
      }
      setActionErrors((current) => ({ ...current, [request.requestId]: message }));
      if (notify) toast.error(t('playerMatch.joinRequests.processErrorTitle'), message);
      return false;
    } finally {
      activeRequestIds.current.delete(request.requestId);
      setActiveActions((current) => {
        const next = { ...current };
        delete next[request.requestId];
        return next;
      });
    }
  };

  const approveSelected = async () => {
    if (!canApprove || approveLock.current || isProcessing || selected.length === 0) return;
    approveLock.current = true;
    setApprovingSelected(true);
    const approvedIds: string[] = [];
    try {
      const ordered = [...selected].sort((a, b) =>
        Date.parse(a.requestedAt) - Date.parse(b.requestedAt) || a.requestId.localeCompare(b.requestId),
      );
      for (const request of ordered) {
        const result = await processAction('approve', request, false);
        if (!result) break;
        approvedIds.push(request.requestId);
        if (result.full) {
          setFilled(true);
          break;
        }
      }
      setSelectedIds((current) => current.filter((id) => !approvedIds.includes(id)));
      if (approvedIds.length > 0) {
        toast.success(t('playerMatch.joinRequests.approvedCount', { count: approvedIds.length }));
      }
      requestListRef.current?.focus();
    } finally {
      approveLock.current = false;
      setApprovingSelected(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectRequest) return;
    const succeeded = await processAction('reject', rejectRequest);
    if (succeeded) {
      focusListOnRejectClose.current = true;
      setRejectDialogOpen(false);
      setRejectRequest(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && (isProcessing || approveLock.current)) return;
        if (!nextOpen) {
          setSelectedIds([]);
          setActionErrors({});
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        className="border-line bg-surface text-content-primary max-h-[90dvh] w-[calc(100%-1rem)] max-w-2xl overflow-hidden p-4 sm:p-6"
        closeDisabled={isProcessing}
        onEscapeKeyDown={(event) => {
          if (isProcessing) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (isProcessing) event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('playerMatch.joinRequests.title')}</DialogTitle>
          <DialogDescription>{t('playerMatch.joinRequests.description')}</DialogDescription>
        </DialogHeader>
        {match && (
          <section className="border-line space-y-2 border-b pb-4" aria-label={match.title}>
            <h2 className="text-content-primary font-semibold">{match.title}</h2>
            <p className="text-content-secondary flex items-center gap-2 text-sm">
              <MapPin aria-hidden="true" className="size-4 shrink-0" />
              <span>
                {match.branchName}
                {match.courtName ? ` · ${match.courtName}` : ''}
              </span>
            </p>
            <p className="text-content-secondary flex items-center gap-2 text-sm">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
              <span>
                {date?.isValid() ? date.format('DD/MM/YYYY') : match.matchDate}
                {' · '}
                <Clock3 aria-hidden="true" className="mr-1 inline size-4 align-text-bottom" />
                {formatBookingTime(match.startTime)} - {formatBookingTime(match.endTime)}
              </span>
            </p>
          </section>
        )}
        <section
          ref={requestListRef}
          tabIndex={-1}
          className="min-h-0 space-y-3 overflow-y-auto outline-none"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-content-primary text-sm font-bold">{t('playerMatch.joinRequests.pending')}</h2>
            {canApprove && pending.length > 0 && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" className="size-4 accent-emerald-700" checked={allSelected} disabled={isProcessing}
                  ref={(input) => { if (input) input.indeterminate = !allSelected && selected.length > 0; }}
                  onChange={(event) => setSelectedIds(event.target.checked ? pending.map((request) => request.requestId) : [])} />
                {t('playerMatch.joinRequests.selectAll')}
              </label>
            )}
          </div>
          {roomFull && pending.length > 0 && (
            <p role="status" className="text-sm font-semibold">
              {t('playerMatch.joinRequests.roomFilled')}
            </p>
          )}
          {query.isLoading ? (
            <div role="status" aria-label={t('playerMatch.joinRequests.loading')} className="space-y-3">
              <RequestCardSkeleton />
              <RequestCardSkeleton />
            </div>
          ) : query.isError ? (
            <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-center">
              <p role="alert" className="text-danger text-sm font-semibold">
                {t('playerMatch.joinRequests.loadError')}
              </p>
              <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                {t('playerMatch.joinRequests.retry')}
              </Button>
            </div>
          ) : query.data?.length === 0 ? (
            <div className="border-line rounded-xl border p-6 text-center">
              <p className="text-content-primary font-semibold">
                {t('playerMatch.joinRequests.noPending')}
              </p>
              <p className="text-content-secondary mt-1 text-sm">
                {t('playerMatch.joinRequests.emptyDescription')}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {query.data?.map((request) => (
                <RequestCard
                  key={request.requestId}
                  request={request}
                  roomTime={match ? `${date?.isValid() ? date.format('DD/MM/YYYY') : match.matchDate} · ${formatBookingTime(match.startTime)} – ${formatBookingTime(match.endTime)}` : '—'}
                  activeAction={activeActions[request.requestId]}
                  error={actionErrors[request.requestId]}
                  disabled={isProcessing}
                  selected={selectedIds.includes(request.requestId)}
                  onSelect={canApprove ? (checked) => setSelectedIds((current) =>
                    checked ? [...current, request.requestId] : current.filter((id) => id !== request.requestId)) : undefined}
                  onReject={(selectedRequest) => {
                    setRejectRequest(selectedRequest);
                    setRejectDialogOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </section>
        {canApprove && pending.length > 0 && (
          <DialogFooter>
            <Button type="button" size="md" loading={approvingSelected} disabled={isProcessing || selected.length === 0}
              onClick={() => void approveSelected()}>
              {approvingSelected ? t('playerMatch.joinRequests.approving') : t('playerMatch.joinRequests.approveSelected', { count: selected.length })}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
      <Dialog
        open={rejectDialogOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && rejectRequest && activeActions[rejectRequest.requestId] === 'reject') {
            return;
          }
          setRejectDialogOpen(nextOpen);
          if (!nextOpen) setRejectRequest(null);
        }}
      >
        <DialogContent
          className="border-line bg-surface text-content-primary w-[calc(100%-1rem)] max-w-md"
          closeDisabled={
            Boolean(rejectRequest && activeActions[rejectRequest.requestId] === 'reject')
          }
          onEscapeKeyDown={(event) => {
            if (rejectRequest && activeActions[rejectRequest.requestId] === 'reject') {
              event.preventDefault();
            }
          }}
          onPointerDownOutside={(event) => {
            if (rejectRequest && activeActions[rejectRequest.requestId] === 'reject') {
              event.preventDefault();
            }
          }}
          onCloseAutoFocus={(event) => {
            if (focusListOnRejectClose.current) {
              event.preventDefault();
              focusListOnRejectClose.current = false;
              requestListRef.current?.focus();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{t('playerMatch.joinRequests.rejectConfirmTitle')}</DialogTitle>
            <DialogDescription>
              {t('playerMatch.joinRequests.rejectConfirmDescription', {
                fullName: rejectRequest?.fullName ?? '',
              })}
            </DialogDescription>
          </DialogHeader>
          {rejectRequest && actionErrors[rejectRequest.requestId] && (
            <p role="alert" className="text-danger text-sm">
              {actionErrors[rejectRequest.requestId]}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={
                Boolean(rejectRequest && activeActions[rejectRequest.requestId] === 'reject')
              }
              onClick={() => {
                setRejectDialogOpen(false);
                setRejectRequest(null);
              }}
            >
              {t('playerMatch.joinRequests.cancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={
                Boolean(rejectRequest && activeActions[rejectRequest.requestId] === 'reject')
              }
              aria-busy={
                Boolean(rejectRequest && activeActions[rejectRequest.requestId] === 'reject')
              }
              onClick={() => void handleConfirmReject()}
            >
              {rejectRequest && activeActions[rejectRequest.requestId] === 'reject'
                ? t('playerMatch.joinRequests.rejecting')
                : t('playerMatch.joinRequests.reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
};
