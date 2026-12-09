import { AlertCircle, ArrowLeft, Check, Copy, Download, Loader2, Save } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, saveSummaryApi, updateSummaryApi } from '../lib/api.ts';
import { countWords, downloadSummaryAsTxt, estimateReadingSeconds, formatDuration } from '../lib/textMetrics.ts';
import type { SummaryMode, SummaryRecord, User, WorkspaceDraft } from '../types.ts';

interface SummaryReviewPageProps {
  draft: WorkspaceDraft;
  onChangeDraft: (updater: (prev: WorkspaceDraft) => WorkspaceDraft) => void;
  user: User | null;
  token: string | null;
  onRequireAuth: () => void;
  onBackToHome: () => void;
  onSavedRecord: (record: SummaryRecord) => void;
  onNotify: (message: string) => void;
}

const MODES: SummaryMode[] = ['short', 'medium', 'long'];

export function SummaryReviewPage({
  draft,
  onChangeDraft,
  user,
  token,
  onRequireAuth,
  onBackToHome,
  onSavedRecord,
  onNotify,
}: SummaryReviewPageProps) {
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sourceWords = countWords(draft.sourceText);
  const summaryWords = countWords(draft.summaryText);
  const savedWords = Math.max(0, sourceWords - summaryWords);
  const compressionPercent =
    sourceWords > 0 && summaryWords > 0
      ? Math.max(0, Math.round(((sourceWords - summaryWords) / sourceWords) * 100))
      : 0;
  const sourceReadSec = estimateReadingSeconds(sourceWords);
  const summaryReadSec = estimateReadingSeconds(summaryWords);
  const timeSavedSec = Math.max(0, sourceReadSec - summaryReadSec);

  const handleCopy = async () => {
    if (!draft.summaryText.trim()) return;
    try {
      await navigator.clipboard.writeText(draft.summaryText);
      setCopied(true);
      onNotify('Summary copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMessage('Clipboard copy failed. Please copy the text manually.');
    }
  };

  const handleDownload = () => {
    if (!draft.summaryText.trim()) return;
    downloadSummaryAsTxt({
      title: draft.title,
      mode: draft.mode,
      summaryText: draft.summaryText,
    });
    onNotify('Downloaded summary as TXT.');
  };

  const handleSave = async () => {
    setErrorMessage(null);
    if (!draft.summaryText.trim()) {
      setErrorMessage('Summary text cannot be empty.');
      return;
    }
    if (!user || !token) {
      onRequireAuth();
      return;
    }

    setIsSaving(true);
    try {
      let record: SummaryRecord;
      if (draft.savedId) {
        record = await updateSummaryApi(
          draft.savedId,
          {
            title: draft.title.trim() || 'Untitled Summary',
            summaryText: draft.summaryText.trim(),
            mode: draft.mode,
          },
          token
        );
        onNotify('Updated summary saved.');
      } else {
        if (!draft.sourceText.trim()) {
          setErrorMessage('Source text is required before saving a new summary.');
          setIsSaving(false);
          return;
        }
        record = await saveSummaryApi(
          {
            title: draft.title.trim() || 'Untitled Summary',
            sourceText: draft.sourceText.trim(),
            mode: draft.mode,
            summaryText: draft.summaryText.trim(),
            keyPoints: draft.keyPoints,
          },
          token
        );
        onChangeDraft((prev) => ({ ...prev, savedId: record.id, title: record.title }));
        onNotify('Summary saved to your history.');
      }
      onSavedRecord(record);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to save changes right now.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (!draft.sourceText.trim() && !draft.summaryText.trim()) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6">
        <div className="rounded-2xl border border-[#CFE3D6] bg-white p-8 shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
          <h1 className="font-display text-2xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
            Summary Review
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#486053] dark:text-[#9CB5A6]">
            Generate a summary on the Home workspace or open an existing entry from your History to compare and refine it side by side.
          </p>
          <button
            type="button"
            onClick={onBackToHome}
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#269442] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E7A36]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Go to Summariser</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToHome}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#269442] hover:text-[#1E7A36] dark:text-[#4CD46E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Summariser</span>
          </button>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#17251D] dark:text-[#EDF6F0] sm:text-3xl">
            Summary Review &amp; Comparison
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!draft.summaryText.trim()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] bg-white px-4 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#E2F0E7] disabled:opacity-40 dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#EDF6F0]"
          >
            {copied ? <Check className="h-4 w-4 text-[#269442]" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied' : 'Copy Output'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!draft.summaryText.trim()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] bg-white px-4 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#E2F0E7] disabled:opacity-40 dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#EDF6F0]"
          >
            <Download className="h-4 w-4" />
            <span>Download TXT</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !draft.summaryText.trim()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#1E7A36] disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{draft.savedId ? 'Save Changes' : 'Save Summary'}</span>
          </button>
        </div>
      </div>

      {/* Comparison Metrics */}
      <div className="mb-6 grid grid-cols-2 gap-3 rounded-2xl border border-[#CFE3D6] bg-[#E2F0E7]/70 p-4 dark:border-[#243D2E] dark:bg-[#182A20] sm:grid-cols-4">
        <div>
          <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">Original Length</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#17251D] tabular-nums dark:text-[#EDF6F0]">
            {sourceWords.toLocaleString()} words
          </p>
        </div>
        <div>
          <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">Summary Length</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#17251D] tabular-nums dark:text-[#EDF6F0]">
            {summaryWords.toLocaleString()} words
          </p>
        </div>
        <div>
          <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">Reduction</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#269442] tabular-nums dark:text-[#4CD46E]">
            {compressionPercent}% ({savedWords.toLocaleString()} words)
          </p>
        </div>
        <div>
          <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">Reading Time Saved</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#17251D] tabular-nums dark:text-[#EDF6F0]">
            {formatDuration(timeSavedSec)}
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Title & Mode Bar */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#CFE3D6] bg-white p-4 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <label htmlFor="review-title" className="block text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">
            Document Title
          </label>
          <input
            id="review-title"
            type="text"
            value={draft.title}
            maxLength={180}
            onChange={(e) => onChangeDraft((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Untitled Summary"
            className="mt-1 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3 py-2 text-sm font-semibold text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
          />
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">
            Summary Mode
          </span>
          <div className="mt-1 inline-flex rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeDraft((prev) => ({ ...prev, mode: m }))}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  draft.mode === m
                    ? 'bg-[#269442] text-white'
                    : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-[#CFE3D6] bg-white shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
          <div className="flex items-center justify-between border-b border-[#CFE3D6] px-4 py-3 dark:border-[#243D2E]">
            <h2 className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
              Original Source Text
            </h2>
            <span className="text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
              Read time: {formatDuration(sourceReadSec)}
            </span>
          </div>
          <div className="max-h-[460px] overflow-y-auto p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#33483C] dark:text-[#C5D8CC]">
            {draft.sourceText}
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-[#CFE3D6] bg-white shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
          <div className="flex items-center justify-between border-b border-[#CFE3D6] px-4 py-3 dark:border-[#243D2E]">
            <h2 className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
              Editable Summary
            </h2>
            <span className="text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
              Read time: {formatDuration(summaryReadSec)}
            </span>
          </div>
          <div className="flex-1 p-4">
            <label htmlFor="review-summary-editor" className="sr-only">
              Edit summary text
            </label>
            <textarea
              id="review-summary-editor"
              value={draft.summaryText}
              onChange={(e) => onChangeDraft((prev) => ({ ...prev, summaryText: e.target.value }))}
              rows={15}
              className="h-[380px] w-full resize-y bg-transparent text-[15px] leading-relaxed text-[#17251D] focus:outline-none dark:text-[#EDF6F0]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
