import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, Camera, CheckCircle2, ImagePlus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CurrentUserAvatar } from '@/shared/components/current-user/CurrentUserAvatar';
import { useApiErrorMessage } from '@/hooks/useApiErrorMessage';
import { useUploadAvatar } from '../hooks/useProfileMutations';
import type { ProfileAvatar } from '../types/profile.types';
import type { UploadedFileData } from '@/services/file-upload.service';

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const ALLOWED_AVATAR_FILES: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

export type AvatarDraft = { avatarFileId: string } | { removeAvatar: true };

interface ProfileAvatarEditorProps {
  avatar: ProfileAvatar | null;
  displayName: string | null;
  email?: string | null;
  resetKey: number;
  onDraftChange: (draft: AvatarDraft | null) => void;
  onPendingChange: (pending: boolean) => void;
}

export const ProfileAvatarEditor = ({
  avatar,
  displayName,
  email,
  resetKey,
  onDraftChange,
  onPendingChange,
}: ProfileAvatarEditorProps) => {
  const { t } = useTranslation();
  const getErrorMessage = useApiErrorMessage();
  const uploadMutation = useUploadAvatar();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploadedFile, setUploadedFile] = useState<UploadedFileData | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    if (!pendingFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(pendingFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [pendingFile]);

  useEffect(() => {
    setPendingFile(null);
    setUploadedFile(null);
    setRemoveAvatar(false);
    setAvatarError('');
    setUploadProgress(0);
  }, [resetKey]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    const allowedExtensions = ALLOWED_AVATAR_FILES[file.type];
    if (!allowedExtensions || !extension || !allowedExtensions.includes(extension)) {
      setAvatarError(t('account.profilePage.avatarTypeError'));
      return;
    }
    if (file.size === 0) {
      setAvatarError(t('account.profilePage.avatarEmptyError'));
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarError(t('account.profilePage.avatarSizeError'));
      return;
    }

    setPendingFile(file);
    setUploadedFile(null);
    setRemoveAvatar(false);
    setAvatarError('');
    setUploadProgress(0);
    uploadMutation.reset();
    onDraftChange(null);
    onPendingChange(true);
  };

  const handleUpload = async () => {
    if (!pendingFile) return;
    setAvatarError('');
    setUploadProgress(0);

    try {
      const uploaded = await uploadMutation.mutateAsync({
        file: pendingFile,
        onProgress: setUploadProgress,
      });
      setUploadedFile(uploaded);
      setPendingFile(null);
      setUploadProgress(100);
      onDraftChange({ avatarFileId: uploaded.fileId });
      onPendingChange(false);
    } catch (error) {
      setAvatarError(
        getErrorMessage(error) ?? t('account.profilePage.avatarUploadError'),
      );
    }
  };

  const discardAvatarDraft = () => {
    setPendingFile(null);
    setUploadedFile(null);
    setRemoveAvatar(false);
    setAvatarError('');
    setUploadProgress(0);
    uploadMutation.reset();
    onDraftChange(null);
    onPendingChange(false);
  };

  const confirmRemoveAvatar = () => {
    setPendingFile(null);
    setUploadedFile(null);
    setRemoveAvatar(Boolean(avatar));
    setAvatarError('');
    setUploadProgress(0);
    uploadMutation.reset();
    onDraftChange(avatar ? { removeAvatar: true } : null);
    onPendingChange(false);
    setRemoveDialogOpen(false);
  };

  const displayedAvatarUrl = removeAvatar
    ? null
    : previewUrl ?? uploadedFile?.url ?? avatar?.url ?? null;
  const isUploading = uploadMutation.isPending;

  return (
    <section
      aria-labelledby="profile-avatar-heading"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <div
            role="img"
            aria-label={t('account.profilePage.avatarPreview', {
              name: displayName || t('account.user'),
            })}
            className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 ring-4 ring-emerald-50 shadow-sm"
          >
            <CurrentUserAvatar
              fullName={displayName}
              avatarUrl={displayedAvatarUrl}
              className="size-full rounded-full text-3xl"
            />
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="absolute right-0 bottom-0 grid size-9 cursor-pointer place-items-center rounded-full border-2 border-white bg-brand-600 text-white shadow-sm transition-transform hover:scale-105 hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50"
          >
            <Camera className="size-4" />
          </button>
        </div>

        <div className="mt-4 min-w-0 space-y-1">
          <p className="truncate text-base font-bold text-slate-900">
            {displayName?.trim() || t('account.user')}
          </p>
          {email ? <p className="truncate text-xs font-medium text-slate-500">{email}</p> : null}
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <h3 id="profile-avatar-heading" className="text-sm font-bold text-slate-900">
          {t('account.profilePage.avatarTitle')}
        </h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {t('account.profilePage.avatarFileHint')}
        </p>

        {pendingFile ? (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200/90 bg-amber-50/75 p-3 text-xs text-amber-900"
          >
            <Upload aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div className="min-w-0 space-y-0.5">
              <p className="truncate font-semibold">
                {t('account.profilePage.avatarPreviewStatus', { fileName: pendingFile.name })}
              </p>
              <p className="text-amber-700">{t('account.profilePage.avatarUploadBeforeSave')}</p>
            </div>
          </div>
        ) : null}

        {uploadedFile ? (
          <p
            role="status"
            className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200/90 bg-emerald-50/75 p-3 text-xs font-medium text-emerald-800"
          >
            <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span>{t('account.profilePage.avatarReadyStatus')}</span>
          </p>
        ) : null}

        {removeAvatar ? (
          <p
            role="status"
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200/90 bg-rose-50/75 p-3 text-xs font-medium text-rose-800"
          >
            <Trash2 aria-hidden className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <span>{t('account.profilePage.avatarRemovalPending')}</span>
          </p>
        ) : null}

        <input
          ref={fileInputRef}
          id="profile-avatar-file"
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          className="sr-only"
          tabIndex={-1}
          aria-label={t('account.profilePage.avatarChoose')}
          onChange={handleFileChange}
        />

        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 w-full rounded-xl"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {displayedAvatarUrl ? (
              <Camera aria-hidden className="size-4" />
            ) : (
              <ImagePlus aria-hidden className="size-4" />
            )}
            {displayedAvatarUrl
              ? t('account.profilePage.avatarChange')
              : t('account.profilePage.avatarChoose')}
          </Button>

          {pendingFile ? (
            <Button
              type="button"
              size="sm"
              className="h-10 w-full rounded-xl"
              disabled={isUploading}
              loading={isUploading}
              onClick={handleUpload}
            >
              <Upload aria-hidden className="size-4" />
              {isUploading
                ? t('account.profilePage.avatarUploading')
                : uploadMutation.isError
                  ? t('account.profilePage.avatarRetry')
                  : t('account.profilePage.avatarUpload')}
            </Button>
          ) : null}

          {(pendingFile || uploadedFile) && !isUploading ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 w-full rounded-xl"
              onClick={discardAvatarDraft}
            >
              <RotateCcw aria-hidden className="size-4" />
              {t('account.profilePage.avatarDiscard')}
            </Button>
          ) : null}

          {avatar && !removeAvatar ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 w-full rounded-xl text-rose-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              disabled={isUploading}
              onClick={() => setRemoveDialogOpen(true)}
            >
              <Trash2 aria-hidden className="size-4" />
              {t('account.profilePage.avatarRemove')}
            </Button>
          ) : null}

          {removeAvatar ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 w-full rounded-xl"
              onClick={discardAvatarDraft}
            >
              <RotateCcw aria-hidden className="size-4" />
              {t('account.profilePage.avatarUndoRemove')}
            </Button>
          ) : null}
        </div>

        {isUploading ? (
          <div className="mt-4 space-y-1.5">
            <div
              role="progressbar"
              aria-label={t('account.profilePage.avatarUploading')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={uploadProgress}
              className="h-2 overflow-hidden rounded-full bg-slate-100"
            >
              <div
                className="h-full rounded-full bg-brand-600 transition-[width] duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-xs font-medium tabular-nums text-slate-500" aria-live="polite">
              {t('account.profilePage.avatarProgress', { progress: uploadProgress })}
            </p>
          </div>
        ) : null}

        {avatarError ? (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
          >
            <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{avatarError}</span>
          </p>
        ) : null}
      </div>

      <Dialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 grid size-11 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/80">
              <Trash2 aria-hidden className="size-5" />
            </div>
            <DialogTitle>{t('account.profilePage.avatarRemoveTitle')}</DialogTitle>
            <DialogDescription>
              {t('account.profilePage.avatarRemoveDescription')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => setRemoveDialogOpen(false)}
            >
              {t('account.profilePage.cancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              className="rounded-xl"
              onClick={confirmRemoveAvatar}
            >
              <Trash2 aria-hidden className="size-4" />
              {t('account.profilePage.avatarRemoveConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};
