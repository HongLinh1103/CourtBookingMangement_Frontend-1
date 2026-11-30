import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Search, X, User as UserIcon, Bell } from 'lucide-react';
import { paths } from '@/app/router/paths';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { useBranchSearchStore } from '../store/branch-search.store';
import { CurrentUserMenu } from '@/shared/components/current-user';

export const DiscoveryHeader = ({ wide = false }: { wide?: boolean }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated());
  const { searchQuery, setSearchQuery } = useBranchSearchStore();

  const [localInput, setLocalInput] = useState(searchQuery);

  // Sync from store if modified externally
  useEffect(() => {
    setLocalInput(searchQuery);
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(localInput.trim());
  };

  const handleClear = () => {
    setLocalInput('');
    setSearchQuery('');
  };

  return (
    <header className="border-line bg-surface/95 sticky top-[env(safe-area-inset-top,0px)] z-30 w-full border-b shadow-xs backdrop-blur-md transition-shadow">
      <div
        className={`mx-auto flex h-18 items-center justify-between gap-3 ${wide ? 'max-w-[100rem] px-3 sm:px-4 lg:px-6' : 'max-w-7xl px-4 sm:px-6 lg:px-8'}`}
      >
        {/* Left: Brand Logo */}
        <Link
          to={paths.root}
          className="group flex items-center gap-2.5 rounded-lg py-1 transition-opacity hover:opacity-90 focus-visible:outline-3 focus-visible:outline-[var(--color-focus)]"
          aria-label="LN BADMINTION - Trang chủ"
        >
          <img src="/ln-badmintion.svg" alt="" className="size-9 shrink-0 sm:size-10" />
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-content-primary text-sm font-extrabold sm:text-xl tracking-tight">
                LN BADMINTION
              </span>
            </div>
            <span className="text-content-secondary hidden text-[11px] font-medium sm:block">
              Đặt sân & Tìm câu lạc bộ
            </span>
          </div>
        </Link>

        {/* Right: Language Switcher, Notifications, Register | Login or Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Notifications Icon */}
          {isAuthenticated && (
            <button
              type="button"
              aria-label="Thông báo"
              className="border-line bg-surface text-content-secondary hover:text-content-primary hover:bg-surface-muted focus-visible:outline-brand-600 relative grid size-9 cursor-pointer place-items-center rounded-full border transition-colors focus-visible:outline-2"
            >
              <Bell className="size-4" />
              <span className="bg-brand-600 ring-surface absolute top-2 right-2 size-2 rounded-full ring-2" />
            </button>
          )}

          {isAuthenticated ? (
            <CurrentUserMenu variant="surface" />
          ) : (
            <div className="flex items-center gap-1 sm:gap-2">
              <Link
                to={paths.register}
                className="text-content-primary hover:text-brand-600 rounded-lg px-2 py-2 text-sm font-bold transition-colors sm:px-3 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              >
                Register
              </Link>
              <span className="text-line-strong select-none" aria-hidden="true">
                |
              </span>
              <Link
                to={paths.login}
                className="bg-brand-600 hover:bg-brand-700 flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold sm:px-4 text-white shadow-xs transition-transform focus-visible:outline-3 focus-visible:outline-[var(--color-focus)] active:scale-95"
              >
                <UserIcon className="size-4" aria-hidden="true" />
                Login
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Search Input */}
      <div className="border-line/60 border-t px-4 py-2.5 md:hidden">
        <form onSubmit={handleSearchSubmit} className="relative flex items-center">
          <Search
            aria-hidden="true"
            className="text-content-placeholder absolute left-3.5 size-4"
          />
          <input
            type="text"
            value={localInput}
            onChange={(e) => {
              setLocalInput(e.target.value);
              setSearchQuery(e.target.value);
            }}
            placeholder="🔍 Search badminton branch, club..."
            className="border-line bg-surface-muted/60 text-content-primary placeholder:text-content-placeholder focus:border-brand-600 focus:bg-surface h-10 w-full rounded-full border pr-8 pl-9 text-xs font-medium focus:outline-hidden"
          />
          {localInput && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Xoá tìm kiếm"
              className="text-content-secondary absolute right-2.5 rounded-full p-1"
            >
              <X className="size-3.5" />
            </button>
          )}
        </form>
      </div>
    </header>
  );
};
