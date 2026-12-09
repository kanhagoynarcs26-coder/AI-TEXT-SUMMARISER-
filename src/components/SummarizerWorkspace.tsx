import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Brain,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Edit3,
  FileText,
  FolderCheck,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { ApiClientError, generateSummaryApi, saveSummaryApi } from '../lib/api.ts';
import { countWords, downloadSummaryAsTxt, SAMPLE_DOCUMENTS } from '../lib/textMetrics.ts';
import type { SummaryMode, SummaryRecord, User, WorkspaceDraft } from '../types.ts';
import { ResilientPhoto } from './ResilientPhoto.tsx';

interface SummarizerWorkspaceProps {
  draft: WorkspaceDraft;
  onChangeDraft: (updater: (prev: WorkspaceDraft) => WorkspaceDraft) => void;
  user: User | null;
  token: string | null;
  onRequireAuth: () => void;
  onOpenReview: () => void;
  onSavedRecord: (record: SummaryRecord) => void;
  onNotify: (message: string) => void;
}

const MODE_OPTIONS: { id: SummaryMode; label: string; hint: string }[] = [
  { id: 'short', label: 'Short', hint: 'Core thesis in 2–4 crisp sentences' },
  { id: 'medium', label: 'Medium', hint: 'Balanced summary of key ideas and facts' },
  { id: 'long', label: 'Long', hint: 'Detailed summary preserving supporting context' },
];

const EDITORIAL_PHOTO_CARDS = [
  {
    kicker: 'Study Smarter',
    heading: 'Study Smarter, Not Longer.',
    description: 'Convert lengthy study materials into easy-to-understand summaries.',
    image: '/src/assets/images/card_study_smarter_1796800641870.jpg',
    alt: 'University student studying with open textbooks, handwritten notes, and a laptop at a sunlit wooden library table',
    imageFirst: true,
  },
  {
    kicker: 'Work Productively',
    heading: 'Save Time at Work.',
    description: 'Summarise reports, documents and lengthy articles effortlessly.',
    image: '/src/assets/images/card_work_productively_1796800643636.jpg',
    alt: 'Professional working productively on a laptop at a bright minimalist modern desk',
    imageFirst: false,
  },
  {
    kicker: 'Research Made Simple',
    heading: 'Simplify Your Research.',
    description: 'Extract the essential ideas from complex information.',
    image: '/src/assets/images/card_research_simple_1796800643573.jpg',
    alt: 'Academic researcher reading printed research documents and taking notes beside a monitor',
    imageFirst: true,
  },
  {
    kicker: 'Learn Faster',
    heading: 'Focus on What Matters.',
    description: 'Understand important information without reading everything repeatedly.',
    image: '/src/assets/images/card_learn_faster_1796800643365.jpg',
    alt: 'Student reading a book and writing study notes inside a bright modern library',
    imageFirst: false,
  },
];

const FEATURE_CARDS = [
  {
    title: 'AI-powered summarisation',
    description:
      'Distills dense articles, academic papers, and long reports into clear prose while preserving key names, dates, and numbers.',
    icon: Brain,
  },
  {
    title: 'Adjustable summary length',
    description:
      'Switch smoothly between Short, Medium, and Long modes to match whether you need a quick glance or thorough revision notes.',
    icon: SlidersHorizontal,
  },
  {
    title: 'Editable summaries',
    description:
      'Refine phrasing directly in the output panel, compare side by side in Summary Review, copy in one click, or export as TXT.',
    icon: Edit3,
  },
  {
    title: 'Save and organise history',
    description:
      'Keep your personal summaries organized in a private searchable archive filtered by length mode with instant reopen and edit.',
    icon: FolderCheck,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: '01 – Paste Your Text.',
    description:
      'Drop in an article, essay, lecture transcript, or upload a .txt or .md document into the input editor.',
  },
  {
    number: '02',
    title: '02 – Choose Summary Length.',
    description:
      'Select Short for headline takeaways, Medium for balanced coverage, or Long for detailed study notes.',
  },
  {
    number: '03',
    title: '03 – Generate and Save.',
    description:
      'Click Generate Summary, edit or export your output as TXT, and save it to your private history.',
  },
];

