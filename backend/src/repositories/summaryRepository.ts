import { getPool } from '../db/pool.js';
import type { SummaryMode } from '../validators/summaryValidator.js';

export interface SummaryEntity {
  id: string;
  ownerId: string;
  title: string;
  sourceText: string;
  mode: SummaryMode;
  summaryText: string;
  keyPoints: string[];
  createdAt: string;
  updatedAt: string;
}

interface SummaryRow {
  id: string;
  owner_id: string;
  title: string;
  source_text: string;
  mode: SummaryMode;
  summary_text: string;
  key_points: string[];
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: SummaryRow): SummaryEntity {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    sourceText: row.source_text,
    mode: row.mode,
    summaryText: row.summary_text,
    keyPoints: Array.isArray(row.key_points) ? row.key_points : [],
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function createSummaryRecord(input: {
  ownerId: string;
  title: string;
  sourceText: string;
  mode: SummaryMode;
  summaryText: string;
  keyPoints: string[];
}): Promise<SummaryEntity> {
  const pool = getPool();
  const { rows } = await pool.query<SummaryRow>(
    `INSERT INTO summaries (owner_id, title, source_text, mode, summary_text, key_points)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     RETURNING id, owner_id, title, source_text, mode, summary_text, key_points, created_at, updated_at`,
    [
      input.ownerId,
      input.title,
      input.sourceText,
      input.mode,
      input.summaryText,
      JSON.stringify(input.keyPoints),
    ]
  );
  return mapRow(rows[0]);
}

export async function listSummaryRecords(params: {
  ownerId: string;
  search: string;
  mode: 'all' | SummaryMode;
  page: number;
  limit: number;
}) {
  const pool = getPool();
  const conditions: string[] = ['owner_id = $1'];
  const values: unknown[] = [params.ownerId];

  if (params.mode !== 'all') {
    values.push(params.mode);
    conditions.push(`mode = $${values.length}`);
  }

  if (params.search.trim()) {
    values.push(`%${params.search.trim()}%`);
    const idx = values.length;
    conditions.push(`(title ILIKE $${idx} OR summary_text ILIKE $${idx} OR source_text ILIKE $${idx})`);
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM summaries WHERE ${whereClause}`,
    values
  );
  const total = Number(countResult.rows[0]?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / params.limit));
  const safePage = Math.min(params.page, totalPages);
  const offset = (safePage - 1) * params.limit;

  const listValues = [...values, params.limit, offset];
  const { rows } = await pool.query<SummaryRow>(
    `SELECT id, owner_id, title, source_text, mode, summary_text, key_points, created_at, updated_at
     FROM summaries
     WHERE ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
    listValues
  );

  return {
    items: rows.map(mapRow),
    total,
    page: safePage,
    limit: params.limit,
    totalPages,
  };
}

export async function getSummaryRecordById(
  id: string,
  ownerId: string
): Promise<SummaryEntity | null> {
  const pool = getPool();
  const { rows } = await pool.query<SummaryRow>(
    `SELECT id, owner_id, title, source_text, mode, summary_text, key_points, created_at, updated_at
     FROM summaries
     WHERE id = $1 AND owner_id = $2`,
    [id, ownerId]
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function updateSummaryRecord(
  id: string,
  ownerId: string,
  patch: {
    title?: string;
    summaryText?: string;
    mode?: SummaryMode;
    keyPoints?: string[];
  }
): Promise<SummaryEntity | null> {
  const pool = getPool();
  const sets: string[] = ['updated_at = NOW()'];
  const values: unknown[] = [];

  if (patch.title !== undefined) {
    values.push(patch.title);
    sets.push(`title = $${values.length}`);
  }
  if (patch.summaryText !== undefined) {
    values.push(patch.summaryText);
    sets.push(`summary_text = $${values.length}`);
  }
  if (patch.mode !== undefined) {
    values.push(patch.mode);
    sets.push(`mode = $${values.length}`);
  }
  if (patch.keyPoints !== undefined) {
    values.push(JSON.stringify(patch.keyPoints));
    sets.push(`key_points = $${values.length}::jsonb`);
  }

  values.push(id, ownerId);
  const { rows } = await pool.query<SummaryRow>(
    `UPDATE summaries
     SET ${sets.join(', ')}
     WHERE id = $${values.length - 1} AND owner_id = $${values.length}
     RETURNING id, owner_id, title, source_text, mode, summary_text, key_points, created_at, updated_at`,
    values
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function deleteSummaryRecord(id: string, ownerId: string): Promise<boolean> {
  const pool = getPool();
  const result = await pool.query(
    `DELETE FROM summaries WHERE id = $1 AND owner_id = $2`,
    [id, ownerId]
  );
  return (result.rowCount ?? 0) > 0;
}
