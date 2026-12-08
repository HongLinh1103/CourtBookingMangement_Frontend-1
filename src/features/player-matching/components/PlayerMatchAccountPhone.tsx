import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput } from '@/components/ui/text-input';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';

export function PlayerMatchAccountPhone() {
  const { t } = useTranslation();
  const { user, isLoading } = useCurrentUser();
  const id = useId();
  const phoneNumber = user?.phoneNumber?.trim() ?? '';
  const showMissingPhone = !isLoading && !phoneNumber;

  return (
    <div className="space-y-1.5">
      <TextInput
        id={id}
        label={t('playerMatch.contact.phoneNumber')}
        type="tel"
        value={phoneNumber}
        readOnly
        aria-describedby={showMissingPhone ? `${id}-hint` : undefined}
      />
      {showMissingPhone && (
        <p id={`${id}-hint`} className="text-content-secondary text-xs">
          {t('playerMatch.contact.missingPhone')}
        </p>
      )}
    </div>
  );
}