export function SummarizerWorkspace({
  draft,
  onChangeDraft,
  user,
  token,
  onRequireAuth,
  onOpenReview,
  onSavedRecord,
  onNotify,
}: SummarizerWorkspaceProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [isManualEditEmpty, setIsManualEditEmpty] = useState(false);
  const outputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sourceWordCount = countWords(draft.sourceText);
  const sourceCharCount = draft.sourceText.length;
  const summaryWordCount = countWords(draft.summaryText);
  const summaryCharCount = draft.summaryText.length;
  const reductionPercent =
    sourceWordCount > 0 && summaryWordCount > 0
      ? Math.max(0, Math.round(((sourceWordCount - summaryWordCount) / sourceWordCount) * 100))
      : 0;

  const activeModeMeta = MODE_OPTIONS.find((m) => m.id === draft.mode) ?? MODE_OPTIONS[1];
  const hasOutput = Boolean(draft.summaryText.trim()) || isManualEditEmpty;

  const scrollToWorkspace = () => {
    document.getElementById('summariser-workspace')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleGenerate = async () => {
    setErrorMessage(null);
    const trimmed = draft.sourceText.trim();
    if (!trimmed) {
      setErrorMessage('Please enter or paste text before generating a summary.');
      return;
    }
    if (trimmed.length < 100 || countWords(trimmed) < 8) {
      setErrorMessage(
        'Please provide at least 100 characters and 8 words so Gemini can generate a meaningful summary.'
      );
      return;
    }

    setIsGenerating(true);
    setIsManualEditEmpty(false);
    try {
      const result = await generateSummaryApi({
        sourceText: trimmed,
        mode: draft.mode,
        title: draft.title.trim() || undefined,
      });

      onChangeDraft((prev) => ({
        ...prev,
        savedId: undefined,
        title: prev.title.trim() ? prev.title : result.title,
        summaryText: result.summaryText,
        keyPoints: result.keyPoints,
      }));
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('An unexpected error occurred while generating the summary.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePaste = async () => {
    setErrorMessage(null);
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setErrorMessage('Clipboard paste is unavailable here. Use Ctrl+V or Cmd+V inside the text box.');
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setErrorMessage('Your clipboard is empty.');
        return;
      }
      onChangeDraft((prev) => ({ ...prev, sourceText: text }));
      onNotify('Text pasted into editor.');
    } catch {
      setErrorMessage('Clipboard access was blocked by the browser. Please paste with Ctrl+V or Cmd+V.');
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    if (file.size > 512 * 1024) {
      setErrorMessage('Please upload a text or Markdown file smaller than 512 KB.');
      return;
    }

    try {
      const content = await file.text();
      if (!content.trim()) {
        setErrorMessage('The selected file appears to be empty.');
        return;
      }
      const trimmedContent = content.slice(0, 60000);
      const suggestedTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      onChangeDraft((prev) => ({
        ...prev,
        savedId: undefined,
        title: prev.title.trim() ? prev.title : suggestedTitle,
        sourceText: trimmedContent,
      }));
      onNotify(`Loaded "${file.name}" into editor.`);
    } catch {
      setErrorMessage('Could not read the selected document. Please use a plain .txt or .md file.');
    }
  };

  const handleClearSource = () => {
    setErrorMessage(null);
    onChangeDraft((prev) => ({
      ...prev,
      savedId: undefined,
      sourceText: '',
    }));
  };

  const handleClearOutput = () => {
    setIsManualEditEmpty(false);
    onChangeDraft((prev) => ({
      ...prev,
      savedId: undefined,
      summaryText: '',
      keyPoints: [],
    }));
  };

  const handleCopyOutput = async () => {
    if (!draft.summaryText.trim()) return;
    try {
      await navigator.clipboard.writeText(draft.summaryText);
      setCopiedOutput(true);
      onNotify('Summary copied to clipboard.');
      setTimeout(() => setCopiedOutput(false), 1800);
    } catch {
      setErrorMessage('Unable to copy automatically. Select the summary text and copy manually.');
    }
  };

  const handleDownloadTxt = () => {
    if (!draft.summaryText.trim()) return;
    downloadSummaryAsTxt({
      title: draft.title,
      mode: draft.mode,
      summaryText: draft.summaryText,
    });
    onNotify('Downloaded summary as TXT.');
  };

  const handleFocusEdit = () => {
    setIsManualEditEmpty(true);
    setTimeout(() => {
      outputRef.current?.focus();
    }, 0);
  };

  const handleSaveSummary = async () => {
    setErrorMessage(null);
    if (!draft.summaryText.trim() || !draft.sourceText.trim()) {
      setErrorMessage('Generate a summary before saving it to your history.');
      return;
    }
    if (!user || !token) {
      onRequireAuth();
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveSummaryApi(
        {
          title: draft.title.trim() || 'Untitled Summary',
          sourceText: draft.sourceText.trim(),
          mode: draft.mode,
          summaryText: draft.summaryText.trim(),
          keyPoints: draft.keyPoints,
        },
        token
      );
      onChangeDraft((prev) => ({ ...prev, savedId: saved.id, title: saved.title }));
      onSavedRecord(saved);
      onNotify('Summary saved to your history.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to save summary. Please try again.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_DOCUMENTS.find((item) => item.id === sampleId);
    if (!sample) return;
    setErrorMessage(null);
    setIsManualEditEmpty(false);
    onChangeDraft((prev) => ({
      ...prev,
      savedId: undefined,
      title: sample.title,
      sourceText: sample.text,
      summaryText: '',
      keyPoints: [],
    }));
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      {/* Hero Section */}
      <section className="mb-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="text-xs font-semibold tracking-wide text-[#269442] uppercase dark:text-[#4CD46E]">
            AI-Powered Reading &amp; Study Assistant
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#17251D] text-balance dark:text-[#EDF6F0] sm:text-4xl lg:text-[42px] lg:leading-[1.14]">
            Turn Long Text Into Clear, Powerful Summaries.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#486053] dark:text-[#9CB5A6] sm:text-lg">
            Understand more in less time with AI-powered text summarisation.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={scrollToWorkspace}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#269442] px-5 text-sm font-semibold text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#1E7A36] dark:bg-[#2BA34A] dark:hover:bg-[#23893D]"
            >
              <span>Start Summarising</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                handleLoadSample(SAMPLE_DOCUMENTS[0].id);
                scrollToWorkspace();
              }}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#CFE3D6] bg-white px-4 text-sm font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#122018] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
            >
              Load Sample Text
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-64 overflow-hidden rounded-2xl border border-[#CFE3D6] bg-white shadow-sm dark:border-[#243D2E] dark:bg-[#122018] sm:h-72 lg:h-full lg:min-h-[300px]">
            <ResilientPhoto
              src="/src/assets/images/hero_editorial_study_1796800643498.jpg"
              alt="Writer working on a laptop at a sunlit oak desk with notebooks and indoor plants"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Main Summarisation Workspace */}
      <section
        id="summariser-workspace"
        aria-label="Summarisation workspace"
        className="rounded-2xl border border-[#CFE3D6] bg-white p-4 shadow-sm dark:border-[#243D2E] dark:bg-[#122018] sm:p-6"
      >
        {/* Workspace Toolbar: Title, Sample Pills, Length Modes */}
        <div className="mb-5 flex flex-col gap-4 border-b border-[#E2F0E7] pb-5 dark:border-[#243D2E] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <label htmlFor="summary-title-input" className="sr-only">
              Summary title (optional)
            </label>
            <input
              id="summary-title-input"
              type="text"
              value={draft.title}
              maxLength={180}
              onChange={(e) => onChangeDraft((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Optional document title (auto-generated if left blank)"
              className="h-10 w-full rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3.5 text-sm text-[#17251D] placeholder:text-[#6B8475] focus:border-[#269442] focus:bg-white focus:outline-none dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0] dark:placeholder:text-[#789282] dark:focus:bg-[#122018]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Summary length mode"
              className="inline-flex rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] p-1 dark:border-[#243D2E] dark:bg-[#0C1510]"
            >
              {MODE_OPTIONS.map((option) => {
                const active = draft.mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChangeDraft((prev) => ({ ...prev, mode: option.id }))}
                    aria-pressed={active}
                    className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#269442] text-white shadow-xs dark:bg-[#2BA34A]'
                        : 'text-[#486053] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:text-[#EDF6F0]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {SAMPLE_DOCUMENTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample.id)}
                  className="rounded-lg border border-[#CFE3D6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#486053] whitespace-nowrap transition-colors hover:border-[#269442] hover:text-[#17251D] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#9CB5A6] dark:hover:text-[#EDF6F0]"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mb-4 text-xs text-[#486053] dark:text-[#9CB5A6]">
          Active mode: <span className="font-semibold text-[#17251D] dark:text-[#EDF6F0]">{activeModeMeta.label}</span> — {activeModeMeta.hint}
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <p>{errorMessage}</p>
          </div>
        )}

        {/* Two-Panel Clean Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Left Side: Input */}
          <div className="flex flex-col rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/40 dark:border-[#243D2E] dark:bg-[#0C1510]/60">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CFE3D6] bg-white px-4 py-3 rounded-t-xl dark:border-[#243D2E] dark:bg-[#122018]">
              <span className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                Original Text
              </span>

              <div className="flex flex-wrap items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,text/plain,text/markdown"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload TXT</span>
                </button>
                <button
                  type="button"
                  onClick={handlePaste}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Paste</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearSource}
                  disabled={!draft.sourceText}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] disabled:opacity-40 dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            <div className="flex-1 p-4">
              <label htmlFor="source-text-editor" className="sr-only">
                Original source text
              </label>
              <textarea
                id="source-text-editor"
                value={draft.sourceText}
                onChange={(e) => {
                  if (errorMessage) setErrorMessage(null);
                  onChangeDraft((prev) => ({ ...prev, sourceText: e.target.value }));
                }}
                placeholder="Paste or type your article, research paper, lecture notes, or essay here (minimum 100 characters)..."
                rows={13}
                className="h-72 w-full resize-y bg-transparent text-[15px] leading-relaxed text-[#17251D] placeholder:text-[#6B8475] focus:outline-none dark:text-[#EDF6F0] dark:placeholder:text-[#789282] sm:h-80"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CFE3D6] bg-white px-4 py-3 rounded-b-xl dark:border-[#243D2E] dark:bg-[#122018]">
              <div className="flex items-center gap-2 text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                <span>{sourceWordCount.toLocaleString()} words</span>
                <span aria-hidden="true">·</span>
                <span>{sourceCharCount.toLocaleString()} characters</span>
                {sourceCharCount > 0 && sourceCharCount < 100 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-amber-700 dark:text-amber-400">
                      {100 - sourceCharCount} more chars needed
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#269442] px-5 text-sm font-semibold text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#1E7A36] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#2BA34A] dark:hover:bg-[#23893D]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Summarising...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    <span>Generate Summary</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Side: Output */}
          <div className="flex flex-col rounded-xl border border-[#CFE3D6] bg-white dark:border-[#243D2E] dark:bg-[#122018]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CFE3D6] px-4 py-3 dark:border-[#243D2E]">
              <span className="text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                AI Generated Summary
              </span>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={handleCopyOutput}
                  disabled={!draft.summaryText.trim()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] disabled:opacity-40 dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  {copiedOutput ? (
                    <Check className="h-3.5 w-3.5 text-[#269442] dark:text-[#4CD46E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedOutput ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  disabled={!draft.summaryText.trim()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] disabled:opacity-40 dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={handleFocusEdit}
                  disabled={!draft.summaryText.trim()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] disabled:opacity-40 dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating || !draft.sourceText.trim()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] disabled:opacity-40 dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Regenerate</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearOutput}
                  disabled={!hasOutput}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#486053] transition-colors hover:bg-[#EFF7F2] hover:text-[#17251D] disabled:opacity-40 dark:text-[#9CB5A6] dark:hover:bg-[#182A20] dark:hover:text-[#EDF6F0]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            <div className="relative flex-1 p-4">
              {isGenerating ? (
                <div className="flex h-72 flex-col items-center justify-center gap-3 text-center sm:h-80">
                  <Loader2 className="h-7 w-7 animate-spin text-[#269442] dark:text-[#4CD46E]" />
                  <div>
                    <p className="text-sm font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                      Analyzing and summarising your text
                    </p>
                    <p className="mt-0.5 text-xs text-[#486053] dark:text-[#9CB5A6]">
                      Applying {draft.mode} length rules via Gemini AI
                    </p>
                  </div>
                </div>
              ) : !hasOutput ? (
                <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#CFE3D6] bg-[#EFF7F2]/60 px-6 text-center dark:border-[#243D2E] dark:bg-[#0C1510]/60 sm:h-80">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
                    <FileText className="h-6 w-6" />
                  </div>
                  <h2 className="mt-3 font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                    Your summary will appear here
                  </h2>
                  <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                    Enter at least 100 characters in the Original Text panel, choose Short, Medium, or Long, and click Generate Summary.
                  </p>
                </div>
              ) : (
                <>
                  <label htmlFor="summary-output-editor" className="sr-only">
                    Editable summary output
                  </label>
                  <textarea
                    ref={outputRef}
                    id="summary-output-editor"
                    value={draft.summaryText}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({ ...prev, summaryText: e.target.value }))
                    }
                    placeholder="Edit your summary text here..."
                    rows={13}
                    className="h-72 w-full resize-y bg-transparent text-[15px] leading-relaxed text-[#17251D] placeholder:text-[#6B8475] focus:outline-none dark:text-[#EDF6F0] dark:placeholder:text-[#789282] sm:h-80"
                  />
                </>
              )}
            </div>

            {!isGenerating && draft.keyPoints.length > 0 && (
              <div className="border-t border-[#E2F0E7] bg-[#EFF7F2]/60 px-4 py-3 dark:border-[#243D2E] dark:bg-[#0C1510]/50">
                <p className="mb-1.5 text-xs font-bold text-[#17251D] dark:text-[#EDF6F0]">
                  Key Points
                </p>
                <ul className="space-y-1 text-xs leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                  {draft.keyPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span aria-hidden="true" className="mt-0.5 text-[#269442] dark:text-[#4CD46E]">
                        •
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CFE3D6] px-4 py-3 dark:border-[#243D2E]">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#486053] tabular-nums dark:text-[#9CB5A6]">
                <span>{summaryWordCount.toLocaleString()} words</span>
                <span aria-hidden="true">·</span>
                <span>{summaryCharCount.toLocaleString()} characters</span>
                {reductionPercent > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#269442] dark:text-[#4CD46E]">
                      {reductionPercent}% shorter
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {draft.summaryText.trim() && (
                  <button
                    type="button"
                    onClick={onOpenReview}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] px-3.5 text-xs font-semibold text-[#17251D] whitespace-nowrap transition-colors hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#EDF6F0] dark:hover:bg-[#182A20]"
                  >
                    <span>Review</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSaveSummary}
                  disabled={isSaving || !draft.summaryText.trim()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#17251D] px-4 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#24392D] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#2BA34A] dark:text-white dark:hover:bg-[#23893D]"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" />
                  )}
                  <span>{draft.savedId ? 'Saved' : 'Save Summary'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Alternating Real Photography Cards */}
      <section aria-label="Use cases" className="mt-16 space-y-8">
        {EDITORIAL_PHOTO_CARDS.map((card) => (
          <article
            key={card.heading}
            className="grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#CFE3D6] bg-white shadow-xs transition-shadow duration-200 hover:shadow-md dark:border-[#243D2E] dark:bg-[#122018] lg:grid-cols-12"
          >
            <div
              className={`h-64 sm:h-72 lg:col-span-6 lg:h-80 ${
                card.imageFirst ? 'lg:order-1' : 'lg:order-2'
              }`}
            >
              <ResilientPhoto
                src={card.image}
                alt={card.alt}
                className="h-full w-full object-cover"
              />
            </div>

            <div
              className={`flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 ${
                card.imageFirst ? 'lg:order-2' : 'lg:order-1'
              }`}
            >
              <p className="text-xs font-bold tracking-wide text-[#269442] uppercase dark:text-[#4CD46E]">
                {card.kicker}
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#17251D] text-balance dark:text-[#EDF6F0] sm:text-3xl">
                {card.heading}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                {card.description}
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={scrollToWorkspace}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2] px-4 text-xs font-semibold text-[#17251D] transition-colors hover:bg-[#E2F0E7] dark:border-[#243D2E] dark:bg-[#182A20] dark:text-[#EDF6F0] dark:hover:bg-[#223A2C]"
                >
                  <span>Try in Summariser</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#269442] dark:text-[#4CD46E]" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Feature Section */}
      <section className="mt-16 rounded-2xl border border-[#CFE3D6] bg-[#E2F0E7] p-6 dark:border-[#243D2E] dark:bg-[#182A20] sm:p-10">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#17251D] text-balance dark:text-[#EDF6F0] sm:text-3xl">
            Everything You Need for Smarter Reading
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#486053] dark:text-[#9CB5A6] sm:text-base">
            Designed for students, researchers, educators, and professionals who read large volumes of text daily.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_CARDS.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="flex flex-col rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs transition-transform duration-200 hover:-translate-y-0.5 dark:border-[#243D2E] dark:bg-[#122018]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#1B3124] dark:text-[#4CD46E]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works Section */}
      <section className="mt-16 pb-6">
        <div className="mb-8">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#17251D] dark:text-[#EDF6F0] sm:text-3xl">
            How It Works
          </h2>
          <p className="mt-2 text-sm text-[#486053] dark:text-[#9CB5A6] sm:text-base">
            Three clear steps from raw text to a polished, saved summary.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xs dark:border-[#243D2E] dark:bg-[#122018]"
            >
              <span className="font-mono text-sm font-bold text-[#269442] dark:text-[#4CD46E]">
                {step.number}
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-[#17251D] dark:text-[#EDF6F0]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
