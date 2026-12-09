import { Moon, SlidersHorizontal, Sun, User as UserIcon } from 'lucide-react';
import type { SummaryMode, User } from '../types.ts';

interface SettingsPageProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  defaultMode: SummaryMode;
  onChangeDefaultMode: (mode: SummaryMode) => void;
  user: User | null;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
}

const MODES: { id: SummaryMode; label: string; description: string }[] = [
  { id: 'short', label: 'Short', description: '2–4 crisp sentences for rapid scanning' },
  { id: 'medium', label: 'Medium', description: 'Balanced coverage of key arguments and facts' },
  { id: 'long', label: 'Long', description: 'Detailed breakdown preserving examples and figures' },
];

export function SettingsPage({
  darkMode,
  onToggleDarkMode,
  defaultMode,
  onChangeDefaultMode,
  user,
  onOpenAuth,
  onOpenProfile,
}: SettingsPageProps) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#17251D] dark:text-[#EDF6F0] sm:text-3xl">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
          Customize your default summarisation length, theme appearance, and account session.
        </p>
      </div>

      <div className="space-y-5">
        {/* Default Summary Length */}
        <div className="rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                Default Summary Mode
              </h2>
              <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
                Choose the default summary length selected when you open the workspace.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {MODES.map((m) => {
              const active = defaultMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeDefaultMode(m.id)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-[#269442] bg-[#E2F0E7]/70 dark:border-[#4CD46E] dark:bg-[#182A20]'
                      : 'border-[#CFE3D6] bg-[#EFF7F2]/40 hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:bg-[#0C1510]/40 dark:hover:bg-[#182A20]/70'
                  }`}
                >
                  <p className="font-display text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                    {m.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                    {m.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Appearance */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
              {darkMode ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                Appearance
              </h2>
              <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
                Currently using {darkMode ? 'Dark mode' : 'Light mint-green mode'}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] px-4 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0]"
          >
            {darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </button>
        </div>

        {/* Account */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
              <UserIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                Account &amp; Saved History
              </h2>
              <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
                {user
                  ? `Signed in as ${user.name} (${user.email}).`
                  : 'Sign in or create an account to save, search, and manage your summary history.'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36]"
            >
              Manage Profile
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36]"
            >
              Sign In / Sign Up
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
