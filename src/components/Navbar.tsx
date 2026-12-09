import { Menu, Moon, Sun, User as UserIcon, X } from 'lucide-react';
import type { AppPage, User } from '../types.ts';

interface NavbarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  user: User | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenAuth: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const NAV_ITEMS: { id: AppPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'tools', label: 'Tools' },
  { id: 'review', label: 'Summary Review' },
  { id: 'history', label: 'History' },
  { id: 'guide', label: 'Usage Guide' },
];

export function Navbar({
  activePage,
  onNavigate,
  user,
  darkMode,
  onToggleDarkMode,
  onOpenAuth,
  sidebarOpen,
  onToggleSidebar,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#CFE3D6] bg-white/95 backdrop-blur-sm dark:border-[#243D2E] dark:bg-[#122018]/95">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
        {/* Zone 1: Sidebar Toggle (Mobile/Tablet) + Original Brand Wordmark */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Close navigation sidebar' : 'Open navigation sidebar'}
            aria-expanded={sidebarOpen}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#CFE3D6] text-[#17251D] transition-colors hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#EDF6F0] dark:hover:bg-[#182A20] lg:hidden"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#269442]"
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 30 30"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="30" height="30" rx="8" fill="#269442" />
              <path
                d="M9 10H21M9 15H18M9 20H14.5"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-display text-base font-extrabold tracking-tight text-[#17251D] dark:text-[#EDF6F0] sm:text-lg">
              AI Text Summariser
            </span>
          </button>
        </div>

        {/* Zone 2: Top Navigation Links */}
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#269442] ${
                  isActive
                    ? 'text-[#269442] dark:text-[#4CD46E]'
                    : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:text-[#EDF6F0]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#269442] dark:bg-[#4CD46E]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle, Sign In & Profile */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#CFE3D6] text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] dark:border-[#243D2E] dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-label="Open user profile"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#CFE3D6] bg-[#EFF7F2] px-3 text-sm font-semibold text-[#17251D] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0] dark:hover:bg-[#21382B]"
            >
              <UserIcon className="h-4 w-4 text-[#269442] dark:text-[#4CD46E]" />
              <span className="hidden max-w-[110px] truncate sm:inline">{user.name}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#269442] px-4 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E7A36] dark:bg-[#2BA34A] dark:hover:bg-[#23893D]"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                aria-label="Profile and account sign in"
                className="hidden h-10 w-10 items-center justify-center rounded-lg border border-[#CFE3D6] bg-[#EFF7F2] text-[#17251D] transition-colors hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0] sm:flex"
              >
                <UserIcon className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
