import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import type { ExportDocumentPayload } from '../types.ts';

function sanitizeFileSlug(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[^a-z0-9-_]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return cleaned || 'ai_text_summariser_export';
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function validateExportPayload(payload: ExportDocumentPayload): void {
  const hasContent = payload.sections.some(
    (s) =>
      Boolean(s.heading?.trim()) ||
      (s.paragraphs && s.paragraphs.some((p) => p.trim().length > 0)) ||
      (s.bullets && s.bullets.some((b) => b.trim().length > 0))
  );

  if (!payload.title.trim() && !hasContent) {
    throw new Error('Cannot export empty content. Generate or enter content before exporting.');
  }
  if (!hasContent) {
    throw new Error('Cannot export empty content. Please add body text or bullet points first.');
  }
}

export function formatExportAsPlainText(payload: ExportDocumentPayload): string {
  validateExportPayload(payload);
  const lines: string[] = [];

  lines.push(payload.title.trim() || 'AI Text Summariser Export');
  if (payload.subtitle?.trim()) {
    lines.push(payload.subtitle.trim());
  }
  if (payload.sourceLabel?.trim()) {
    lines.push(`Source: ${payload.sourceLabel.trim()}`);
  }
  lines.push(`Exported: ${new Date().toLocaleString()}`);
  lines.push('='.repeat(48));
  lines.push('');

  for (const section of payload.sections) {
    if (section.heading?.trim()) {
      lines.push(section.heading.trim().toUpperCase());
      lines.push('-'.repeat(Math.min(40, section.heading.trim().length)));
    }
    if (section.paragraphs) {
      for (const p of section.paragraphs) {
        if (p.trim()) {
          lines.push(p.trim());
          lines.push('');
        }
      }
    }
    if (section.bullets) {
      for (const b of section.bullets) {
        if (b.trim()) {
          lines.push(`• ${b.trim()}`);
        }
      }
      if (section.bullets.length > 0) {
        lines.push('');
      }
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function exportAsTxt(payload: ExportDocumentPayload): void {
  const content = formatExportAsPlainText(payload);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, `${sanitizeFileSlug(payload.title)}.txt`);
}

export function exportAsPdf(payload: ExportDocumentPayload): void {
  validateExportPayload(payload);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const maxWidth = pageWidth - marginX * 2;
  let cursorY = 54;

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageHeight - 54) {
      doc.addPage();
      cursorY = 54;
    }
  };

  // Document Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(23, 37, 29);
  const titleLines = doc.splitTextToSize(payload.title.trim() || 'AI Text Summariser Export', maxWidth) as string[];
  ensureSpace(titleLines.length * 22);
  doc.text(titleLines, marginX, cursorY);
  cursorY += titleLines.length * 22 + 4;

  // Subtitle / Meta
  const metaParts = [payload.subtitle?.trim(), payload.sourceLabel?.trim()].filter(Boolean) as string[];
  if (metaParts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(72, 96, 83);
    const metaLines = doc.splitTextToSize(metaParts.join('  •  '), maxWidth) as string[];
    ensureSpace(metaLines.length * 14);
    doc.text(metaLines, marginX, cursorY);
    cursorY += metaLines.length * 14 + 6;
  }

  // Divider line
  doc.setDrawColor(207, 227, 214);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 18;

  for (const section of payload.sections) {
    if (section.heading?.trim()) {
      ensureSpace(26);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(38, 148, 66);
      const headingLines = doc.splitTextToSize(section.heading.trim(), maxWidth) as string[];
      doc.text(headingLines, marginX, cursorY);
      cursorY += headingLines.length * 17 + 4;
    }

    if (section.paragraphs) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 35);
      for (const para of section.paragraphs) {
        if (!para.trim()) continue;
        const wrapped = doc.splitTextToSize(para.trim(), maxWidth) as string[];
        for (const line of wrapped) {
          ensureSpace(16);
          doc.text(line, marginX, cursorY);
          cursorY += 16;
        }
        cursorY += 6;
      }
    }

    if (section.bullets) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 35);
      for (const bullet of section.bullets) {
        if (!bullet.trim()) continue;
        const wrapped = doc.splitTextToSize(bullet.trim(), maxWidth - 18) as string[];
        for (let i = 0; i < wrapped.length; i += 1) {
          ensureSpace(16);
          const prefix = i === 0 ? '•  ' : '   ';
          doc.text(`${prefix}${wrapped[i]}`, marginX + 6, cursorY);
          cursorY += 16;
        }
        cursorY += 4;
      }
      cursorY += 6;
    }
  }

  doc.save(`${sanitizeFileSlug(payload.title)}.pdf`);
}

export async function exportAsDocx(payload: ExportDocumentPayload): Promise<void> {
  validateExportPayload(payload);
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      text: payload.title.trim() || 'AI Text Summariser Export',
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    })
  );

  if (payload.subtitle?.trim() || payload.sourceLabel?.trim()) {
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: [payload.subtitle?.trim(), payload.sourceLabel?.trim()].filter(Boolean).join(' • '),
            color: '486053',
            size: 20,
          }),
        ],
      })
    );
  }

  for (const section of payload.sections) {
    if (section.heading?.trim()) {
      children.push(
        new Paragraph({
          text: section.heading.trim(),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
        })
      );
    }

    if (section.paragraphs) {
      for (const para of section.paragraphs) {
        if (!para.trim()) continue;
        children.push(
          new Paragraph({
            text: para.trim(),
            spacing: { after: 140 },
          })
        );
      }
    }

    if (section.bullets) {
      for (const bullet of section.bullets) {
        if (!bullet.trim()) continue;
        children.push(
          new Paragraph({
            text: bullet.trim(),
            bullet: { level: 0 },
            spacing: { after: 80 },
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${sanitizeFileSlug(payload.title)}.docx`);
}
