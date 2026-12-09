import { History, LogOut, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listSummariesApi } from '../lib/api.ts';
import { formatTimestamp } from '../lib/textMetrics.ts';
import type { User } from '../types.ts';

interface ProfilePageProps {
  user: User;
  token: string;
  onLogout: () => void;
  onOpenHistory: () => void;
}

export function ProfilePage({ user, token, onLogout, onOpenHistory }: ProfilePageProps) {
  const [savedCount, setSavedCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    listSummariesApi({ page: 1, limit: 1 }, token)
      .then((res) => {
        if (active) setSavedCount(res.total);
      })
      .catch(() => {
        if (active) setSavedCount(null);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-8">
        <div className="flex flex-col gap-4 border-b border-[#CFE3D6] pb-6 dark:border-[#243D2E] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
              <UserIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
                {user.name}
              </h1>
              <p className="text-sm text-[#486053] dark:text-[#9CB5A6]">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#CFE3D6] px-4 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 p-4 dark:border-[#243D2E] dark:bg-[#0C1510]/60">
            <dt className="text-xs font-medium text-[#486053] dark:text-[#9CB5A6]">Member Since</dt>
            <dd className="mt-1 font-mono text-sm font-bold text-[#17251D] tabular-nums dark:text-[#EDF6F0]">
              {formatTimestamp(user.createdAt)}
            </dd>
          </div>
          <div className="rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 p-4 dark:border-[#243D2E] dark:bg-[#0C1510]/60">
            <dt className="text-xs font-medium text-[#486053] dark:text-[#9CB5A6]">
              Saved Summaries
            </dt>
            <dd className="mt-1 font-mono text-sm font-bold text-[#17251D] tabular-nums dark:text-[#EDF6F0]">
              {savedCount !== null ? `${savedCount} records` : '—'}
            </dd>
          </div>
        </dl>

        <div className="mt-6">
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36]"
          >
            <History className="h-4 w-4" />
            <span>Browse Saved History</span>
          </button>
        </div>
      </div>
    </section>
  );
}
