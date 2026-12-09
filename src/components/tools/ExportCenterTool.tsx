import { AlertCircle, Check, Copy, Download, FileDown, FileText, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  exportAsDocx,
  exportAsPdf,
  exportAsTxt,
  formatExportAsPlainText,
} from '../../lib/exportUtils.ts';
import type { ExportDocumentPayload, WorkspaceDraft } from '../../types.ts';

interface ExportCenterToolProps {
  activeExportPayload: ExportDocumentPayload | null;
  draft: WorkspaceDraft;
  onNotify: (message: string) => void;
}

export function ExportCenterTool({
  activeExportPayload,
  draft,
  onNotify,
}: ExportCenterToolProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [bulletsText, setBulletsText] = useState('');
  const [copied, setCopied] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadFromPayload = (payload: ExportDocumentPayload) => {
    setErrorMessage(null);
    setTitle(payload.title);
    setSubtitle(payload.subtitle || '');

    const paragraphBlocks: string[] = [];
    const bulletLines: string[] = [];
    for (const section of payload.sections) {
      if (section.heading) {
        paragraphBlocks.push(`## ${section.heading}`);
      }
      if (section.paragraphs?.length) {
        paragraphBlocks.push(...section.paragraphs);
      }
      if (section.bullets?.length) {
        bulletLines.push(...section.bullets);
      }
    }
    setBodyText(paragraphBlocks.join('\n\n'));
    setBulletsText(bulletLines.join('\n'));
  };

  useEffect(() => {
    if (activeExportPayload) {
      loadFromPayload(activeExportPayload);
    } else if (draft.summaryText.trim()) {
      loadFromPayload({
        title: draft.title.trim() || 'AI Summary Export',
        subtitle: `${draft.mode.toUpperCase()} Summary`,
        sections: [
          { heading: 'Summary', paragraphs: [draft.summaryText.trim()] },
          ...(draft.keyPoints.length > 0
            ? [{ heading: 'Key Points', bullets: draft.keyPoints }]
            : []),
        ],
      });
    }
  }, [activeExportPayload]);

  const buildPayload = (): ExportDocumentPayload => {
    const paragraphs = bodyText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    const bullets = bulletsText
      .split('\n')
      .map((b) => b.replace(/^[•\-*]\s*/, '').trim())
      .filter(Boolean);

    const sections = [];
    if (paragraphs.length > 0) {
      sections.push({ heading: 'Content', paragraphs });
    }
    if (bullets.length > 0) {
      sections.push({ heading: 'Key Points & Highlights', bullets });
    }

    return {
      title: title.trim() || 'AI Text Summariser Export',
      subtitle: subtitle.trim() || undefined,
      sections,
    };
  };

  const handleImportCurrentDraft = () => {
    if (!draft.summaryText.trim()) {
      setErrorMessage('Generate a summary in the main Summariser workspace first.');
      return;
    }
    loadFromPayload({
      title: draft.title.trim() || 'AI Summary Export',
      subtitle: `${draft.mode.toUpperCase()} Summary`,
      sections: [
        { heading: 'Summary', paragraphs: [draft.summaryText.trim()] },
        ...(draft.keyPoints.length > 0
          ? [{ heading: 'Key Points', bullets: draft.keyPoints }]
          : []),
      ],
    });
    onNotify('Imported current summary draft into Export Center.');
  };

  const handleCopy = async () => {
    setErrorMessage(null);
    try {
      const formatted = formatExportAsPlainText(buildPayload());
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      onNotify('Copied formatted document to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to copy content.');
    }
  };

  const handleTxt = () => {
    setErrorMessage(null);
    try {
      exportAsTxt(buildPayload());
      onNotify('Exported as TXT.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to export TXT.');
    }
  };

  const handlePdf = () => {
    setErrorMessage(null);
    try {
      exportAsPdf(buildPayload());
      onNotify('Exported as formatted PDF.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to export PDF.');
    }
  };

  const handleDocx = async () => {
    setErrorMessage(null);
    setIsExportingDocx(true);
    try {
      await exportAsDocx(buildPayload());
      onNotify('Exported as formatted DOCX.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to export DOCX.');
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              Export Center
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Download formatted summaries, study notes, quizzes, or transcripts as clean PDF, DOCX, or TXT files.
            </p>
          </div>

          <button
            type="button"
            onClick={handleImportCurrentDraft}
            className="inline-flex min-h-[38px] items-center gap-2 self-start rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] px-3.5 text-xs font-semibold text-[#17251D] hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0]"
          >
            <FileText className="h-3.5 w-3.5 text-[#269442] dark:text-[#4CD46E]" />
            <span>Load Current Summary Draft</span>
          </button>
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

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="export-title" className="block text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">
              Document Title
            </label>
            <input
              id="export-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter document title..."
              className="mt-1 h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3.5 text-sm text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
            />
          </div>

          <div>
            <label htmlFor="export-subtitle" className="block text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">
              Subtitle / Label (Optional)
            </label>
            <input
              id="export-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g., Medium Summary or Study Guide"
              className="mt-1 h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3.5 text-sm text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div>
            <label htmlFor="export-body" className="block text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">
              Main Content Paragraphs
            </label>
            <textarea
              id="export-body"
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Paste or edit the main text to export..."
              rows={10}
              className="mt-1 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-3.5 text-sm leading-relaxed text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
            />
          </div>

          <div>
            <label htmlFor="export-bullets" className="block text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">
              Bullet Points (One per line, optional)
            </label>
            <textarea
              id="export-bullets"
              value={bulletsText}
              onChange={(e) => setBulletsText(e.target.value)}
              placeholder="Enter bullet points, one per line..."
              rows={10}
              className="mt-1 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-3.5 text-sm leading-relaxed text-[#17251D] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2F0E7] pt-5 dark:border-[#243D2E]">
          <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">
            Exports preserve titles, section headings, paragraphs, and bullet lists cleanly.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#CFE3D6] bg-white px-4 text-xs font-semibold text-[#17251D] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0]"
            >
              {copied ? <Check className="h-4 w-4 text-[#269442]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied' : 'Copy to Clipboard'}</span>
            </button>

            <button
              type="button"
              onClick={handleTxt}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#CFE3D6] bg-white px-4 text-xs font-semibold text-[#17251D] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0]"
            >
              <FileDown className="h-4 w-4" />
              <span>Export TXT</span>
            </button>

            <button
              type="button"
              onClick={handleDocx}
              disabled={isExportingDocx}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#CFE3D6] bg-white px-4 text-xs font-semibold text-[#17251D] hover:bg-[#EFF7F2] disabled:opacity-60 dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0]"
            >
              {isExportingDocx ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>Export DOCX</span>
            </button>

            <button
              type="button"
              onClick={handlePdf}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#269442] px-5 text-xs font-semibold text-white hover:bg-[#1E7A36]"
            >
              <Download className="h-4 w-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
