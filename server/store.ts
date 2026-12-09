import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  AppError,
  type DocumentChatMessage,
  type DocumentFileType,
  type DocumentPage,
  type DocumentRecord,
  type PublicDocument,
  type PublicUser,
  type SummaryMode,
  type SummaryRecord,
  type UserRecord,
} from './types.ts';
import { countWords } from './validators.ts';

interface PersistedData {
  users: UserRecord[];
  summaries: SummaryRecord[];
  documents: DocumentRecord[];
  documentMessages: DocumentChatMessage[];
}

export interface SummaryListOptions {
  ownerId: string;
  search: string;
  mode: 'all' | SummaryMode;
  page: number;
  limit: number;
}

export interface PaginatedSummaries {
  items: SummaryRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DataStore {
  createUser(input: { name: string; email: string; passwordHash: string }): Promise<PublicUser>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<PublicUser | null>;
  createSummary(input: {
    ownerId: string;
    title: string;
    sourceText: string;
    mode: SummaryMode;
    summaryText: string;
    keyPoints: string[];
  }): Promise<SummaryRecord>;
  listSummaries(options: SummaryListOptions): Promise<PaginatedSummaries>;
  getSummaryById(id: string, ownerId: string): Promise<SummaryRecord | null>;
  updateSummary(
    id: string,
    ownerId: string,
    patch: Partial<Pick<SummaryRecord, 'title' | 'summaryText' | 'mode' | 'keyPoints'>>
  ): Promise<SummaryRecord | null>;
  deleteSummary(id: string, ownerId: string): Promise<boolean>;
  createDocument(input: {
    ownerId: string;
    fileName: string;
    fileSize: number;
    fileType: DocumentFileType;
    pageCount: number;
    pages: DocumentPage[];
    extractedText: string;
  }): Promise<DocumentRecord>;
  listDocumentsByOwner(ownerId: string): Promise<PublicDocument[]>;
  getDocumentById(id: string, ownerId: string): Promise<DocumentRecord | null>;
  deleteDocument(id: string, ownerId: string): Promise<boolean>;
  addDocumentMessages(
    messages: Omit<DocumentChatMessage, 'id' | 'createdAt'>[]
  ): Promise<DocumentChatMessage[]>;
  listDocumentMessages(documentId: string, ownerId: string): Promise<DocumentChatMessage[]>;
  clearDocumentMessages(documentId: string, ownerId: string): Promise<boolean>;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export function toPublicDocument(doc: DocumentRecord): PublicDocument {
  return {
    id: doc.id,
    ownerId: doc.ownerId,
    fileName: doc.fileName,
    fileSize: doc.fileSize,
    fileType: doc.fileType,
    pageCount: doc.pageCount,
    wordCount: countWords(doc.extractedText),
    charCount: doc.extractedText.length,
    previewText: doc.extractedText.slice(0, 6000),
    createdAt: doc.createdAt,
  };
}

export function createFileDataStore(filePath = path.resolve(process.cwd(), '.data', 'store.json')): DataStore {
  let writeChain = Promise.resolve();

  async function readData(): Promise<PersistedData> {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        summaries: Array.isArray(parsed.summaries) ? parsed.summaries : [],
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        documentMessages: Array.isArray(parsed.documentMessages) ? parsed.documentMessages : [],
      };
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        return { users: [], summaries: [], documents: [], documentMessages: [] };
      }
      throw new AppError(500, 'DATABASE_READ_ERROR', 'Unable to read saved data.');
    }
  }

  async function writeData(data: PersistedData): Promise<void> {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tempPath, filePath);
  }

  function serialized<T>(task: () => Promise<T>): Promise<T> {
    const next = writeChain.then(task, task);
    writeChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  return {
    async createUser({ name, email, passwordHash }) {
      return serialized(async () => {
        const data = await readData();
        const normalizedEmail = email.trim().toLowerCase();
        const existing = data.users.find((u) => u.email === normalizedEmail);
        if (existing) {
          throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
        }

        const user: UserRecord = {
          id: crypto.randomUUID(),
          name: name.trim(),
          email: normalizedEmail,
          passwordHash,
          createdAt: new Date().toISOString(),
        };
        data.users.push(user);
        await writeData(data);
        return toPublicUser(user);
      });
    },

    async findUserByEmail(email) {
      const data = await readData();
      const normalizedEmail = email.trim().toLowerCase();
      return data.users.find((u) => u.email === normalizedEmail) ?? null;
    },

    async findUserById(id) {
      const data = await readData();
      const user = data.users.find((u) => u.id === id);
      return user ? toPublicUser(user) : null;
    },

    async createSummary({ ownerId, title, sourceText, mode, summaryText, keyPoints }) {
      return serialized(async () => {
        const data = await readData();
        const now = new Date().toISOString();
        const record: SummaryRecord = {
          id: crypto.randomUUID(),
          ownerId,
          title,
          sourceText,
          mode,
          summaryText,
          keyPoints,
          createdAt: now,
          updatedAt: now,
        };
        data.summaries.unshift(record);
        await writeData(data);
        return record;
      });
    },

    async listSummaries({ ownerId, search, mode, page, limit }) {
      const data = await readData();
      const query = search.trim().toLowerCase();

      const filtered = data.summaries.filter((item) => {
        if (item.ownerId !== ownerId) return false;
        if (mode !== 'all' && item.mode !== mode) return false;
        if (!query) return true;
        return (
          item.title.toLowerCase().includes(query) ||
          item.summaryText.toLowerCase().includes(query) ||
          item.sourceText.toLowerCase().includes(query)
        );
      });

      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const offset = (safePage - 1) * limit;
      const items = filtered.slice(offset, offset + limit);

      return {
        items,
        total,
        page: safePage,
        limit,
        totalPages,
      };
    },

    async getSummaryById(id, ownerId) {
      const data = await readData();
      const found = data.summaries.find((item) => item.id === id);
      if (!found || found.ownerId !== ownerId) {
        return null;
      }
      return found;
    },

    async updateSummary(id, ownerId, patch) {
      return serialized(async () => {
        const data = await readData();
        const index = data.summaries.findIndex((item) => item.id === id);
        if (index === -1 || data.summaries[index].ownerId !== ownerId) {
          return null;
        }
        const existing = data.summaries[index];
        const updated: SummaryRecord = {
          ...existing,
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.summaryText !== undefined ? { summaryText: patch.summaryText } : {}),
          ...(patch.mode !== undefined ? { mode: patch.mode } : {}),
          ...(patch.keyPoints !== undefined ? { keyPoints: patch.keyPoints } : {}),
          updatedAt: new Date().toISOString(),
        };
        data.summaries[index] = updated;
        await writeData(data);
        return updated;
      });
    },

    async deleteSummary(id, ownerId) {
      return serialized(async () => {
        const data = await readData();
        const index = data.summaries.findIndex((item) => item.id === id);
        if (index === -1 || data.summaries[index].ownerId !== ownerId) {
          return false;
        }
        data.summaries.splice(index, 1);
        await writeData(data);
        return true;
      });
    },

    async createDocument({ ownerId, fileName, fileSize, fileType, pageCount, pages, extractedText }) {
      return serialized(async () => {
        const data = await readData();
        const doc: DocumentRecord = {
          id: crypto.randomUUID(),
          ownerId,
          fileName,
          fileSize,
          fileType,
          pageCount,
          pages,
          extractedText,
          createdAt: new Date().toISOString(),
        };
        data.documents.unshift(doc);
        // Keep up to 30 most recent documents per owner to keep local JSON store tidy
        const ownerDocIds = data.documents.filter((d) => d.ownerId === ownerId).map((d) => d.id);
        if (ownerDocIds.length > 30) {
          const dropSet = new Set(ownerDocIds.slice(30));
          data.documents = data.documents.filter((d) => !dropSet.has(d.id));
          data.documentMessages = data.documentMessages.filter((m) => !dropSet.has(m.documentId));
        }
        await writeData(data);
        return doc;
      });
    },

    async listDocumentsByOwner(ownerId) {
      const data = await readData();
      return data.documents
        .filter((d) => d.ownerId === ownerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(toPublicDocument);
    },

    async getDocumentById(id, ownerId) {
      const data = await readData();
      const doc = data.documents.find((d) => d.id === id);
      if (!doc || doc.ownerId !== ownerId) {
        return null;
      }
      return doc;
    },

    async deleteDocument(id, ownerId) {
      return serialized(async () => {
        const data = await readData();
        const index = data.documents.findIndex((d) => d.id === id);
        if (index === -1 || data.documents[index].ownerId !== ownerId) {
          return false;
        }
        data.documents.splice(index, 1);
        data.documentMessages = data.documentMessages.filter((m) => m.documentId !== id);
        await writeData(data);
        return true;
      });
    },

    async addDocumentMessages(messages) {
      return serialized(async () => {
        const data = await readData();
        const created: DocumentChatMessage[] = messages.map((msg) => ({
          ...msg,
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
        }));
        data.documentMessages.push(...created);
        await writeData(data);
        return created;
      });
    },

    async listDocumentMessages(documentId, ownerId) {
      const data = await readData();
      const doc = data.documents.find((d) => d.id === documentId);
      if (!doc || doc.ownerId !== ownerId) {
        return [];
      }
      return data.documentMessages
        .filter((m) => m.documentId === documentId && m.ownerId === ownerId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },

    async clearDocumentMessages(documentId, ownerId) {
      return serialized(async () => {
        const data = await readData();
        const doc = data.documents.find((d) => d.id === documentId);
        if (!doc || doc.ownerId !== ownerId) {
          return false;
        }
        data.documentMessages = data.documentMessages.filter(
          (m) => !(m.documentId === documentId && m.ownerId === ownerId)
        );
        await writeData(data);
        return true;
      });
    },
  };
}
