import {
  AlertCircle,
  FileText,
  FileUp,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ApiClientError,
  clearDocumentChatApi,
  deleteDocumentApi,
  getDocumentChatApi,
  listDocumentsApi,
  sendDocumentQuestionApi,
  uploadDocumentForChatApi,
} from '../../lib/api.ts';
import type {
  DocumentChatMessage,
  ExportDocumentPayload,
  PublicDocument,
  User,
} from '../../types.ts';
import { ExportActionBar } from './ExportActionBar.tsx';

interface ChatWithDocumentToolProps {
  user: User | null;
  token: string | null;
  onRequireAuth: () => void;
  onNotify: (message: string) => void;
  onSendToExportCenter: (payload: ExportDocumentPayload) => void;
}

export function ChatWithDocumentTool({
  user,
  token,
  onRequireAuth,
  onNotify,
  onSendToExportCenter,
}: ChatWithDocumentToolProps) {
  const [documents, setDocuments] = useState<PublicDocument[]>([]);
  const [activeDoc, setActiveDoc] = useState<PublicDocument | null>(null);
  const [messages, setMessages] = useState<DocumentChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user || !token) {
      setDocuments([]);
      setActiveDoc(null);
      setMessages([]);
      return;
    }

    let cancelled = false;
    setIsLoadingDocs(true);
    listDocumentsApi(token)
      .then((docs) => {
        if (cancelled) return;
        setDocuments(docs);
        if (docs.length > 0 && !activeDoc) {
          return getDocumentChatApi(docs[0].id, token).then((res) => {
            if (cancelled) return;
            setActiveDoc(res.document);
            setMessages(res.messages);
          });
        }
        return undefined;
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to load your documents.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDocs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, token]);

  const handleSelectDoc = async (docId: string) => {
    if (!token) return;
    setErrorMessage(null);
    try {
      const res = await getDocumentChatApi(docId, token);
      setActiveDoc(res.document);
      setMessages(res.messages);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to open document chat.');
    }
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!token) {
      onRequireAuth();
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadDocumentForChatApi(file, token);
      setDocuments((prev) => [uploaded, ...prev]);
      setActiveDoc(uploaded);
      setMessages([]);
      onNotify(`Uploaded "${uploaded.fileName}" (${uploaded.pageCount} pages).`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Document upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !activeDoc) return;
    const trimmed = question.trim();
    if (trimmed.length < 3) {
      setErrorMessage('Please enter a question (at least 3 characters).');
      return;
    }

    setErrorMessage(null);
    setIsSending(true);
    try {
      const res = await sendDocumentQuestionApi(activeDoc.id, trimmed, token);
      setMessages((prev) => [...prev, ...res.messages]);
      setQuestion('');
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to answer your question.');
    } finally {
      setIsSending(false);
    }
  };

  const handleClearChat = async () => {
    if (!token || !activeDoc) return;
    try {
      await clearDocumentChatApi(activeDoc.id, token);
      setMessages([]);
      onNotify('Conversation cleared.');
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to clear chat.');
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    if (!token) return;
    try {
      await deleteDocumentApi(docId, token);
      const remaining = documents.filter((d) => d.id !== docId);
      setDocuments(remaining);
      if (activeDoc?.id === docId) {
        if (remaining[0]) {
          await handleSelectDoc(remaining[0].id);
        } else {
          setActiveDoc(null);
          setMessages([]);
        }
      }
      onNotify('Document deleted.');
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to delete document.');
    }
  };

  if (!user || !token) {
    return (
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-8 text-center shadow-xs dark:border-[#243D2E] dark:bg-[#122018]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0E7] text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="mt-4 font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
          Sign In to Chat With Documents
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#486053] dark:text-[#9CB5A6]">
          Uploaded PDFs, DOCX, and TXT files and their Q&amp;A conversation histories are stored privately per user account.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 inline-flex min-h-[42px] items-center rounded-xl bg-[#269442] px-5 text-sm font-semibold text-white hover:bg-[#1E7A36]"
        >
          Sign In / Sign Up
        </button>
      </div>
    );
  }

  const exportPayload: ExportDocumentPayload | null =
    activeDoc && messages.length > 0
      ? {
          title: `Document Q&A — ${activeDoc.fileName}`,
          subtitle: `${messages.length} Messages (${activeDoc.pageCount} pages)`,
          sections: [
            {
              heading: 'Conversation Transcript',
              paragraphs: messages.map((m) => {
                const cite = m.citations.length > 0 ? ` [Pages: ${m.citations.join(', ')}]` : '';
                return `${m.role === 'user' ? 'Question' : 'Answer'}: ${m.content}${cite}`;
              }),
            },
          ],
        }
      : null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CFE3D6] bg-white p-5 shadow-xs dark:border-[#243D2E] dark:bg-[#122018] sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17251D] dark:text-[#EDF6F0]">
              Chat With Document
            </h2>
            <p className="mt-1 text-sm text-[#486053] dark:text-[#9CB5A6]">
              Upload a PDF, DOCX, or TXT file and ask questions grounded strictly in its pages with page references.
            </p>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#269442] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-60"
            >
              {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              <span>{isUploading ? 'Uploading...' : 'Upload Document'}</span>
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

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Document List */}
          <div className="rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/50 p-3 dark:border-[#243D2E] dark:bg-[#0C1510] lg:col-span-4">
            <p className="px-2 py-1 text-xs font-bold text-[#486053] uppercase dark:text-[#9CB5A6]">
              Your Documents ({documents.length})
            </p>

            {isLoadingDocs ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-[#269442]" />
              </div>
            ) : documents.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-[#486053] dark:text-[#9CB5A6]">
                Upload a PDF, DOCX, or TXT file to start asking questions.
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {documents.map((doc) => {
                  const selected = activeDoc?.id === doc.id;
                  return (
                    <div
                      key={doc.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-colors ${
                        selected
                          ? 'border-[#269442] bg-white dark:border-[#4CD46E] dark:bg-[#122018]'
                          : 'border-transparent hover:bg-white/70 dark:hover:bg-[#122018]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectDoc(doc.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-[#269442] dark:text-[#4CD46E]" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#17251D] dark:text-[#EDF6F0]">
                            {doc.fileName}
                          </p>
                          <p className="text-[11px] text-[#486053] dark:text-[#9CB5A6]">
                            {doc.pageCount} pages · {doc.wordCount.toLocaleString()} words
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        aria-label={`Delete ${doc.fileName}`}
                        className="rounded-lg p-1.5 text-[#5C7867] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Chat Thread */}
          <div className="flex flex-col rounded-xl border border-[#CFE3D6] bg-white dark:border-[#243D2E] dark:bg-[#122018] lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CFE3D6] px-4 py-3 dark:border-[#243D2E]">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#17251D] dark:text-[#EDF6F0]">
                  {activeDoc ? activeDoc.fileName : 'Select or upload a document'}
                </p>
                {activeDoc && (
                  <p className="text-xs text-[#486053] dark:text-[#9CB5A6]">
                    {activeDoc.fileType.toUpperCase()} · {activeDoc.pageCount} pages indexed
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ExportActionBar
                  payload={exportPayload}
                  onNotify={onNotify}
                  onSendToExportCenter={onSendToExportCenter}
                  onError={setErrorMessage}
                />
                {activeDoc && messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearChat}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CFE3D6] px-3 text-xs font-semibold text-[#486053] hover:bg-[#EFF7F2] dark:border-[#243D2E] dark:text-[#9CB5A6]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Chat</span>
                  </button>
                )}
              </div>
            </div>

            <div className="h-80 overflow-y-auto p-4 space-y-3">
              {!activeDoc ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <MessageSquare className="h-8 w-8 text-[#269442] dark:text-[#4CD46E]" />
                  <p className="mt-2 text-sm font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                    No document selected
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#486053] dark:text-[#9CB5A6]">
                    Upload a PDF, DOCX, or TXT file to ask questions directly from its pages.
                  </p>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <MessageSquare className="h-7 w-7 text-[#269442] dark:text-[#4CD46E]" />
                  <p className="mt-2 text-sm font-semibold text-[#17251D] dark:text-[#EDF6F0]">
                    Ask anything about "{activeDoc.fileName}"
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-[#486053] dark:text-[#9CB5A6]">
                    Answers are grounded strictly in the document and cite relevant page numbers when available.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#269442] text-white'
                          : 'border border-[#CFE3D6] bg-[#EFF7F2] text-[#17251D] dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      {msg.role === 'assistant' && msg.citations.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[#CFE3D6] pt-2 dark:border-[#243D2E]">
                          {msg.citations.map((pageNum) => (
                            <span
                              key={pageNum}
                              className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#269442] dark:bg-[#182A20] dark:text-[#4CD46E]"
                            >
                              Page {pageNum}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAsk}
              className="flex items-center gap-2 border-t border-[#CFE3D6] p-3 dark:border-[#243D2E]"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={!activeDoc || isSending}
                placeholder={
                  activeDoc
                    ? 'Ask a question grounded in this document...'
                    : 'Upload or select a document first'
                }
                className="h-10 flex-1 rounded-xl border border-[#CFE3D6] bg-[#EFF7F2]/60 px-3.5 text-sm text-[#17251D] placeholder:text-[#6B8475] focus:border-[#269442] focus:bg-white focus:outline-none disabled:opacity-50 dark:border-[#243D2E] dark:bg-[#0C1510] dark:text-[#EDF6F0]"
              />
              <button
                type="submit"
                disabled={!activeDoc || isSending || !question.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#269442] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E7A36] disabled:opacity-45"
              >
                {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span>Ask</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
