CREATE TABLE IF NOT EXISTS uploaded_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id TEXT NOT NULL,
  file_name VARCHAR(180) NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0),
  file_type VARCHAR(16) NOT NULL CHECK (file_type IN ('pdf', 'docx', 'txt')),
  page_count INTEGER NOT NULL DEFAULT 1,
  pages JSONB NOT NULL DEFAULT '[]'::jsonb,
  extracted_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_documents_owner_created
  ON uploaded_documents (owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS document_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES uploaded_documents(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL,
  role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  grounded BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_messages_doc_owner_created
  ON document_messages (document_id, owner_id, created_at ASC);
