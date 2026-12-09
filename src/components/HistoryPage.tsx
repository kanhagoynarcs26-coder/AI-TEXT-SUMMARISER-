import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink,
  Lock,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiClientError, deleteSummaryApi, listSummariesApi } from '../lib/api.ts';
import { countWords, formatTimestamp } from '../lib/textMetrics.ts';
import type { PaginatedSummaries, SummaryMode, SummaryRecord, User } from '../types.ts';

interface HistoryPageProps {
  user: User | null;
  token: string | null;
  refreshTrigger: number;
  onRequireAuth: () => void;
  onOpenRecord: (record: SummaryRecord) => void;
  onGoToSummariser: () => void;
  onNotify: (message: string) => void;
}

const MODE_FILTERS: { id: 'all' | SummaryMode; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
];

export function HistoryPage({
  user,
  token,
  refreshTrigger,
  onRequireAuth,
  onOpenRecord,
  onGoToSummariser,
  onNotify,
}: HistoryPageProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | SummaryMode>('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedSummaries | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SummaryRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchHistory = useCallback(async () => {
    if (!user || !token) {
      setData(null);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await listSummariesApi(
        {
          search: debouncedSearch,
          mode: modeFilter,
          page,
          limit: 6,
        },
        token
      );
      setData(result);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to load your saved summaries.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [user, token, debouncedSearch, modeFilter, page]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory, refreshTrigger]);

  const handleCopy = async (item: SummaryRecord) => {
    try {
      await navigator.clipboard.writeText(item.summaryText);
      setCopiedId(item.id);
      onNotify('Summary copied to clipboard.');
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
    } catch {
      setErrorMessage('Unable to copy summary to clipboard.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !token) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await deleteSummaryApi(pendingDelete.id, token);
      onNotify('Summary deleted.');
      setPendingDelete(null);
      await fetchHistory();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to delete summary.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  if (!user || !token) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6">
        <div className="rounded-2xl border border-[#CFE3D6] bg-white p-8 shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
            Sign in to view your Summary History
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#486053] dark:text-[#9CB5A6]">
            Saved summaries are private to your account. Sign in or create a free account to search, edit, and manage your past summaries.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#269442] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E7A36]"
          >
            Sign In / Create Account
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#17251D] dark:text-[#EDF6F0] sm:text-3xl">
            Saved Summary History
          </h1>
          <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
            Search, filter, reopen, edit, or remove your saved summaries.
          </p>
        </div>

        {data && (
          <p className="text-xs font-semibold text-[#486053] tabular-nums dark:text-[#9CB5A6]">
            {data.total} {data.total === 1 ? 'summary' : 'summaries'} total
          </p>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#CFE3D6] bg-white p-4 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B8475]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title or content..."
            aria-label="Search saved summaries"
            className="h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 pr-3.5 pl-10 text-sm text-[#17251D] placeholder:text-[#6B8475] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
          />
        </div>

        <div
          role="group"
          aria-label="Filter summaries by length mode"
          className="inline-flex self-start rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]"
        >
          {MODE_FILTERS.map((filter) => {
            const active = modeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => {
                  setModeFilter(filter.id);
                  setPage(1);
                }}
                className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#269442] text-white shadow-xs'
                    : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:text-[#EDF6F0]'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchHistory()}
            className="text-xs font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-[#CFE3D6] bg-white dark:border-[#243D2E] dark:bg-[#122018]"
            />
          ))}
        </div>
      )}

      {!isLoading && data && data.items.length === 0 && (
        <div className="rounded-2xl border border-[#CFE3D6] bg-white px-6 py-12 text-center shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
          <h2 className="font-display text-lg font-bold text-[#17251D] dark:text-[#EDF6F0]">
            {debouncedSearch || modeFilter !== 'all'
              ? 'No matching summaries found'
              : 'No saved summaries yet'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#486053] dark:text-[#9CB5A6]">
            {debouncedSearch || modeFilter !== 'all'
              ? 'Try clearing your search terms or switching the mode filter.'
              : 'Generate a summary on the Home page and click Save Summary to build your personal library.'}
          </p>
          <button
            type="button"
            onClick={onGoToSummariser}
            className="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36]"
          >
            Create New Summary
          </button>
        </div>
      )}

      {!isLoading && data && data.items.length > 0 && (
        <div className="grid grid-cols-1 gap-4">
          {data.items.map((item) => {
            const words = countWords(item.summaryText);
            return (
              <article
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs transition-shadow hover:shadow-md dark:border-[#243D2E] dark:bg-[#122018] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                    {item.title}
                  </h2>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                    <span className="font-semibold capitalize text-[#269442] dark:text-[#4CD46E]">
                      {item.mode} mode
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{words} words</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimestamp(item.createdAt)}</span>
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-[#3D5547] dark:text-[#B9CEC1]">
                    {item.summaryText}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(item)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] px-3 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenRecord(item)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] px-3 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] px-3 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5 text-[#269442]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPendingDelete(item)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-200 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!isLoading && data && data.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-xs font-medium text-[#486053] tabular-nums dark:text-[#9CB5A6]">
            Page {data.page} of {data.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={data.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#CFE3D6] bg-white px-3 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#E2F0E7] disabled:opacity-40 dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#EDF6F0]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={data.page >= data.totalPages}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#CFE3D6] bg-white px-3 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#E2F0E7] disabled:opacity-40 dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#EDF6F0]"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17251D]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xl dark:border-[#243D2E] dark:bg-[#122018]">
            <h2
              id="delete-dialog-title"
              className="font-display text-lg font-extrabold text-[#17251D] dark:text-[#EDF6F0]"
            >
              Delete saved summary?
            </h2>
            <p className="mt-2 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Are you sure you want to permanently remove{' '}
              <span className="font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                {pendingDelete.title}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDelete(null)}
                className="min-h-[40px] rounded-xl border border-[#CFE3D6] px-4 text-xs font-semibold text-[#17251D] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="min-h-[40px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete Summary'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
