import { AlertCircle, ListChecks, Loader2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, extractKeyPointsApi } from '../../lib/api.ts';
import { countWords, SAMPLE_DOCUMENTS } from '../../lib/textMetrics.ts';
import type { ExportDocumentPayload, ItemCountOption, KeyPointsResult } from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface KeyPointsToolProps {
  initialText?: string;
  onNotify: (message: string) => void;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
}

const COUNTS: ItemCountOption[] = [5, 10, 15];

export function KeyPointsTool({
  initialText = '',
  onNotify,
  onSendToExportCenter,
}: KeyPointsToolProps) {
  const [sourceText, setSourceText] = useState(initialText);
  const [count, setCount] = useState<ItemCountOption>(5);
  const [result, setResult] = useState<KeyPointsResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleExtract = async () => {
    setErrorMessage(null);
    const trimmed = sourceText.trim();
    if (trimmed.length < 100 || countWords(trimmed) < 8) {
      setErrorMessage('Please provide at least 100 characters and 8 words to extract key points.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await extractKeyPointsApi({ sourceText: trimmed, count });
      setResult(data);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to extract key points.');
    } finally {
      setIsLoading(false);
    }
  };

  const exportPayload: ExportDocumentPayload | null = result
    ? {
        title: result.title,
        subtitle: `${result.points.length} Extracted Key Points`,
        sections: [{ heading: 'Key Points', bullets: result.points }],
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              Key Points Extractor
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Distill core facts, central arguments, and conclusions into crisp bullet points without filler.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">Points:</span>
            <div className="inline-flex rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]">
              {COUNTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCount(c)}
                  className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                    count === c
                      ? 'bg-[#269442] text-white'
                      : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSourceText(SAMPLE_DOCUMENTS[0].text)}
              className="rounded-xl border border-[#CFE3D6] px-3 py-2 text-xs font-semibold text-[#486053] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#9CB5A6]"
            >
              Load Sample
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

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="flex flex-col rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-4 dark:border-[#243D2E] dark:bg-[#0C1510]">
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste your article, essay, or research text here (minimum 100 characters)..."
              rows={12}
              className="w-full resize-y bg-transparent text-sm leading-relaxed text-[#17251D] placeholder:text-[#6B8475] focus:outline-none dark:text-[#EDF6F0]"
            />
            <div className="mt-3 flex items-center justify-between border-t border-[#CFE3D6] pt-3 dark:border-[#243D2E]">
              <span className="text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                {countWords(sourceText)} words · {sourceText.length} chars
              </span>
              <button
                type="button"
                onClick={handleExtract}
                disabled={isLoading}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                <span>{isLoading ? 'Extracting...' : `Extract ${count} Key Points`}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col rounded-xl border border-[#CFE3D6] bg-white p-4 dark:border-[#243D2E] dark:bg-[#122018]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2F0E7] pb-3 dark:border-[#243D2E]">
              <span className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                {result ? result.title : 'Extracted Key Points'}
              </span>
              <ExportActionBar
                payload={exportPayload}
                onNotify={onNotify}
                onSendToExportCenter={onSendToExportCenter}
                onError={setErrorMessage}
              />
            </div>

            {isLoading ? (
              <div className="flex flex-1 flex-col items-center justify-center py-16">
                <Loader2 className="h-7 w-7 animate-spin text-[#269442]" />
                <p className="mt-2 text-xs text-[#486053] dark:text-[#9CB5A6]">
                  Distilling {count} core points...
                </p>
              </div>
            ) : result ? (
              <ol className="mt-4 space-y-2.5">
                {result.points.map((point, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 rounded-xl border border-[#E2F0E7] bg-[#EFF7F2]/60 p-3 text-sm leading-relaxed text-[#17251D] dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#269442] text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <ListChecks className="h-8 w-8 text-[#269442] dark:text-[#4CD46E]" />
                <p className="mt-2 text-sm font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                  No key points extracted yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#486053] dark:text-[#9CB5A6]">
                  Choose 5, 10, or 15 points and click Extract Key Points.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
