import {
  BookMarked,
  CheckSquare,
  Download,
  FileUp,
  Globe,
  HelpCircle,
  Languages,
  ListChecks,
  MessageSquare,
} from 'lucide-react';
import type {
  ExportDocumentPayload,
  SummaryRecord,
  ToolId,
  User,
  WorkspaceDraft,
} from '../types.ts';
import { ActionItemsTool } from './tools/ActionItemsTool.tsx';
import { ChatWithDocumentTool } from './tools/ChatWithDocumentTool.tsx';
import { DocumentSummarizerTool } from './tools/DocumentSummarizerTool.tsx';
import { ExportCenterTool } from './tools/ExportCenterTool.tsx';
import { KeyPointsTool } from './tools/KeyPointsTool.tsx';
import { MultilingualTool } from './tools/MultilingualTool.tsx';
import { QuizFlashcardsTool } from './tools/QuizFlashcardsTool.tsx';
import { StudyNotesTool } from './tools/StudyNotesTool.tsx';
import { UrlSummarizerTool } from './tools/UrlSummarizerTool.tsx';

export interface ToolMeta {
  id: ToolId;
  label: string;
  shortDesc: string;
  icon: typeof FileUp;
}

export const AI_TOOL_ITEMS: ToolMeta[] = [
  {
    id: 'document',
    label: 'PDF / DOCX / TXT',
    shortDesc: 'Extract & summarize uploaded documents',
    icon: FileUp,
  },
  {
    id: 'url',
    label: 'URL Article',
    shortDesc: 'Extract & summarize public web articles',
    icon: Globe,
  },
  {
    id: 'keypoints',
    label: 'Key Points',
    shortDesc: 'Extract 5, 10, or 15 factual highlights',
    icon: ListChecks,
  },
  {
    id: 'multilingual',
    label: 'Multilingual',
    shortDesc: 'Summarize in Hindi, Spanish, French & more',
    icon: Languages,
  },
  {
    id: 'notes',
    label: 'Study Notes',
    shortDesc: 'Structured headings, terms & quick revision',
    icon: BookMarked,
  },
  {
    id: 'quiz',
    label: 'Quiz & Flashcards',
    shortDesc: 'Interactive MCQs and study flashcards',
    icon: HelpCircle,
  },
  {
    id: 'chat',
    label: 'Chat With Document',
    shortDesc: 'Page-cited Q&A grounded in your file',
    icon: MessageSquare,
  },
  {
    id: 'actions',
    label: 'Action Items',
    shortDesc: 'Tasks, owners, deadlines & key decisions',
    icon: CheckSquare,
  },
  {
    id: 'export',
    label: 'Export Center',
    shortDesc: 'Download formatted PDF, DOCX & TXT',
    icon: Download,
  },
];

interface ToolsWorkspaceProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  draft: WorkspaceDraft;
  activeExportPayload: ExportDocumentPayload | null;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
  user: User | null;
  token: string | null;
  onRequireAuth: () => void;
  onSavedRecord: (record: SummaryRecord) => void;
  onNotify: (message: string) => void;
}

export function ToolsWorkspace({
  activeTool,
  onSelectTool,
  draft,
  activeExportPayload,
  onSendToExportCenter,
  user,
  token,
  onRequireAuth,
  onSavedRecord,
  onNotify,
}: ToolsWorkspaceProps) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide text-[#269442] uppercase dark:text-[#4CD46E]">
          AI Productivity Suite
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#17251D] dark:text-[#EDF6F0] sm:text-3xl">
          AI Document &amp; Study Tools
        </h1>
        <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
          Specialized Gemini-powered workflows for PDFs, web articles, multilingual summaries, study notes, quizzes, action items, and document Q&amp;A.
        </p>
      </div>

      {/* Tool Selector Grid */}
      <div
        role="tablist"
        aria-label="AI tools"
        className="mb-7 grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
      >
        {AI_TOOL_ITEMS.map((tool) => {
          const Icon = tool.icon;
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTool(tool.id)}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                isActive
                  ? 'border-[#269442] bg-[#E2F0E7] shadow-xs dark:border-[#4CD46E] dark:bg-[#182A20]'
                  : 'border-[#CFE3D6] bg-white hover:border-[#269442]/60 hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:bg-[#122018] dark:hover:bg-[#182A20]'
              }`}
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  isActive
                    ? 'bg-[#269442] text-white dark:bg-[#2BA34A]'
                    : 'bg-[#E2F0E7] text-[#269442] dark:bg-[#1B3124] dark:text-[#4CD46E]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
                  {tool.label}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#486053] dark:text-[#9CB5A6]">
                  {tool.shortDesc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Tool Workspace */}
      <div>
        {activeTool === 'document' && (
          <DocumentSummarizerTool
            user={user}
            token={token}
            onRequireAuth={onRequireAuth}
            onSavedRecord={onSavedRecord}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'url' && (
          <UrlSummarizerTool
            user={user}
            token={token}
            onRequireAuth={onRequireAuth}
            onSavedRecord={onSavedRecord}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'keypoints' && (
          <KeyPointsTool
            initialText={draft.sourceText}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'multilingual' && (
          <MultilingualTool
            initialText={draft.sourceText}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'notes' && (
          <StudyNotesTool
            initialText={draft.sourceText}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'quiz' && (
          <QuizFlashcardsTool
            initialText={draft.sourceText}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'chat' && (
          <ChatWithDocumentTool
            user={user}
            token={token}
            onRequireAuth={onRequireAuth}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'actions' && (
          <ActionItemsTool
            initialText={draft.sourceText}
            onNotify={onNotify}
            onSendToExportCenter={onSendToExportCenter}
          />
        )}

        {activeTool === 'export' && (
          <ExportCenterTool
            activeExportPayload={activeExportPayload}
            draft={draft}
            onNotify={onNotify}
          />
        )}
      </div>
    </section>
  );
}
