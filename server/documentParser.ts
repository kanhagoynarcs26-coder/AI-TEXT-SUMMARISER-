import path from 'node:path';
import mammoth from 'mammoth';
import { AppError, type DocumentFileType, type DocumentPage } from './types.ts';
import { countWords, normalizeWhitespace } from './validators.ts';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_PAGES = 150;
export const MAX_EXTRACTED_CHARS = 120000;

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
    const head = buffer.subarray(0, Math.min(32, buffer.length)).toString('ascii');
    return head.includes('%PDF-');
  }

  if (expectedType === 'docx') {
    if (buffer.length < 4) return false;
    const isPkLocal =
      buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    const isPkEmpty =
      buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x05 && buffer[3] === 0x06;
    return isPkLocal || isPkEmpty;
  }

  // TXT: Reject NUL bytes and common binary headers
  const sample = buffer.subarray(0, Math.min(4096, buffer.length));
  if (sample.includes(0x00)) {
    return false;
  }
  const headAscii = sample.subarray(0, 16).toString('ascii');
  if (headAscii.startsWith('%PDF-')) return false;
  if (sample.length >= 4 && sample[0] === 0x50 && sample[1] === 0x4b && sample[2] === 0x03 && sample[3] === 0x04) {
    return false;
  }
  if (sample.length >= 4 && sample[0] === 0x89 && sample[1] === 0x50 && sample[2] === 0x4e && sample[3] === 0x47) {
    return false;
  }
  return true;
}

function segmentTextIntoLogicalPages(text: string, charsPerSection = 3200): DocumentPage[] {
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  if (paragraphs.length === 0) return [];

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
  let pdfjsLib: typeof import('pdfjs-dist/legacy/build/pdf.mjs');
  try {
    pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  } catch {
    throw new AppError(500, 'PDF_PARSER_UNAVAILABLE', 'PDF parser initialization failed on the server.');
  }

  let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
  let pdfDocument: Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>;
  try {
    loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      useWorkerFetch: false,
      disableFontFace: true,
      verbosity: 0,
    });
    pdfDocument = await loadingTask.promise;
  } catch (err: unknown) {
    const errName = (err as { name?: string })?.name || '';
    const errMsg = (err as { message?: string })?.message || '';
    if (errName === 'PasswordException' || errMsg.toLowerCase().includes('password')) {
      throw new AppError(
        400,
        'ENCRYPTED_PDF_UNSUPPORTED',
        'This PDF is password-protected or encrypted. Please upload an unlocked PDF.'
      );
    }
    throw new AppError(
      400,
      'CORRUPTED_DOCUMENT',
      'Unable to read this PDF file. It appears corrupted or malformed.'
    );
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
        if (textItem.hasEOL) {
          chunks.push('\n');
        }
        if (y !== null) {
          lastY = y;
        }
      }

      const cleaned = normalizeWhitespace(chunks.join(' '));
      if (cleaned) {
        pages.push({ pageNumber: pageIndex, text: cleaned });
      }
    }

    const totalNonWhitespace = pages.reduce(
      (sum, page) => sum + page.text.replace(/\s+/g, '').length,
      0
    );
    if (totalNonWhitespace < 30) {
      throw new AppError(
        422,
        'SCANNED_PDF_UNSUPPORTED',
        'This PDF contains little or no selectable text (it may be a scanned image). Please upload a text-based PDF, DOCX, or TXT file.'
      );
    }

    return { pages, totalPageCount };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      400,
      'CORRUPTED_DOCUMENT',
      'Unable to extract text from this PDF file. Please verify the file is not damaged.'
    );
  } finally {
    try {
      await loadingTask?.destroy();
    } catch {
      // Ignore cleanup errors
    }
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
    throw new AppError(
      400,
      'UNSUPPORTED_FILE_TYPE',
      'Unsupported file format. Please upload a PDF, DOCX, or TXT document.'
    );
  }

  const fileSize = params.buffer.length;
  if (fileSize === 0) {
    throw new AppError(400, 'EMPTY_FILE', 'The uploaded file is empty.');
  }
  if (fileSize > MAX_UPLOAD_BYTES) {
    throw new AppError(
      413,
      'FILE_TOO_LARGE',
      `File size exceeds the ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB upload limit.`
    );
  }

  const normalizedMime = (params.mimeType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MIMES[fileType].has(normalizedMime)) {
    throw new AppError(
      400,
      'UNSUPPORTED_MIME_TYPE',
      `Invalid MIME type "${normalizedMime}" for .${fileType} upload.`
    );
  }

  if (!verifyMagicBytes(params.buffer, fileType)) {
    throw new AppError(
      400,
      'INVALID_FILE_SIGNATURE',
      `The uploaded file contents do not match a valid .${fileType.toUpperCase()} document.`
    );
  }

  let pages: DocumentPage[] = [];
  let pageCount = 1;

  if (fileType === 'pdf') {
    const pdfResult = await extractPdfPages(params.buffer);
    pages = pdfResult.pages;
    pageCount = pdfResult.totalPageCount;
  } else if (fileType === 'docx') {
    let rawDocxText = '';
    try {
      const result = await mammoth.extractRawText({ buffer: params.buffer });
      rawDocxText = normalizeWhitespace(result.value || '');
    } catch {
      throw new AppError(
        400,
        'CORRUPTED_DOCUMENT',
        'Unable to read this DOCX file. Make sure it is a valid Word (.docx) document.'
      );
    }
    if (rawDocxText.replace(/\s+/g, '').length < 20) {
      throw new AppError(
        422,
        'EMPTY_DOCUMENT_TEXT',
        'No readable text was found inside this DOCX document.'
      );
    }
    pages = segmentTextIntoLogicalPages(rawDocxText);
    pageCount = Math.max(1, pages.length);
  } else {
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(params.buffer).replace(/^\uFEFF/, '');
    const cleaned = normalizeWhitespace(decoded);
    if (cleaned.replace(/\s+/g, '').length < 20) {
      throw new AppError(
        422,
        'EMPTY_DOCUMENT_TEXT',
        'The uploaded TXT file contains insufficient readable text.'
      );
    }
    pages = segmentTextIntoLogicalPages(cleaned);
    pageCount = Math.max(1, pages.length);
  }

  const joinedText = pages.map((p) => p.text).join('\n\n');
  const truncated = joinedText.length > MAX_EXTRACTED_CHARS;
  const extractedText = truncated ? joinedText.slice(0, MAX_EXTRACTED_CHARS) : joinedText;

  // Trim pages cleanly if document exceeded MAX_EXTRACTED_CHARS
  let remaining = MAX_EXTRACTED_CHARS;
  const boundedPages: DocumentPage[] = [];
  for (const page of pages) {
    if (remaining <= 0) break;
    if (page.text.length <= remaining) {
      boundedPages.push(page);
      remaining -= page.text.length + 2;
    } else {
      boundedPages.push({ pageNumber: page.pageNumber, text: page.text.slice(0, remaining) });
      remaining = 0;
    }
  }

  return {
    fileName: safeName,
    fileSize,
    fileType,
    pageCount,
    pages: boundedPages,
    extractedText,
    wordCount: countWords(extractedText),
    charCount: extractedText.length,
    truncated,
  };
}
