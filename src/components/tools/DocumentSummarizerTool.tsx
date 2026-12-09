import {
  AlertCircle,
  Bookmark,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Loader2,
  Wand2,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import {
  ApiClientError,
  extractDocumentApi,
  generateSummaryApi,
  saveSummaryApi,
} from '../../lib/api.ts';
import type {
  ExportDocumentPayload,
  ExtractedDocumentData,
  GeneratedSummary,
  SummaryMode,
  SummaryRecord,
  User,
} from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface DocumentSummarizerToolProps {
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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentSummarizerTool({
  user,
  token,
  onRequireAuth,
  onSavedRecord,
  onNotify,
  onSendToExportCenter,
}: DocumentSummarizerToolProps) {
  const [extractedDoc, setExtractedDoc] = useState<ExtractedDocumentData | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [mode, setMode] = useState<SummaryMode>('medium');
  const [summary, setSummary] = useState<GeneratedSummary | null>(null);
  const [editableSummary, setEditableSummary] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('File exceeds the 10 MB upload limit.');
      return;
    }

    setIsExtracting(true);
    setSummary(null);
    setEditableSummary('');
    setSavedId(null);
    try {
      const parsed = await extractDocumentApi(file);
      setExtractedDoc(parsed);
      setShowPreview(true);
      onNotify(`Extracted ${parsed.wordCount.toLocaleString()} words from ${parsed.fileName}.`);
    } catch (err) {
      setExtractedDoc(null);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to extract text from the uploaded document.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSummarize = async () => {
    if (!extractedDoc) {
      setErrorMessage('Upload a PDF, DOCX, or TXT file first.');
      return;
    }
    if (extractedDoc.extractedText.trim().length < 100) {
      setErrorMessage('The extracted document has fewer than 100 characters of readable text.');
      return;
    }

    setErrorMessage(null);
    setIsSummarizing(true);
    setSavedId(null);
    try {
      const titleHint = extractedDoc.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      const result = await generateSummaryApi({
        sourceText: extractedDoc.extractedText,
        mode,
        title: titleHint,
      });
      setSummary(result);
      setEditableSummary(result.summaryText);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Unable to summarize this document right now.'
      );
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleSave = async () => {
    if (!extractedDoc || !summary || !editableSummary.trim()) return;
    if (!user || !token) {
      onRequireAuth();
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const saved = await saveSummaryApi(
        {
          title: summary.title,
          sourceText: extractedDoc.extractedText.slice(0, 60000),
          mode,
          summaryText: editableSummary.trim(),
          keyPoints: summary.keyPoints,
        },
        token
      );
      setSavedId(saved.id);
      onSavedRecord(saved);
      onNotify('Document summary saved to History.');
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
          subtitle: `${mode.toUpperCase()} Document Summary`,
          sourceLabel: extractedDoc?.fileName,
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
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              PDF / DOCX / TXT Summarizer
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Upload a document up to 10 MB, preview the extracted text, and summarize at your preferred length.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    mode === m.id
                      ? 'bg-[#269442] text-white'
                      : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:text-[#EDF6F0]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isExtracting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
            >
              {isExtracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              <span>{isExtracting ? 'Extracting...' : 'Upload PDF / DOCX / TXT'}</span>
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

        {extractedDoc ? (
          <div className="mt-5 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 p-4 dark:border-[#243D2E] dark:bg-[#0C1510]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                    {extractedDoc.fileName}
                  </p>
                  <p className="text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                    {extractedDoc.fileType.toUpperCase()} · {formatFileSize(extractedDoc.fileSize)} ·{' '}
                    {extractedDoc.pageCount} {extractedDoc.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                    {extractedDoc.wordCount.toLocaleString()} words
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] bg-white px-3 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#EDF6F0]"
                >
                  {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showPreview ? 'Hide Text Preview' : 'Preview Extracted Text'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSummarize}
                  disabled={isSummarizing}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
                >
                  {isSummarizing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                  <span>{isSummarizing ? 'Summarising...' : 'Generate Summary'}</span>
                </button>
              </div>
            </div>

            {showPreview && (
              <div className="mt-4 max-h-60 overflow-y-auto rounded-xl border border-[#CFE3D6] bg-white p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#33483C] dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#C5D8CC]">
                {extractedDoc.extractedText}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CFE3D6] bg-[#EFF7F2]/50 px-6 py-10 text-center dark:border-[#243D2E] dark:bg-[#0C1510]/60">
            <FileUp className="h-8 w-8 text-[#269442] dark:text-[#4CD46E]" />
            <p className="mt-3 text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
              Upload a PDF, DOCX, or TXT document to begin
            </p>
            <p className="mt-1 max-w-md text-xs text-[#486053] dark:text-[#9CB5A6]">
              Supports text-based PDFs, Word (.docx) files, and plain text documents up to 10 MB.
            </p>
          </div>
        )}
      </div>

      {summary && (
        <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
          <div className="flex flex-col gap-3 border-b border-[#E2F0E7] pb-4 dark:border-[#243D2E] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-[#17251D] dark:text-[#EDF6F0]">
                {summary.title}
              </h3>
              <p className="mt-0.5 text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                {summary.metrics.summaryWords.toLocaleString()} words · {summary.metrics.compressionPercent}% shorter
              </p>
            </div>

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
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#17251D] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#24392D] disabled:opacity-50 dark:bg-[#2BA34A]"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bookmark className="h-3.5 w-3.5" />}
                <span>{savedId ? 'Saved' : 'Save Summary'}</span>
              </button>
            </div>
          </div>

          <textarea
            value={editableSummary}
            onChange={(e) => setEditableSummary(e.target.value)}
            rows={8}
            className="mt-4 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-4 text-[15px] leading-relaxed text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
          />

          {summary.keyPoints.length > 0 && (
            <div className="mt-4 rounded-xl bg-[#E2F0E7]/60 p-4 dark:bg-[#182A20]">
              <p className="text-xs font-bold text-[#17251D] dark:text-[#EDF6F0]">Key Takeaways</p>
              <ul className="mt-2 space-y-1.5 text-sm text-[#33483C] dark:text-[#C5D8CC]">
                {summary.keyPoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-bold text-[#269442] dark:text-[#4CD46E]">•</span>
                    <span>{pt}</span>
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
