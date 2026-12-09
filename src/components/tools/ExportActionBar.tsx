import { Check, Copy, Download, FileText, Loader2, Share2 } from 'lucide-react';
import { useState } from 'react';
import { exportAsDocx, exportAsPdf, exportAsTxt, formatExportAsPlainText } from '../../lib/exportUtils.ts';
import type { ExportDocumentPayload } from '../../types.ts';

interface ExportActionBarProps {
  payload: ExportDocumentPayload | null;
  onNotify: (message: string) => void;
  onSendToExportCenter?: (payload: ExportDocumentPayload) => void;
  onError?: (message: string) => void;
}

export function ExportActionBar({
  payload,
  onNotify,
  onSendToExportCenter,
  onError,
}: ExportActionBarProps) {
  const [copied, setCopied] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);

  const reportError = (err: unknown) => {
    const message = err instanceof Error ? err.message : 'Export failed. Please try again.';
    if (onError) {
      onError(message);
    } else {
      onNotify(message);
    }
  };

  const handleCopy = async () => {
    if (!payload) return;
    try {
      const text = formatExportAsPlainText(payload);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify('Formatted output copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      reportError(err);
    }
  };

  const handleTxt = () => {
    if (!payload) return;
    try {
      exportAsTxt(payload);
      onNotify('Downloaded as TXT.');
    } catch (err) {
      reportError(err);
    }
  };

  const handlePdf = () => {
    if (!payload) return;
    try {
      exportAsPdf(payload);
      onNotify('Downloaded as PDF.');
    } catch (err) {
      reportError(err);
    }
  };

  const handleDocx = async () => {
    if (!payload) return;
    setExportingDocx(true);
    try {
      await exportAsDocx(payload);
      onNotify('Downloaded as DOCX.');
    } catch (err) {
      reportError(err);
    } finally {
      setExportingDocx(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        disabled={!payload}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] bg-white px-3 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#EFF7F2] disabled:opacity-40 dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0] dark:hover:bg-[#223A2C]"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#269442] dark:text-[#4CD46E]" /> : <Copy className="h-3.5 w-3.5" />}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>

      <button
        type="button"
        onClick={handleTxt}
        disabled={!payload}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] bg-white px-3 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#EFF7F2] disabled:opacity-40 dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0] dark:hover:bg-[#223A2C]"
      >
        <FileText className="h-3.5 w-3.5" />
        <span>TXT</span>
      </button>

      <button
        type="button"
        onClick={handleDocx}
        disabled={!payload || exportingDocx}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] bg-white px-3 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#EFF7F2] disabled:opacity-40 dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0] dark:hover:bg-[#223A2C]"
      >
        {exportingDocx ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
        <span>DOCX</span>
      </button>

      <button
        type="button"
        onClick={handlePdf}
        disabled={!payload}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#269442] px-3 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#1E7A36] disabled:opacity-40 dark:bg-[#2BA34A] dark:hover:bg-[#23893D]"
      >
        <Download className="h-3.5 w-3.5" />
        <span>PDF</span>
      </button>

      {onSendToExportCenter && payload && (
        <button
          type="button"
          onClick={() => onSendToExportCenter(payload)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] px-3 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#EDF6F0] dark:hover:bg-[#1B3124]"
        >
          <Share2 className="h-3.5 w-3.5 text-[#269442] dark:text-[#4CD46E]" />
          <span>Export Center</span>
        </button>
      )}
    </div>
  );
}
