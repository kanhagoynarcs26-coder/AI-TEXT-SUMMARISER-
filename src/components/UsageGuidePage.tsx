import { ArrowRight } from 'lucide-react';

interface UsageGuidePageProps {
  onGoToSummariser: () => void;
}

const GUIDE_SECTIONS = [
  {
    number: '01',
    title: 'What Text Summarisation Is',
    body: 'Text summarisation condenses lengthy documents—such as research papers, news articles, lecture transcripts, or business reports—into shorter prose that retains essential meaning, arguments, names, and figures.',
  },
  {
    number: '02',
    title: 'How the Application Works',
    body: 'Your input is validated on both client and server, then sent securely to our Express backend. The server invokes Google Gemini with strict prompt-injection safeguards and structured JSON output before returning your summary.',
  },
  {
    number: '03',
    title: 'How to Paste or Upload Text',
    body: 'Paste or type at least 100 characters and 8 words into Original Text, or upload a plain .txt / .md file directly. Add an optional document title before clicking Generate Summary.',
  },
  {
    number: '04',
    title: 'Short, Medium, and Long Modes',
    body: 'Short generates a crisp 2–4 sentence overview of the core thesis. Medium delivers a balanced summary of main ideas and supporting facts. Long produces a detailed breakdown retaining examples and key figures.',
  },
  {
    number: '05',
    title: 'Reviewing, Downloading, and Saving',
    body: 'Edit your summary inline, download it as a formatted .txt file, or open Summary Review for side-by-side comparison. Sign in to save summaries to your private searchable History.',
  },
  {
    number: '06',
    title: 'Limitations of AI Summaries',
    body: 'Automated summaries can occasionally compress subtle caveats or nuance in highly technical material. Always cross-check critical dates, statistics, and citations against the original source.',
  },
];

export function UsageGuidePage({ onGoToSummariser }: UsageGuidePageProps) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-8 border-b border-[#CFE3D6] pb-6 dark:border-[#243D2E]">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#17251D] text-balance dark:text-[#EDF6F0]">
          Usage Guide
        </h1>
        <p className="mt-2 max-w-2xl text-base text-[#486053] dark:text-[#9CB5A6]">
          Step-by-step guidance on preparing documents, picking summary modes, and organizing your research.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {GUIDE_SECTIONS.map((section) => (
          <article
            key={section.number}
            className="rounded-2xl border border-[#CFE3D6] bg-white p-6 shadow-xs dark:border-[#243D2E] dark:bg-[#122018]"
          >
            <p className="font-mono text-xs font-bold text-[#269442] dark:text-[#4CD46E]">
              {section.number}.
            </p>
            <h2 className="mt-1.5 font-display text-lg font-bold text-[#17251D] dark:text-[#EDF6F0]">
              {section.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#486053] dark:text-[#9CB5A6]">
              {section.body}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#CFE3D6] bg-[#E2F0E7] p-6 dark:border-[#243D2E] dark:bg-[#182A20] sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-base font-bold text-[#17251D] dark:text-[#EDF6F0]">
            Ready to summarise your first document?
          </h2>
          <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
            Return to the workspace and try Short, Medium, or Long mode on your own text.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToSummariser}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-[#269442] px-5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#1E7A36]"
        >
          <span>Open Summariser</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
