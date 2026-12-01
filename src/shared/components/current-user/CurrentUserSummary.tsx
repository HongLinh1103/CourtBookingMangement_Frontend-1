import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CurrentUserAvatar } from './CurrentUserAvatar';

interface CurrentUserSummaryProps {
  fullName: string;
  avatarUrl?: string | null;
  roleLabel: string;
  variant?: 'contrast' | 'surface';
}

export const CurrentUserSummary = ({
  fullName,
  avatarUrl,
  roleLabel,
  variant = 'contrast',
}: CurrentUserSummaryProps) => (
  <span className="flex min-w-0 items-center gap-2.5">
    <CurrentUserAvatar
      fullName={fullName}
      avatarUrl={avatarUrl}
      className={cn(
        'size-8.5 ring-2',
        variant === 'surface' ? 'ring-brand-100' : 'ring-white/75',
      )}
    />
    <span className="hidden min-w-0 flex-col items-start text-left sm:flex">
      <span className="max-w-36 truncate text-sm leading-tight font-semibold">{fullName}</span>
      <span
        className={cn(
          'hidden max-w-36 truncate text-[11px] leading-tight font-medium md:block',
          variant === 'surface' ? 'text-slate-500' : 'text-white/80',
        )}
      >
        {roleLabel}
      </span>
    </span>
    <ChevronDown
      aria-hidden="true"
      className={cn(
        'hidden size-4 shrink-0 transition-transform duration-150 group-data-[state=open]:rotate-180 sm:block',
        variant === 'surface' ? 'text-slate-400' : 'text-white/80',
      )}
    />
  </span>
);
