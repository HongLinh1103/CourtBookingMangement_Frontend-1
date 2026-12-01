import { cn } from '@/lib/utils';

interface CurrentUserMenuSkeletonProps {
  variant?: 'contrast' | 'surface';
  label: string;
}

export const CurrentUserMenuSkeleton = ({
  variant = 'contrast',
  label,
}: CurrentUserMenuSkeletonProps) => {
  const isSurface = variant === 'surface';
  const blockClass = isSurface ? 'bg-slate-200' : 'bg-white/25';

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cn(
        'flex h-11 items-center gap-2.5 rounded-full border px-1.5 sm:pr-3 sm:pl-1.5',
        isSurface ? 'border-slate-200/80 bg-white' : 'border-white/20 bg-white/10',
      )}
    >
      <span className={cn('size-8.5 animate-pulse rounded-full motion-reduce:animate-none', blockClass)} />
      <span className="hidden flex-col gap-1 sm:flex">
        <span className={cn('h-3 w-24 animate-pulse rounded motion-reduce:animate-none', blockClass)} />
        <span className={cn('h-2.5 w-16 animate-pulse rounded motion-reduce:animate-none', blockClass)} />
      </span>
    </div>
  );
};
