import { BookOpen, Columns2, FileText, History, Settings, User as UserIcon, X } from 'lucide-react';
import type { AppPage, User } from '../types.ts';

interface SidebarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onOpenAuth: () => void;
}

const SIDEBAR_ITEMS: {
  id: AppPage;
  label: string;
  icon: typeof FileText;
}[] = [
  { id: 'home', label: 'Summariser', icon: FileText },
  { id: 'history', label: 'History', icon: History },
  { id: 'review', label: 'Summary Review', icon: Columns2 },
  { id: 'guide', label: 'Usage Guide', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onNavigate,
  isOpen,
  onClose,
  user,
  onOpenAuth,
}: SidebarProps) {
  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    onClose();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-1.5">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-[#E2F0E7] text-[#17251D] dark:bg-[#1B3124] dark:text-[#EDF6F0]'
                  : 'text-[#486053] hover:bg-[#EFF7F2] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive
                    ? 'text-[#269442] dark:text-[#4CD46E]'
                    : 'text-[#5C7867] dark:text-[#86A391]'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-[#CFE3D6] pt-4 dark:border-[#243D2E]">
        {user ? (
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-semibold text-[#17251D] transition-colors hover:bg-[#EFF7F2] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
          >
            <UserIcon className="h-4 w-4 shrink-0 text-[#269442] dark:text-[#4CD46E]" />
            <span className="truncate">{user.name}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAuth();
            }}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#269442] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E7A36]"
          >
            Sign In / Sign Up
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Left Sidebar */}
      <aside
        aria-label="Workspace sidebar"
        className="hidden w-56 shrink-0 border-r border-[#CFE3D6] bg-white dark:border-[#243D2E] dark:bg-[#122018] lg:block"
      >
        <div className="sticky top-16 h-[calc(100vh-4rem)]">{navContent}</div>
      </aside>

      {/* Mobile / Tablet Drawer Sidebar */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Sidebar navigation">
          <div
            className="fixed inset-0 bg-[#17251D]/45 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-64 flex-col border-r border-[#CFE3D6] bg-white shadow-xl dark:border-[#243D2E] dark:bg-[#122018]">
            <div className="flex h-16 items-center justify-between border-b border-[#CFE3D6] px-4 dark:border-[#243D2E]">
              <span className="font-display text-base font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
                Navigation
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#486053] hover:bg-[#EFF7F2] dark:text-[#9CB5A6] dark:hover:bg-[#182A20]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent}</div>
          </aside>
        </div>
      )}
    </>
  );
}
