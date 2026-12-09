import {
  AlertCircle,
  Calendar,
  CheckSquare,
  Loader2,
  Square,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, extractActionItemsApi } from '../../lib/api.ts';
import { countWords } from '../../lib/textMetrics.ts';
import type { ActionItemsResult, ExportDocumentPayload } from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface ActionItemsToolProps {
  initialText?: string;
  onNotify: (message: string) => void;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
}

const SAMPLE_MEETING_NOTES = `Product & Engineering Weekly Sync — Oct 14
Attendees: Priya Nair (Backend), David Chen (Frontend), Maya Patel (QA)

Discussion Summary:
The team reviewed the Q4 release checklist for the university pilot. Load testing confirmed average API latency stayed under 140 ms at 250 concurrent requests. Priya agreed to finalize the PostgreSQL connection pool configuration by Wednesday, October 18. David will complete mobile responsive testing on Safari and Chrome by Thursday, October 19. Maya will prepare the end-to-end regression suite before next Monday's staging freeze.

Decisions Made:
1. Enable strict 10 MB upload limit across document extraction endpoints.
2. Defer multi-tenant admin analytics until Phase 2 after the university pilot concludes.`;

export function ActionItemsTool({
  initialText = '',
  onNotify,
  onSendToExportCenter,
}: ActionItemsToolProps) {
  const [sourceText, setSourceText] = useState(initialText);
  const [result, setResult] = useState<ActionItemsResult | null>(null);
  const [completedTasks, setCompletedTasks] = useState<Record<number, boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleExtract = async () => {
    setErrorMessage(null);
    const trimmed = sourceText.trim();
    if (trimmed.length < 100 || countWords(trimmed) < 8) {
      setErrorMessage('Please enter at least 100 characters and 8 words from meeting notes or reports.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await extractActionItemsApi({ sourceText: trimmed });
      setResult(data);
      setCompletedTasks({});
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Unable to extract action items.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const exportPayload: ExportDocumentPayload | null = result
    ? {
        title: result.title,
        subtitle: `${result.tasks.length} Action Items · ${result.decisions.length} Decisions`,
        sections: [
          { heading: 'Summary', paragraphs: [result.summary] },
          {
            heading: 'Action Items Checklist',
            bullets: result.tasks.map(
              (t, i) =>
                `[${completedTasks[i] ? 'x' : ' '}] ${t.task} (Owner: ${t.owner} | Deadline: ${t.deadline} | Priority: ${t.priority})`
            ),
          },
          ...(result.decisions.length > 0
            ? [{ heading: 'Key Decisions', bullets: result.decisions }]
            : []),
        ],
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              Action Items Extractor
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Extract tasks, owners, deadlines, and key decisions from meeting transcripts or reports without inventing missing details.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSourceText(SAMPLE_MEETING_NOTES)}
            className="self-start rounded-xl border border-[#CFE3D6] px-3 py-2 text-xs font-semibold text-[#486053] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#9CB5A6]"
          >
            Load Meeting Sample
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-4 dark:border-[#243D2E] dark:bg-[#0C1510]">
          <textarea
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste meeting notes, project updates, or operational reports here..."
            rows={8}
            className="w-full resize-y bg-transparent text-sm leading-relaxed text-[#17251D] placeholder:text-[#6B8475] focus:outline-none dark:text-[#EDF6F0]"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#CFE3D6] pt-3 dark:border-[#243D2E]">
            <span className="text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
              {countWords(sourceText)} words · {sourceText.length} characters
            </span>
            <button
              type="button"
              onClick={handleExtract}
              disabled={isLoading}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              <span>{isLoading ? 'Extracting...' : 'Extract Action Items'}</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p>{errorMessage}</p>
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-5 rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
          <div className="flex flex-col gap-3 border-b border-[#E2F0E7] pb-4 dark:border-[#243D2E] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
                {result.title}
              </h3>
              <p className="mt-0.5 text-sm text-[#486053] dark:text-[#9CB5A6]">{result.summary}</p>
            </div>
            <ExportActionBar
              payload={exportPayload}
              onNotify={onNotify}
              onSendToExportCenter={onSendToExportCenter}
              onError={setErrorMessage}
            />
          </div>

          <div>
            <p className="mb-3 text-xs font-bold text-[#17251D] uppercase dark:text-[#EDF6F0]">
              Action Checklist ({result.tasks.length})
            </p>
            {result.tasks.length === 0 ? (
              <p className="rounded-xl bg-[#EFF7F2] p-4 text-sm text-[#486053] dark:bg-[#0C1510] dark:text-[#9CB5A6]">
                No explicit action items were found in this text.
              </p>
            ) : (
              <div className="space-y-2.5">
                {result.tasks.map((item, idx) => {
                  const done = Boolean(completedTasks[idx]);
                  return (
                    <div
                      key={idx}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                        done
                          ? 'border-[#CFE3D6] bg-[#EFF7F2]/40 opacity-70 dark:border-[#243D2E] dark:bg-[#0C1510]/50'
                          : 'border-[#CFE3D6] bg-[#EFF7F2]/70 dark:border-[#243D2E] dark:bg-[#0C1510]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setCompletedTasks((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                        className="mt-0.5 text-[#269442] dark:text-[#4CD46E]"
                      >
                        {done ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            done
                              ? 'line-through text-[#486053] dark:text-[#9CB5A6]'
                              : 'text-[#17251D] dark:text-[#EDF6F0]'
                          }`}
                        >
                          {item.task}
                        </p>
                        {item.context && (
                          <p className="mt-0.5 text-xs text-[#486053] dark:text-[#9CB5A6]">
                            {item.context}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#486053] dark:text-[#9CB5A6]">
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="h-3.5 w-3.5 text-[#269442] dark:text-[#4CD46E]" />
                            <strong className="font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                              Owner:
                            </strong>{' '}
                            {item.owner}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-[#269442] dark:text-[#4CD46E]" />
                            <strong className="font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                              Deadline:
                            </strong>{' '}
                            {item.deadline}
                          </span>
                          <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-[#17251D] dark:bg-[#182A20] dark:text-[#EDF6F0]">
                            Priority: {item.priority}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {result.decisions.length > 0 && (
            <div className="rounded-xl bg-[#E2F0E7]/60 p-4 dark:bg-[#182A20]">
              <p className="text-xs font-bold text-[#17251D] uppercase dark:text-[#EDF6F0]">
                Key Decisions Recorded
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-[#17251D] dark:text-[#EDF6F0]">
                {result.decisions.map((decision, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-bold text-[#269442] dark:text-[#4CD46E]">•</span>
                    <span>{decision}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
