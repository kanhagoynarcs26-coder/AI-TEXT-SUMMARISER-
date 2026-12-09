import path from 'node:path';
import mammoth from 'mammoth';
import { countWords, HttpError, normalizeWhitespace } from '../validators/summaryValidator.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 150;
export const MAX_EXTRACTED_CHARS = 120000;

export type DocumentFileType = 'pdf' | 'docx' | 'txt';

export interface DocumentPage {
  pageNumber: number;
  text: string;
}

export interface ParsedDocumentResult {
  fileName: string;
  fileSize: number;
  fileType: DocumentFileType;
  pageCount: number;
  pages: DocumentPage[];
  extractedText: string;
  wordCount: number;
  charCount: number;
  truncated: boolean;
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);
const ALLOWED_MIMES: Record<DocumentFileType, Set<string>> = {
  pdf: new Set(['application/pdf', 'application/x-pdf', 'application/octet-stream']),
  docx: new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream',
  ]),
  txt: new Set(['text/plain', 'text/markdown', 'application/octet-stream']),
};

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'document').replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_').trim();
  return base.slice(0, 180) || 'document';
}

function detectExtensionType(fileName: string): DocumentFileType | null {
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return null;
  if (ext === '.pdf') return 'pdf';
  if (ext === '.docx') return 'docx';
  return 'txt';
}

export function verifyMagicBytes(buffer: Buffer, expectedType: DocumentFileType): boolean {
  if (buffer.length === 0) return false;
  if (expectedType === 'pdf') {
    return buffer.subarray(0, Math.min(32, buffer.length)).toString('ascii').includes('%PDF-');
  }
  if (expectedType === 'docx') {
    if (buffer.length < 4) return false;
    return (
      (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) ||
      (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x05 && buffer[3] === 0x06)
    );
  }
  const sample = buffer.subarray(0, Math.min(4096, buffer.length));
  if (sample.includes(0x00)) return false;
  const headAscii = sample.subarray(0, 16).toString('ascii');
  if (headAscii.startsWith('%PDF-')) return false;
  if (sample.length >= 4 && sample[0] === 0x50 && sample[1] === 0x4b && sample[2] === 0x03 && sample[3] === 0x04) {
    return false;
  }
  return true;
}

function segmentTextIntoLogicalPages(text: string, charsPerSection = 3200): DocumentPage[] {
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const pages: DocumentPage[] = [];
  let current = '';
  for (const para of paragraphs) {
    if (current && current.length + para.length + 2 > charsPerSection) {
      pages.push({ pageNumber: pages.length + 1, text: current.trim() });
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current.trim()) {
    pages.push({ pageNumber: pages.length + 1, text: current.trim() });
  }
  return pages;
}

async function extractPdfPages(buffer: Buffer): Promise<{ pages: DocumentPage[]; totalPageCount: number }> {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    disableFontFace: true,
    verbosity: 0,
  });
  let pdfDocument: Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>;
  try {
    pdfDocument = await loadingTask.promise;
  } catch (err: unknown) {
    const errName = (err as { name?: string })?.name || '';
    if (errName === 'PasswordException') {
      throw new HttpError(400, 'ENCRYPTED_PDF_UNSUPPORTED', 'Password-protected PDFs are not supported.');
    }
    throw new HttpError(400, 'CORRUPTED_DOCUMENT', 'Unable to read this PDF file. It may be corrupted.');
  }

  try {
    const totalPageCount = pdfDocument.numPages;
    const pagesToRead = Math.min(totalPageCount, MAX_PDF_PAGES);
    const pages: DocumentPage[] = [];

    for (let pageIndex = 1; pageIndex <= pagesToRead; pageIndex += 1) {
      const page = await pdfDocument.getPage(pageIndex);
      const textContent = await page.getTextContent();
      const chunks: string[] = [];
      let lastY: number | null = null;
      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        const textItem = item as { str: string; transform?: number[]; hasEOL?: boolean };
        const y = Array.isArray(textItem.transform) ? textItem.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          chunks.push('\n');
        }
        chunks.push(textItem.str);
        if (textItem.hasEOL) chunks.push('\n');
        if (y !== null) lastY = y;
      }
      const cleaned = normalizeWhitespace(chunks.join(' '));
      if (cleaned) {
        pages.push({ pageNumber: pageIndex, text: cleaned });
      }
    }

    const totalNonWhitespace = pages.reduce((sum, p) => sum + p.text.replace(/\s+/g, '').length, 0);
    if (totalNonWhitespace < 30) {
      throw new HttpError(
        422,
        'SCANNED_PDF_UNSUPPORTED',
        'This PDF appears to be scanned or image-based with no selectable text.'
      );
    }

    return { pages, totalPageCount };
  } finally {
    await loadingTask.destroy().catch(() => undefined);
  }
}

export async function parseUploadedDocument(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<ParsedDocumentResult> {
  const safeName = sanitizeFileName(params.fileName);
  const fileType = detectExtensionType(safeName);
  if (!fileType) {
    throw new HttpError(400, 'UNSUPPORTED_FILE_TYPE', 'Please upload a PDF, DOCX, or TXT file.');
  }
  const fileSize = params.buffer.length;
  if (fileSize === 0) {
    throw new HttpError(400, 'EMPTY_FILE', 'The uploaded file is empty.');
  }
  if (fileSize > MAX_UPLOAD_BYTES) {
    throw new HttpError(413, 'FILE_TOO_LARGE', 'File size exceeds the 10 MB upload limit.');
  }
  const normalizedMime = (params.mimeType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MIMES[fileType].has(normalizedMime)) {
    throw new HttpError(400, 'UNSUPPORTED_MIME_TYPE', `Invalid MIME type "${normalizedMime}".`);
  }
  if (!verifyMagicBytes(params.buffer, fileType)) {
    throw new HttpError(400, 'INVALID_FILE_SIGNATURE', `Invalid .${fileType.toUpperCase()} file signature.`);
  }

  let pages: DocumentPage[] = [];
  let pageCount = 1;

  if (fileType === 'pdf') {
    const res = await extractPdfPages(params.buffer);
    pages = res.pages;
    pageCount = res.totalPageCount;
  } else if (fileType === 'docx') {
    const result = await mammoth.extractRawText({ buffer: params.buffer });
    const text = normalizeWhitespace(result.value || '');
    if (text.replace(/\s+/g, '').length < 20) {
      throw new HttpError(422, 'EMPTY_DOCUMENT_TEXT', 'No readable text found inside this DOCX file.');
    }
    pages = segmentTextIntoLogicalPages(text);
    pageCount = Math.max(1, pages.length);
  } else {
    const text = normalizeWhitespace(
      new TextDecoder('utf-8', { fatal: false }).decode(params.buffer).replace(/^\uFEFF/, '')
    );
    if (text.replace(/\s+/g, '').length < 20) {
      throw new HttpError(422, 'EMPTY_DOCUMENT_TEXT', 'The uploaded TXT file contains insufficient text.');
    }
    pages = segmentTextIntoLogicalPages(text);
    pageCount = Math.max(1, pages.length);
  }

  const joined = pages.map((p) => p.text).join('\n\n');
  const truncated = joined.length > MAX_EXTRACTED_CHARS;
  const extractedText = truncated ? joined.slice(0, MAX_EXTRACTED_CHARS) : joined;

  return {
    fileName: safeName,
    fileSize,
    fileType,
    pageCount,
    pages,
    extractedText,
    wordCount: countWords(extractedText),
    charCount: extractedText.length,
    truncated,
  };
}
