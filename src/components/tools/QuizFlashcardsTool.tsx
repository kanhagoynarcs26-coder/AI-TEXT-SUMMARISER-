import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Loader2,
  RotateCcw,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, generateQuizApi } from '../../lib/api.ts';
import { countWords, SAMPLE_DOCUMENTS } from '../../lib/textMetrics.ts';
import type {
  ExportDocumentPayload,
  ItemCountOption,
  QuizAndFlashcardsResult,
} from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface QuizFlashcardsToolProps {
  initialText?: string;
  onNotify: (message: string) => void;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
}

const COUNTS: ItemCountOption[] = [5, 10, 15];

export function QuizFlashcardsTool({
  initialText = '',
  onNotify,
  onSendToExportCenter,
}: QuizFlashcardsToolProps) {
  const [sourceText, setSourceText] = useState(initialText);
  const [count, setCount] = useState<ItemCountOption>(5);
  const [quizData, setQuizData] = useState<QuizAndFlashcardsResult | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);
  const [activeTab, setActiveTab] = useState<'quiz' | 'flashcards'>('quiz');
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGenerate = async () => {
    setErrorMessage(null);
    const trimmed = sourceText.trim();
    if (trimmed.length < 100 || countWords(trimmed) < 8) {
      setErrorMessage('Please enter at least 100 characters and 8 words to generate a quiz.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await generateQuizApi({ sourceText: trimmed, count });
      setQuizData(data);
      setSelectedAnswers({});
      setShowResults(false);
      setCardIndex(0);
      setIsFlipped(false);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Unable to generate quiz and flashcards.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const correctCount = quizData
    ? quizData.questions.reduce(
        (total, q, idx) => (selectedAnswers[idx] === q.correctIndex ? total + 1 : total),
        0
      )
    : 0;

  const exportPayload: ExportDocumentPayload | null = quizData
    ? {
        title: quizData.title,
        subtitle: `${quizData.questions.length} MCQs & ${quizData.flashcards.length} Flashcards`,
        sections: [
          {
            heading: 'Multiple Choice Questions',
            bullets: quizData.questions.map((q, idx) => {
              const letters = ['A', 'B', 'C', 'D'];
              const opts = q.options.map((o, i) => `${letters[i]}) ${o}`).join(' | ');
              return `Q${idx + 1}: ${q.question} [${opts}] — Answer: ${letters[q.correctIndex]}) ${q.options[q.correctIndex]} (${q.explanation})`;
            }),
          },
          {
            heading: 'Flashcards',
            bullets: quizData.flashcards.map((f, idx) => `Card ${idx + 1}: ${f.front} -> ${f.back}`),
          },
        ],
      }
    : null;

  const currentFlashcard = quizData?.flashcards[cardIndex];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              AI Quiz &amp; Flashcards
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Generate multiple-choice practice quizzes with explanations and interactive Q&amp;A flashcards grounded in your text.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#486053] dark:text-[#9CB5A6]">Questions:</span>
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
              onClick={() => setSourceText(SAMPLE_DOCUMENTS[1].text)}
              className="rounded-xl border border-[#CFE3D6] px-3 py-2 text-xs font-semibold text-[#486053] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#9CB5A6]"
            >
              Load Sample
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 p-4 dark:border-[#243D2E] dark:bg-[#0C1510]">
          <textarea
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste study material, articles, or lecture notes here (minimum 100 characters)..."
            rows={7}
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
              <span>{isLoading ? 'Generating Quiz...' : `Generate ${count} Questions & Flashcards`}</span>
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
      </div>

      {quizData && (
        <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
          <div className="flex flex-col gap-3 border-b border-[#E2F0E7] pb-4 dark:border-[#243D2E] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
                {quizData.title}
              </h3>
              <div className="mt-2 inline-flex rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]">
                <button
                  type="button"
                  onClick={() => setActiveTab('quiz')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'quiz'
                      ? 'bg-[#269442] text-white'
                      : 'text-[#486053] dark:text-[#9CB5A6]'
                  }`}
                >
                  Interactive Quiz ({quizData.questions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('flashcards')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'flashcards'
                      ? 'bg-[#269442] text-white'
                      : 'text-[#486053] dark:text-[#9CB5A6]'
                  }`}
                >
                  Flashcards ({quizData.flashcards.length})
                </button>
              </div>
            </div>

            <ExportActionBar
              payload={exportPayload}
              onNotify={onNotify}
              onSendToExportCenter={onSendToExportCenter}
              onError={setErrorMessage}
            />
          </div>

          {activeTab === 'quiz' ? (
            <div className="mt-5 space-y-5">
              {showResults && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CFE3D6] bg-[#E2F0E7] p-4 dark:border-[#243D2E] dark:bg-[#182A20]">
                  <div>
                    <p className="text-sm font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
                      Score: {correctCount} / {quizData.questions.length} (
                      {Math.round((correctCount / quizData.questions.length) * 100)}%)
                    </p>
                    <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">
                      Review the highlighted explanations below for any missed questions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAnswers({});
                      setShowResults(false);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white hover:bg-[#1E7A36]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retake Quiz</span>
                  </button>
                </div>
              )}

              {quizData.questions.map((q, qIdx) => {
                const chosen = selectedAnswers[qIdx];
                return (
                  <div
                    key={qIdx}
                    className="rounded-xl border border-[#CFE3D6] p-4 dark:border-[#243D2E]"
                  >
                    <p className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                      {qIdx + 1}. {q.question}
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = chosen === optIdx;
                        const isCorrect = q.correctIndex === optIdx;

                        let styleClass =
                          'border-[#CFE3D6] bg-[#EFF7F2]/40 text-[#17251D] hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]';
                        if (showResults) {
                          if (isCorrect) {
                            styleClass =
                              'border-[#269442] bg-[#E2F0E7] text-[#17251D] dark:border-[#4CD46E] dark:bg-[#1B3124] dark:text-[#EDF6F0]';
                          } else if (isSelected && !isCorrect) {
                            styleClass =
                              'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200';
                          }
                        } else if (isSelected) {
                          styleClass =
                            'border-[#269442] bg-[#E2F0E7] text-[#17251D] dark:border-[#4CD46E] dark:bg-[#1B3124] dark:text-[#EDF6F0]';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={showResults}
                            onClick={() =>
                              setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                            }
                            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs font-medium transition-colors ${styleClass}`}
                          >
                            <span className="font-bold">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <span className="flex-1">{opt}</span>
                            {showResults && isCorrect && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#269442] dark:text-[#4CD46E]" />
                            )}
                            {showResults && isSelected && !isCorrect && (
                              <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {showResults && (
                      <p className="mt-3 rounded-lg bg-[#EFF7F2] px-3 py-2 text-xs text-[#33483C] dark:bg-[#0C1510] dark:text-[#C5D8CC]">
                        <span className="font-bold text-[#17251D] dark:text-[#EDF6F0]">Explanation: </span>
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}

              {!showResults && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowResults(true)}
                    disabled={Object.keys(selectedAnswers).length === 0}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#269442] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-45"
                  >
                    <HelpCircle className="h-4 w-4" />
                    <span>Check Answers</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            currentFlashcard && (
              <div className="mt-6 flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setIsFlipped((f) => !f)}
                  className="flex min-h-[220px] w-full max-w-xl flex-col items-center justify-center rounded-2xl border-2 border-[#CFE3D6] bg-[#EFF7F2]/70 p-6 text-center transition-colors hover:border-[#269442] dark:border-[#243D2E] dark:bg-[#0C1510]"
                >
                  <span className="text-xs font-bold tracking-wide text-[#269442] uppercase dark:text-[#4CD46E]">
                    {isFlipped ? 'Answer' : 'Question'} · Card {cardIndex + 1} of {quizData.flashcards.length}
                  </span>
                  <p className="mt-3 text-base font-bold leading-relaxed text-[#17251D] dark:text-[#EDF6F0]">
                    {isFlipped ? currentFlashcard.back : currentFlashcard.front}
                  </p>
                  <span className="mt-4 text-xs text-[#486053] dark:text-[#9CB5A6]">
                    Click card to flip
                  </span>
                </button>

                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setIsFlipped(false);
                    }}
                    disabled={cardIndex === 0}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#CFE3D6] px-3.5 text-xs font-semibold text-[#17251D] disabled:opacity-40 dark:border-[#243D2E] dark:text-[#EDF6F0]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFlipped((f) => !f)}
                    className="inline-flex min-h-[38px] items-center rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white hover:bg-[#1E7A36]"
                  >
                    Flip Card
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCardIndex((i) => Math.min(quizData.flashcards.length - 1, i + 1));
                      setIsFlipped(false);
                    }}
                    disabled={cardIndex >= quizData.flashcards.length - 1}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#CFE3D6] px-3.5 text-xs font-semibold text-[#17251D] disabled:opacity-40 dark:border-[#243D2E] dark:text-[#EDF6F0]"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
