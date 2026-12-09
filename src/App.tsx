import { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal.tsx';
import { HistoryPage } from './components/HistoryPage.tsx';
import { Navbar } from './components/Navbar.tsx';
import { ProfilePage } from './components/ProfilePage.tsx';
import { SettingsPage } from './components/SettingsPage.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { SummarizerWorkspace } from './components/SummarizerWorkspace.tsx';
import { SummaryReviewPage } from './components/SummaryReviewPage.tsx';
import { ToolsWorkspace } from './components/ToolsWorkspace.tsx';
import { UsageGuidePage } from './components/UsageGuidePage.tsx';
import type {
  AppPage,
  ExportDocumentPayload,
  SummaryMode,
  SummaryRecord,
  ToolId,
  User,
  WorkspaceDraft,
} from './types.ts';

const THEME_STORAGE_KEY = 'ai_summariser_theme_preference';
const DEFAULT_MODE_STORAGE_KEY = 'ai_summariser_default_mode';

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [activeTool, setActiveTool] = useState<ToolId>('document');
  const [activeExportPayload, setActiveExportPayload] = useState<ExportDocumentPayload | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      return false;
    } catch {
      return false;
    }
  });

  const [defaultMode, setDefaultMode] = useState<SummaryMode>(() => {
    try {
      const saved = localStorage.getItem(DEFAULT_MODE_STORAGE_KEY);
      if (saved === 'short' || saved === 'medium' || saved === 'long') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'medium';
  });

  // Auth token kept strictly in React memory (never persisted to localStorage)
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [draft, setDraft] = useState<WorkspaceDraft>(() => ({
    title: '',
    sourceText: '',
    mode: defaultMode,
    summaryText: '',
    keyPoints: [],
  }));

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  const notify = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 2600);
  };

  const handleChangeDefaultMode = (mode: SummaryMode) => {
    setDefaultMode(mode);
    setDraft((prev) => ({ ...prev, mode }));
    try {
      localStorage.setItem(DEFAULT_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
    notify(`Default summary mode set to ${mode}.`);
  };

  const handleAuthenticated = (nextUser: User, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
    setHistoryRefreshKey((k) => k + 1);
    notify(`Signed in as ${nextUser.name}`);
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    setActivePage('home');
    notify('Signed out.');
  };

  const handleOpenSavedRecord = (record: SummaryRecord) => {
    setDraft({
      savedId: record.id,
      title: record.title,
      sourceText: record.sourceText,
      mode: record.mode,
      summaryText: record.summaryText,
      keyPoints: record.keyPoints,
    });
    setActivePage('review');
  };

  const handleSavedRecord = (record: SummaryRecord) => {
    setDraft((prev) => ({
      ...prev,
      savedId: record.id,
      title: record.title,
    }));
    setHistoryRefreshKey((k) => k + 1);
  };

  const handleSendToExportCenter = (payload: ExportDocumentPayload) => {
    setActiveExportPayload(payload);
    setActiveTool('export');
    setActivePage('tools');
    notify('Loaded document into Export Center.');
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#EFF7F2] text-[#17251D] transition-colors dark:bg-[#0C1510] dark:text-[#EDF6F0]">
      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        user={user}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onOpenAuth={() => setAuthModalOpen(true)}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
      />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <Sidebar
          activePage={activePage}
          activeTool={activeTool}
          onNavigate={setActivePage}
          onSelectTool={setActiveTool}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          user={user}
          onOpenAuth={() => setAuthModalOpen(true)}
        />

        <main className="min-w-0 flex-1">
          {activePage === 'home' && (
            <SummarizerWorkspace
              draft={draft}
              onChangeDraft={setDraft}
              user={user}
              token={token}
              onRequireAuth={() => setAuthModalOpen(true)}
              onOpenReview={() => setActivePage('review')}
              onSavedRecord={handleSavedRecord}
              onNotify={notify}
            />
          )}

          {activePage === 'tools' && (
            <ToolsWorkspace
              activeTool={activeTool}
              onSelectTool={setActiveTool}
              draft={draft}
              activeExportPayload={activeExportPayload}
              onSendToExportCenter={handleSendToExportCenter}
              user={user}
              token={token}
              onRequireAuth={() => setAuthModalOpen(true)}
              onSavedRecord={handleSavedRecord}
              onNotify={notify}
            />
          )}

          {activePage === 'review' && (
            <SummaryReviewPage
              draft={draft}
              onChangeDraft={setDraft}
              user={user}
              token={token}
              onRequireAuth={() => setAuthModalOpen(true)}
              onBackToHome={() => setActivePage('home')}
              onSavedRecord={handleSavedRecord}
              onNotify={notify}
              onSendToExportCenter={handleSendToExportCenter}
            />
          )}

          {activePage === 'history' && (
            <HistoryPage
              user={user}
              token={token}
              refreshTrigger={historyRefreshKey}
              onRequireAuth={() => setAuthModalOpen(true)}
              onOpenRecord={handleOpenSavedRecord}
              onGoToSummariser={() => setActivePage('home')}
              onNotify={notify}
            />
          )}

          {activePage === 'guide' && (
            <UsageGuidePage onGoToSummariser={() => setActivePage('home')} />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((prev) => !prev)}
              defaultMode={defaultMode}
              onChangeDefaultMode={handleChangeDefaultMode}
              user={user}
              onOpenAuth={() => setAuthModalOpen(true)}
              onOpenProfile={() => setActivePage('profile')}
            />
          )}

          {activePage === 'profile' && (
            user && token ? (
              <ProfilePage
                user={user}
                token={token}
                onLogout={handleLogout}
                onOpenHistory={() => setActivePage('history')}
              />
            ) : (
              <HistoryPage
                user={null}
                token={null}
                refreshTrigger={historyRefreshKey}
                onRequireAuth={() => setAuthModalOpen(true)}
                onOpenRecord={handleOpenSavedRecord}
                onGoToSummariser={() => setActivePage('home')}
                onNotify={notify}
              />
            )
          )}
        </main>
      </div>

      <footer className="border-t border-[#CFE3D6] bg-white py-5 dark:border-[#243D2E] dark:bg-[#122018]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-xs text-[#486053] sm:flex-row sm:px-6 dark:text-[#9CB5A6]">
          <p className="font-semibold text-[#17251D] dark:text-[#EDF6F0]">AI Text Summariser</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActivePage('tools')}
              className="hover:text-[#269442] dark:hover:text-[#4CD46E]"
            >
              AI Tools
            </button>
            <button
              type="button"
              onClick={() => setActivePage('guide')}
              className="hover:text-[#269442] dark:hover:text-[#4CD46E]"
            >
              Usage Guide
            </button>
            <button
              type="button"
              onClick={() => setActivePage('history')}
              className="hover:text-[#269442] dark:hover:text-[#4CD46E]"
            >
              History
            </button>
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              className="hover:text-[#269442] dark:hover:text-[#4CD46E]"
            >
              Settings
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 rounded-xl border border-[#CFE3D6] bg-[#17251D] px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:border-[#243D2E] dark:bg-[#2BA34A]"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
