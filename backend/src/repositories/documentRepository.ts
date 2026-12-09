import { getPool } from '../db/pool.js';
import type { DocumentFileType, DocumentPage } from '../services/documentService.js';

export interface UploadedDocumentEntity {
  id: string;
  ownerId: string;
  fileName: string;
  fileSize: number;
  fileType: DocumentFileType;
  pageCount: number;
  pages: DocumentPage[];
  extractedText: string;
  createdAt: string;
}

export interface DocumentMessageEntity {
  id: string;
  documentId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: number[];
  grounded: boolean;
  createdAt: string;
}

interface DocumentRow {
  id: string;
  owner_id: string;
  file_name: string;
  file_size: number;
  file_type: DocumentFileType;
  page_count: number;
  pages: DocumentPage[];
  extracted_text: string;
  created_at: Date;
}

interface MessageRow {
  id: string;
  document_id: string;
  owner_id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: number[];
  grounded: boolean;
  created_at: Date;
}

function mapDoc(row: DocumentRow): UploadedDocumentEntity {
  return {
    id: row.id,
    ownerId: row.owner_id,
    fileName: row.file_name,
    fileSize: row.file_size,
    fileType: row.file_type,
    pageCount: row.page_count,
    pages: Array.isArray(row.pages) ? row.pages : [],
    extractedText: row.extracted_text,
    createdAt: row.created_at.toISOString(),
  };
}

function mapMsg(row: MessageRow): DocumentMessageEntity {
  return {
    id: row.id,
    documentId: row.document_id,
    ownerId: row.owner_id,
    role: row.role,
    content: row.content,
    citations: Array.isArray(row.citations) ? row.citations : [],
    grounded: row.grounded,
    createdAt: row.created_at.toISOString(),
  };
}

export async function createDocumentRecord(input: {
  ownerId: string;
  fileName: string;
  fileSize: number;
  fileType: DocumentFileType;
  pageCount: number;
  pages: DocumentPage[];
  extractedText: string;
}): Promise<UploadedDocumentEntity> {
  const pool = getPool();
  const { rows } = await pool.query<DocumentRow>(
    `INSERT INTO uploaded_documents (owner_id, file_name, file_size, file_type, page_count, pages, extracted_text)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
     RETURNING id, owner_id, file_name, file_size, file_type, page_count, pages, extracted_text, created_at`,
    [
      input.ownerId,
      input.fileName,
      input.fileSize,
      input.fileType,
      input.pageCount,
      JSON.stringify(input.pages),
      input.extractedText,
    ]
  );
  return mapDoc(rows[0]);
}

export async function listDocumentsByOwner(ownerId: string): Promise<UploadedDocumentEntity[]> {
  const pool = getPool();
  const { rows } = await pool.query<DocumentRow>(
    `SELECT id, owner_id, file_name, file_size, file_type, page_count, pages, extracted_text, created_at
     FROM uploaded_documents
     WHERE owner_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [ownerId]
  );
  return rows.map(mapDoc);
}

export async function getDocumentById(id: string, ownerId: string): Promise<UploadedDocumentEntity | null> {
  const pool = getPool();
  const { rows } = await pool.query<DocumentRow>(
    `SELECT id, owner_id, file_name, file_size, file_type, page_count, pages, extracted_text, created_at
     FROM uploaded_documents
     WHERE id = $1 AND owner_id = $2`,
    [id, ownerId]
  );
  return rows[0] ? mapDoc(rows[0]) : null;
}

export async function deleteDocumentById(id: string, ownerId: string): Promise<boolean> {
  const pool = getPool();
  const res = await pool.query(`DELETE FROM uploaded_documents WHERE id = $1 AND owner_id = $2`, [id, ownerId]);
  return (res.rowCount ?? 0) > 0;
}

export async function listDocumentMessages(
  documentId: string,
  ownerId: string
): Promise<DocumentMessageEntity[]> {
  const pool = getPool();
  const { rows } = await pool.query<MessageRow>(
    `SELECT id, document_id, owner_id, role, content, citations, grounded, created_at
     FROM document_messages
     WHERE document_id = $1 AND owner_id = $2
     ORDER BY created_at ASC`,
    [documentId, ownerId]
  );
  return rows.map(mapMsg);
}

export async function addDocumentMessages(
  messages: {
    documentId: string;
    ownerId: string;
    role: 'user' | 'assistant';
    content: string;
    citations: number[];
    grounded: boolean;
  }[]
): Promise<DocumentMessageEntity[]> {
  const pool = getPool();
  const inserted: DocumentMessageEntity[] = [];
  for (const msg of messages) {
    const { rows } = await pool.query<MessageRow>(
      `INSERT INTO document_messages (document_id, owner_id, role, content, citations, grounded)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       RETURNING id, document_id, owner_id, role, content, citations, grounded, created_at`,
      [msg.documentId, msg.ownerId, msg.role, msg.content, JSON.stringify(msg.citations), msg.grounded]
    );
    inserted.push(mapMsg(rows[0]));
  }
  return inserted;
}

export async function clearDocumentMessages(documentId: string, ownerId: string): Promise<boolean> {
  const pool = getPool();
  const doc = await getDocumentById(documentId, ownerId);
  if (!doc) return false;
  await pool.query(`DELETE FROM document_messages WHERE document_id = $1 AND owner_id = $2`, [
    documentId,
    ownerId,
  ]);
  return true;
}
