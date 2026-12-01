import { useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { BranchSelector } from '@/components/branches/BranchSelector';
import { PageHeader } from '@/components/management';

interface PosWorkspaceHeaderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  branchId: string;
  onBranchChange: (branchId: string) => void;
  branchDisabled?: boolean;
}

export const PosWorkspaceHeader = ({
  title,
  description,
  icon,
  branchId,
  onBranchChange,
  branchDisabled = false,
}: PosWorkspaceHeaderProps) => (
  <PageHeader title={title} description={description} icon={icon} actions={
    <div className="w-full sm:max-w-80">
      <p className="mb-1.5 block text-sm font-semibold text-slate-700">Chi nhánh đang thao tác</p>
      <BranchSelector
        value={branchId}
        onChange={onBranchChange}
        disabled={branchDisabled}
        aria-label="Chi nhánh đang thao tác"
      />
    </div>
  } />
);

export interface PosWorkspaceTab {
  id: string;
  label: string;
  icon: LucideIcon;
  to: string;
  active: boolean;
  disabled?: boolean;
}

export const PosWorkspaceTabs = ({
  tabs,
  ariaLabel,
  stretch = false,
  compact = false,
}: {
  tabs: PosWorkspaceTab[];
  ariaLabel: string;
  stretch?: boolean;
  compact?: boolean;
}) => {
  const navRef = useRef<HTMLElement>(null);
  const activeId = tabs.find((tab) => tab.active)?.id;

  useEffect(() => {
    const revealActive = () => {
      const nav = navRef.current;
      const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!nav || !active) return;
      const navBounds = nav.getBoundingClientRect();
      const activeBounds = active.getBoundingClientRect();
      if (activeBounds.right > navBounds.right) {
        nav.scrollLeft += activeBounds.right - navBounds.right + 8;
      } else if (activeBounds.left < navBounds.left) {
        nav.scrollLeft -= navBounds.left - activeBounds.left + 8;
      }
    };
    revealActive();
    window.addEventListener('resize', revealActive);
    return () => window.removeEventListener('resize', revealActive);
  }, [activeId]);

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      onFocusCapture={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const focused = event.target.getBoundingClientRect();
        if (focused.right > bounds.right) event.currentTarget.scrollLeft += focused.right - bounds.right + 8;
        else if (focused.left < bounds.left) event.currentTarget.scrollLeft -= bounds.left - focused.left + 8;
      }}
      className="flex min-w-0 gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xs"
    >
      {tabs.map(({ id, label, icon: Icon, to, active, disabled }) => (
        <Link
          key={id}
          to={to}
          onClick={(event) => {
            if (disabled) event.preventDefault();
          }}
          aria-disabled={disabled || undefined}
          aria-current={active ? 'page' : undefined}
          className={`flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap transition-all ${compact ? 'min-h-9' : 'min-h-11'} ${
            stretch ? 'sm:flex-1' : ''
          } ${
            active
              ? 'bg-brand-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-brand-50/70 hover:text-brand-800'
          }`}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {label}
        </Link>
      ))}
    </nav>
  );
};
