import {
  BookMarked,
  BookOpen,
  CheckSquare,
  ChevronDown,
  Columns2,
  Download,
  FileText,
  FileUp,
  Globe,
  HelpCircle,
  History,
  Languages,
  ListChecks,
  MessageSquare,
  Settings,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { AppPage, ToolId, User } from '../types.ts';

interface SidebarProps {
  activePage: AppPage;
  activeTool: ToolId;
  onNavigate: (page: AppPage) => void;
  onSelectTool: (tool: ToolId) => void;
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

const SIDEBAR_TOOLS: {
  id: ToolId;
  label: string;
  icon: typeof FileUp;
}[] = [
  { id: 'document', label: 'PDF / DOCX / TXT', icon: FileUp },
  { id: 'url', label: 'URL Summarizer', icon: Globe },
  { id: 'keypoints', label: 'Key Points', icon: ListChecks },
  { id: 'multilingual', label: 'Multilingual', icon: Languages },
  { id: 'notes', label: 'Study Notes', icon: BookMarked },
  { id: 'quiz', label: 'Quiz & Flashcards', icon: HelpCircle },
  { id: 'chat', label: 'Chat With Doc', icon: MessageSquare },
  { id: 'actions', label: 'Action Items', icon: CheckSquare },
  { id: 'export', label: 'Export Center', icon: Download },
];

export function Sidebar({
  activePage,
  activeTool,
  onNavigate,
  onSelectTool,
  isOpen,
  onClose,
  user,
  onOpenAuth,
}: SidebarProps) {
  const [toolsExpanded, setToolsExpanded] = useState(true);

  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    onClose();
  };

  const handleSelectToolItem = (toolId: ToolId) => {
    onSelectTool(toolId);
    onNavigate('tools');
    onClose();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-4">
      <div className="space-y-4">
        <div className="space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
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

        {/* Dedicated Tools Section */}
        <div className="border-t border-[#E2F0E7] pt-3 dark:border-[#243D2E]">
          <button
            type="button"
            onClick={() => setToolsExpanded((prev) => !prev)}
            aria-expanded={toolsExpanded}
            className="flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-bold tracking-wide text-[#269442] uppercase hover:bg-[#EFF7F2] dark:text-[#4CD46E] dark:hover:bg-[#182A20]"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Tools</span>
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${toolsExpanded ? 'rotate-180' : ''}`}
            />
          </button>

          {toolsExpanded && (
            <div className="mt-1 space-y-1">
              {SIDEBAR_TOOLS.map((tool) => {
                const Icon = tool.icon;
                const isActive = activePage === 'tools' && activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectToolItem(tool.id)}
                    className={`flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#E2F0E7] text-[#17251D] dark:bg-[#1B3124] dark:text-[#EDF6F0]'
                        : 'text-[#486053] hover:bg-[#EFF7F2] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive
                          ? 'text-[#269442] dark:text-[#4CD46E]'
                          : 'text-[#5C7867] dark:text-[#86A391]'
                      }`}
                    />
                    <span>{tool.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 border-t border-[#CFE3D6] pt-4 dark:border-[#243D2E]">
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
