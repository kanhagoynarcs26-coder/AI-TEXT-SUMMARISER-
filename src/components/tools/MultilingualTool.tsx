import { AlertCircle, Languages, Loader2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, generateMultilingualSummaryApi } from '../../lib/api.ts';
import { countWords, SAMPLE_DOCUMENTS } from '../../lib/textMetrics.ts';
import type {
  ExportDocumentPayload,
  MultilingualSummaryResult,
  SummaryMode,
} from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface MultilingualToolProps {
  initialText?: string;
  onNotify: (message: string) => void;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
}

const LANGUAGES = [
  'English',
  'Hindi',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Japanese',
  'Arabic',
  'Chinese (Simplified)',
];

const MODES: { id: SummaryMode; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
];

export function MultilingualTool({
  initialText = '',
  onNotify,
  onSendToExportCenter,
}: MultilingualToolProps) {
  const [sourceText, setSourceText] = useState(initialText);
  const [targetLanguage, setTargetLanguage] = useState('Hindi');
  const [mode, setMode] = useState<SummaryMode>('medium');
  const [result, setResult] = useState<MultilingualSummaryResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGenerate = async () => {
    setErrorMessage(null);
    const trimmed = sourceText.trim();
    if (trimmed.length < 100 || countWords(trimmed) < 8) {
      setErrorMessage('Please enter at least 100 characters and 8 words before translating & summarising.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await generateMultilingualSummaryApi({
        sourceText: trimmed,
        targetLanguage,
        mode,
      });
      setResult(data);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Unable to generate multilingual summary.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const exportPayload: ExportDocumentPayload | null = result
    ? {
        title: result.title,
        subtitle: `${result.targetLanguage} (${result.mode.toUpperCase()}) Summary`,
        sections: [
          { heading: 'Summary', paragraphs: [result.summaryText] },
          ...(result.keyPoints.length > 0
            ? [{ heading: 'Key Points', bullets: result.keyPoints }]
            : []),
        ],
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              Multilingual Summarizer
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Summarise text in English, Hindi, Spanish, French, German, and more while preserving names and figures.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">
              <span>Output Language:</span>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="h-9 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] px-3 text-xs font-semibold text-[#17251D] focus:border-[#269442] focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </label>

            <div className="inline-flex rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    mode === m.id
                      ? 'bg-[#269442] text-white'
                      : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSourceText(SAMPLE_DOCUMENTS[1].text)}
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
              placeholder="Paste text in English, Hindi, Spanish, French, German, or any language..."
              rows={12}
              className="w-full resize-y bg-transparent text-sm leading-relaxed text-[#17251D] placeholder:text-[#6B8475] focus:outline-none dark:text-[#EDF6F0]"
            />
            <div className="mt-3 flex items-center justify-between border-t border-[#CFE3D6] pt-3 dark:border-[#243D2E]">
              <span className="text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                {countWords(sourceText)} words
              </span>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isLoading}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                <span>{isLoading ? 'Generating...' : `Summarise in ${targetLanguage}`}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col rounded-xl border border-[#CFE3D6] bg-white p-4 dark:border-[#243D2E] dark:bg-[#122018]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2F0E7] pb-3 dark:border-[#243D2E]">
              <div>
                <h3 className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                  {result ? result.title : `${targetLanguage} Output`}
                </h3>
                {result && (
                  <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">
                    {result.targetLanguage} · {result.metrics.summaryWords} words
                  </p>
                )}
              </div>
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
                  Generating {targetLanguage} summary...
                </p>
              </div>
            ) : result ? (
              <div className="mt-4 space-y-4">
                <p
                  dir={result.targetLanguage === 'Arabic' ? 'rtl' : 'ltr'}
                  className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#17251D] dark:text-[#EDF6F0]"
                >
                  {result.summaryText}
                </p>
                {result.keyPoints.length > 0 && (
                  <div className="rounded-xl bg-[#E2F0E7]/60 p-3.5 dark:bg-[#182A20]">
                    <p className="text-xs font-bold text-[#17251D] dark:text-[#EDF6F0]">Key Takeaways</p>
                    <ul
                      dir={result.targetLanguage === 'Arabic' ? 'rtl' : 'ltr'}
                      className="mt-2 space-y-1.5 text-xs text-[#33483C] dark:text-[#C5D8CC]"
                    >
                      {result.keyPoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-bold text-[#269442]">•</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <Languages className="h-8 w-8 text-[#269442] dark:text-[#4CD46E]" />
                <p className="mt-2 text-sm font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                  Ready for multilingual summarisation
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#486053] dark:text-[#9CB5A6]">
                  Select any target language above and click Summarise.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
