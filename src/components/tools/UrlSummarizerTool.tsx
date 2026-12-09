import { AlertCircle, Bookmark, ExternalLink, Globe, Loader2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import {
  ApiClientError,
  extractUrlArticleApi,
  generateSummaryApi,
  saveSummaryApi,
} from '../../lib/api.ts';
import type {
  ExportDocumentPayload,
  ExtractedArticleData,
  GeneratedSummary,
  SummaryMode,
  SummaryRecord,
  User,
} from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface UrlSummarizerToolProps {
  user: User | null;
  token: string | null;
  onRequireAuth: () => void;
  onSavedRecord: (record: SummaryRecord) => void;
  onNotify: (message: string) => void;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
}

const MODES: { id: SummaryMode; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
];

export function UrlSummarizerTool({
  user,
  token,
  onRequireAuth,
  onSavedRecord,
  onNotify,
  onSendToExportCenter,
}: UrlSummarizerToolProps) {
  const [urlInput, setUrlInput] = useState('');
  const [mode, setMode] = useState<SummaryMode>('medium');
  const [article, setArticle] = useState<ExtractedArticleData | null>(null);
  const [summary, setSummary] = useState<GeneratedSummary | null>(null);
  const [editableSummary, setEditableSummary] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleExtractOnly = async () => {
    setErrorMessage(null);
    if (!urlInput.trim()) {
      setErrorMessage('Please enter a public http:// or https:// article URL.');
      return;
    }

    setIsExtracting(true);
    setSummary(null);
    setEditableSummary('');
    setSavedId(null);
    try {
      const extracted = await extractUrlArticleApi(urlInput.trim());
      setArticle(extracted);
      onNotify(`Extracted ${extracted.wordCount.toLocaleString()} words from ${extracted.siteName}.`);
    } catch (err) {
      setArticle(null);
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to extract article from URL.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSummarizeArticle = async () => {
    setErrorMessage(null);
    if (!urlInput.trim()) {
      setErrorMessage('Please enter an article URL first.');
      return;
    }

    setIsSummarizing(true);
    setSavedId(null);
    try {
      let currentArticle = article;
      if (!currentArticle || currentArticle.url !== urlInput.trim()) {
        currentArticle = await extractUrlArticleApi(urlInput.trim());
        setArticle(currentArticle);
      }

      const result = await generateSummaryApi({
        sourceText: currentArticle.extractedText,
        mode,
        title: currentArticle.title,
      });
      setSummary(result);
      setEditableSummary(result.summaryText);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to summarize article URL.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleSave = async () => {
    if (!article || !summary || !editableSummary.trim()) return;
    if (!user || !token) {
      onRequireAuth();
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveSummaryApi(
        {
          title: summary.title,
          sourceText: article.extractedText,
          mode,
          summaryText: editableSummary.trim(),
          keyPoints: summary.keyPoints,
        },
        token
      );
      setSavedId(saved.id);
      onSavedRecord(saved);
      onNotify('Article summary saved to History.');
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to save summary.');
    } finally {
      setIsSaving(false);
    }
  };

  const exportPayload: ExportDocumentPayload | null =
    summary && editableSummary.trim()
      ? {
          title: summary.title,
          subtitle: `${mode.toUpperCase()} Article Summary`,
          sourceLabel: article?.finalUrl,
          sections: [
            { heading: 'Summary', paragraphs: [editableSummary.trim()] },
            ...(summary.keyPoints.length > 0
              ? [{ heading: 'Key Points', bullets: summary.keyPoints }]
              : []),
          ],
        }
      : null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
          URL Article Summarizer
        </h2>
        <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
          Fetch readable article content from a public webpage, strip navigation and ads, and summarize it cleanly.
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5C7867]" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/articles/research-overview"
              className="h-11 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 pr-3.5 pl-10 text-sm text-[#17251D] placeholder:text-[#6B8475] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              onClick={handleExtractOnly}
              disabled={isExtracting || isSummarizing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#CFE3D6] bg-white px-4 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#EFF7F2] disabled:opacity-50 dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0]"
            >
              {isExtracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              <span>Extract Text</span>
            </button>

            <button
              type="button"
              onClick={handleSummarizeArticle}
              disabled={isExtracting || isSummarizing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#1E7A36] disabled:opacity-50"
            >
              {isSummarizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              <span>{isSummarizing ? 'Summarising...' : 'Summarise URL'}</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <p>{errorMessage}</p>
          </div>
        )}
      </div>

      {article && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="flex flex-col rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
            <div className="flex items-start justify-between gap-2 border-b border-[#E2F0E7] pb-3 dark:border-[#243D2E]">
              <div>
                <p className="text-xs font-bold text-[#269442] uppercase dark:text-[#4CD46E]">
                  Extracted Article · {article.siteName}
                </p>
                <h3 className="mt-1 font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                  {article.title}
                </h3>
                <p className="mt-0.5 text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                  {article.wordCount.toLocaleString()} words extracted
                </p>
              </div>
              <a
                href={article.finalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#CFE3D6] px-2.5 py-1.5 text-xs font-semibold text-[#486053] hover:text-[#17251D] dark:border-[#243D2E] dark:text-[#9CB5A6]"
              >
                <span>Open</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="mt-4 max-h-96 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#33483C] dark:text-[#C5D8CC]">
              {article.extractedText}
            </div>
          </div>

          <div className="flex flex-col rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2F0E7] pb-3 dark:border-[#243D2E]">
              <h3 className="font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                Article Summary
              </h3>
              {summary && (
                <div className="flex flex-wrap items-center gap-2">
                  <ExportActionBar
                    payload={exportPayload}
                    onNotify={onNotify}
                    onSendToExportCenter={onSendToExportCenter}
                    onError={setErrorMessage}
                  />
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#17251D] px-3 text-xs font-semibold text-white dark:bg-[#2BA34A]"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>{savedId ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              )}
            </div>

            {summary ? (
              <div className="mt-4 space-y-4">
                <textarea
                  value={editableSummary}
                  onChange={(e) => setEditableSummary(e.target.value)}
                  rows={10}
                  className="w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-3.5 text-sm leading-relaxed text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
                />
                {summary.keyPoints.length > 0 && (
                  <ul className="space-y-1.5 rounded-xl bg-[#E2F0E7]/60 p-3.5 text-xs text-[#33483C] dark:bg-[#182A20] dark:text-[#C5D8CC]">
                    {summary.keyPoints.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-bold text-[#269442]">•</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
                <p className="text-sm font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                  Extracted article ready
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#486053] dark:text-[#9CB5A6]">
                  Click Summarise URL to generate a {mode} summary of this article.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
