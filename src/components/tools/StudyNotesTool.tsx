import { AlertCircle, BookMarked, CheckCircle2, Loader2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, generateStudyNotesApi } from '../../lib/api.ts';
import { countWords, SAMPLE_DOCUMENTS } from '../../lib/textMetrics.ts';
import type { ExportDocumentPayload, StudyNotesResult } from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface StudyNotesToolProps {
  initialText?: string;
  onNotify: (message: string) => void;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
}

export function StudyNotesTool({
  initialText = '',
  onNotify,
  onSendToExportCenter,
}: StudyNotesToolProps) {
  const [sourceText, setSourceText] = useState(initialText);
  const [titleHint, setTitleHint] = useState('');
  const [notes, setNotes] = useState<StudyNotesResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGenerate = async () => {
    setErrorMessage(null);
    const trimmed = sourceText.trim();
    if (trimmed.length < 100 || countWords(trimmed) < 8) {
      setErrorMessage('Please enter at least 100 characters and 8 words to build structured study notes.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await generateStudyNotesApi({
        sourceText: trimmed,
        title: titleHint.trim() || undefined,
      });
      setNotes(data);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to generate study notes.');
    } finally {
      setIsLoading(false);
    }
  };

  const exportPayload: ExportDocumentPayload | null = notes
    ? {
        title: notes.title,
        subtitle: 'Structured AI Study Notes',
        sections: [
          { heading: 'Overview', paragraphs: [notes.overview] },
          ...notes.sections.map((section) => ({
            heading: section.heading,
            paragraphs: [section.summary],
            bullets: [
              ...section.keyConcepts.map((c) => `Concept: ${c}`),
              ...section.definitions.map((d) => `${d.term}: ${d.definition}`),
              ...section.formulasOrFacts.map((f) => `Fact / Formula: ${f}`),
            ],
          })),
          { heading: 'Quick Revision Checklist', bullets: notes.quickRevision },
        ],
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              AI Study Notes Generator
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Transform lectures, textbook chapters, or papers into topic headings, definitions, facts, and a quick revision guide.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setTitleHint(SAMPLE_DOCUMENTS[1].title);
              setSourceText(SAMPLE_DOCUMENTS[1].text);
            }}
            className="self-start rounded-xl border border-[#CFE3D6] px-3 py-2 text-xs font-semibold text-[#486053] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#9CB5A6]"
          >
            Load Study Sample
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <input
            type="text"
            value={titleHint}
            onChange={(e) => setTitleHint(e.target.value)}
            placeholder="Optional subject or chapter title..."
            className="h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3.5 text-sm text-[#17251D] placeholder:text-[#6B8475] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
          />

          <div className="rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-4 dark:border-[#243D2E] dark:bg-[#0C1510]">
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste lecture notes, chapter excerpts, or study material here..."
              rows={8}
              className="w-full resize-y bg-transparent text-sm leading-relaxed text-[#17251D] placeholder:text-[#6B8475] focus:outline-none dark:text-[#EDF6F0]"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#CFE3D6] pt-3 dark:border-[#243D2E]">
              <span className="text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                {countWords(sourceText)} words · {sourceText.length} characters
              </span>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isLoading}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                <span>{isLoading ? 'Organizing Notes...' : 'Generate Study Notes'}</span>
              </button>
            </div>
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

      {notes && (
        <div className="space-y-5 rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
          <div className="flex flex-col gap-3 border-b border-[#E2F0E7] pb-4 dark:border-[#243D2E] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <BookMarked className="h-5 w-5 text-[#269442] dark:text-[#4CD46E]" />
              <h3 className="font-display text-lg font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
                {notes.title}
              </h3>
            </div>
            <ExportActionBar
              payload={exportPayload}
              onNotify={onNotify}
              onSendToExportCenter={onSendToExportCenter}
              onError={setErrorMessage}
            />
          </div>

          <div className="rounded-xl bg-[#EFF7F2] p-4 dark:bg-[#0C1510]">
            <p className="text-xs font-bold text-[#269442] uppercase dark:text-[#4CD46E]">Overview</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#17251D] dark:text-[#EDF6F0]">
              {notes.overview}
            </p>
          </div>

          <div className="space-y-4">
            {notes.sections.map((section, idx) => (
              <article
                key={idx}
                className="rounded-xl border border-[#CFE3D6] p-4 dark:border-[#243D2E]"
              >
                <h4 className="font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                  {idx + 1}. {section.heading}
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                  {section.summary}
                </p>

                {section.keyConcepts.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-bold text-[#17251D] dark:text-[#EDF6F0]">Key Concepts</p>
                    <ul className="mt-1.5 space-y-1 text-sm text-[#33483C] dark:text-[#C5D8CC]">
                      {section.keyConcepts.map((concept, cIdx) => (
                        <li key={cIdx} className="flex items-start gap-2">
                          <span className="font-bold text-[#269442]">•</span>
                          <span>{concept}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {section.definitions.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {section.definitions.map((def, dIdx) => (
                      <div
                        key={dIdx}
                        className="rounded-lg bg-[#EFF7F2]/80 p-3 dark:bg-[#0C1510]"
                      >
                        <p className="text-xs font-bold text-[#17251D] dark:text-[#EDF6F0]">{def.term}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                          {def.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {section.formulasOrFacts.length > 0 && (
                  <div className="mt-3 rounded-lg border border-[#CFE3D6] bg-[#E2F0E7]/50 p-3 dark:border-[#243D2E] dark:bg-[#182A20]">
                    <p className="text-xs font-bold text-[#17251D] dark:text-[#EDF6F0]">
                      Key Facts &amp; Formulas
                    </p>
                    <ul className="mt-1 space-y-1 font-mono text-xs text-[#17251D] dark:text-[#EDF6F0]">
                      {section.formulasOrFacts.map((fact, fIdx) => (
                        <li key={fIdx}>— {fact}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="rounded-xl border border-[#CFE3D6] bg-[#E2F0E7]/70 p-4 dark:border-[#243D2E] dark:bg-[#182A20]">
            <p className="text-xs font-bold text-[#17251D] uppercase dark:text-[#EDF6F0]">
              Quick Revision Summary
            </p>
            <ul className="mt-2 space-y-1.5">
              {notes.quickRevision.map((item, rIdx) => (
                <li key={rIdx} className="flex items-start gap-2 text-sm text-[#17251D] dark:text-[#EDF6F0]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#269442] dark:text-[#4CD46E]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
