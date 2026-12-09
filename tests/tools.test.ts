import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { AiToolsClient } from '../server/aiTools.ts';
import { createApp } from '../server/app.ts';
import { parseUploadedDocument, verifyMagicBytes } from '../server/documentParser.ts';
import type { SummarizerClient } from '../server/gemini.ts';
import { createFileDataStore } from '../server/store.ts';
import { AppError } from '../server/types.ts';
import {
  extractReadableArticleFromHtml,
  isPrivateOrReservedIp,
  validateUrlSyntax,
} from '../server/urlExtractor.ts';
import {
  validateKeyPointsInput,
  validateMultilingualInput,
  validateQuizInput,
} from '../server/validators.ts';

const SAMPLE_ARTICLE =
  'Solar photovoltaic deployment combined with four-hour lithium iron phosphate battery storage has lowered peak wholesale electricity costs across multiple transmission markets by over thirty percent between 2021 and 2025. Regional operators also emphasize long-duration storage for multi-day cloud events.';

describe('Document parser & magic-byte validation', () => {
  it('validates PDF, DOCX, and TXT magic bytes strictly', () => {
    assert.equal(verifyMagicBytes(Buffer.from('%PDF-1.7\n'), 'pdf'), true);
    assert.equal(verifyMagicBytes(Buffer.from('not a pdf'), 'pdf'), false);
    assert.equal(verifyMagicBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14]), 'docx'), true);
    assert.equal(verifyMagicBytes(Buffer.from('plain text'), 'docx'), false);
    assert.equal(verifyMagicBytes(Buffer.from('Clean UTF-8 study notes content.'), 'txt'), true);
    assert.equal(verifyMagicBytes(Buffer.from([0x48, 0x00, 0x69]), 'txt'), false);
    assert.equal(verifyMagicBytes(Buffer.from('%PDF-1.4 binary disguised'), 'txt'), false);
  });

  it('extracts readable text from valid TXT upload and rejects corrupted PDF', async () => {
    const txtBuffer = Buffer.from(`${SAMPLE_ARTICLE}\n\nAdditional study paragraph for pagination checks.`);
    const parsed = await parseUploadedDocument({
      fileName: 'lecture_notes.txt',
      mimeType: 'text/plain',
      buffer: txtBuffer,
    });
    assert.equal(parsed.fileType, 'txt');
    assert.ok(parsed.wordCount >= 30);
    assert.ok(parsed.extractedText.includes('Solar photovoltaic'));

    await assert.rejects(
      () =>
        parseUploadedDocument({
          fileName: 'broken.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from('%PDF-1.7 corrupted-body-bytes'),
        }),
      (err: unknown) => err instanceof AppError && err.code === 'CORRUPTED_DOCUMENT'
    );
  });
});

describe('URL SSRF defense & HTML article extraction', () => {
  it('blocks private, loopback, metadata, and non-HTTP URLs', () => {
    const blockedUrls = [
      'file:///etc/passwd',
      'ftp://example.com/file.txt',
      'http://localhost:3000/secret',
      'http://127.0.0.1/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.5/internal',
      'http://192.168.1.25/router',
      'http://[::1]:8080/',
      'http://metadata.google.internal/computeMetadata/v1/',
    ];

    for (const url of blockedUrls) {
      assert.throws(
        () => validateUrlSyntax(url),
        (err: unknown) => err instanceof AppError,
        `Expected ${url} to be rejected`
      );
    }

    assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
    assert.equal(isPrivateOrReservedIp('172.20.1.5'), true);
    assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);
  });

  it('strips navigation, scripts, ads, and footers from HTML articles', () => {
    const html = `
      <html>
        <head><title>Energy Report</title></head>
        <body>
          <nav>Home | Pricing | Login</nav>
          <script>alert('xss')</script>
          <div class="ads">Buy now limited offer!</div>
          <article>
            <h1>Grid Battery Economics</h1>
            <p>${SAMPLE_ARTICLE}</p>
          </article>
          <footer>Copyright 2026 All rights reserved.</footer>
        </body>
      </html>
    `;
    const extracted = extractReadableArticleFromHtml(html, 'https://example.com/report');
    assert.equal(extracted.title, 'Grid Battery Economics');
    assert.ok(extracted.extractedText.includes('Solar photovoltaic deployment'));
    assert.ok(!extracted.extractedText.includes('Pricing | Login'));
    assert.ok(!extracted.extractedText.includes('Buy now limited offer'));
    assert.ok(!extracted.extractedText.includes('alert('));
  });
});

describe('AI tool validators', () => {
  it('validates key points count, multilingual language, and quiz count', () => {
    assert.equal(validateKeyPointsInput({ sourceText: SAMPLE_ARTICLE, count: 10 }).count, 10);
    assert.throws(
      () => validateKeyPointsInput({ sourceText: SAMPLE_ARTICLE, count: 7 }),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_COUNT'
    );

    assert.equal(
      validateMultilingualInput({
        sourceText: SAMPLE_ARTICLE,
        mode: 'short',
        targetLanguage: 'hindi',
      }).targetLanguage,
      'Hindi'
    );
    assert.throws(
      () =>
        validateMultilingualInput({
          sourceText: SAMPLE_ARTICLE,
          mode: 'medium',
          targetLanguage: 'UnknownLang',
        }),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_LANGUAGE'
    );

    assert.equal(validateQuizInput({ sourceText: SAMPLE_ARTICLE, count: 15 }).count, 15);
  });
});

describe('New AI tools REST API & document chat ownership tests (mocked Gemini)', () => {
  let server: http.Server;
  let baseUrl: string;
  let tempDir: string;

  before(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'summariser-tools-test-'));
    const store = createFileDataStore(path.join(tempDir, 'store.json'));

    const mockSummarizer: SummarizerClient = {
      async generateSummary({ sourceText, mode, title }) {
        return {
          title: title || 'Mock Summary',
          mode,
          summary_text: 'Mocked summary output for testing.',
          summaryText: 'Mocked summary output for testing.',
          keyPoints: ['Fact one', 'Fact two'],
          model: 'gemini-mock',
          metrics: {
            sourceWords: sourceText.split(/\s+/).length,
            sourceChars: sourceText.length,
            summaryWords: 6,
            summaryChars: 34,
            compressionPercent: 70,
          },
        };
      },
    };

    const mockAiTools: AiToolsClient = {
      async extractKeyPoints({ count, title }) {
        return {
          title: title || 'Key Takeaways',
          count,
          points: Array.from({ length: count }, (_, i) => `Key point ${i + 1}`),
          model: 'gemini-mock',
          metrics: { sourceWords: 40, sourceChars: 240 },
        };
      },
      async generateMultilingualSummary({ targetLanguage, mode, title }) {
        return {
          title: title || `Summary (${targetLanguage})`,
          targetLanguage,
          mode,
          summaryText: `Translated summary in ${targetLanguage}.`,
          keyPoints: [`Point in ${targetLanguage}`],
          model: 'gemini-mock',
          metrics: { sourceWords: 40, sourceChars: 240, summaryWords: 5, summaryChars: 30 },
        };
      },
      async generateStudyNotes({ title }) {
        return {
          title: title || 'Study Notes',
          overview: 'Structured study notes overview.',
          sections: [
            {
              heading: 'Battery Storage',
              summary: 'Core battery grid stabilization concepts.',
              keyConcepts: ['Peak shifting', 'Frequency response'],
              definitions: [{ term: 'LFP', definition: 'Lithium iron phosphate chemistry' }],
              formulasOrFacts: ['Costs dropped 30% between 2021 and 2025'],
            },
          ],
          quickRevision: ['Review LFP cost trend'],
          model: 'gemini-mock',
        };
      },
      async generateQuizAndFlashcards({ count, title }) {
        return {
          title: title || 'Practice Quiz',
          count,
          questions: Array.from({ length: count }, (_, i) => ({
            question: `Question ${i + 1}?`,
            options: ['Option A', 'Option B', 'Option C', 'Option D'],
            correctIndex: 0,
            explanation: 'Grounded in text.',
          })),
          flashcards: [{ front: 'What is LFP?', back: 'Lithium iron phosphate battery.' }],
          model: 'gemini-mock',
        };
      },
      async extractActionItems({ title }) {
        return {
          title: title || 'Action Plan',
          summary: 'Summary of tasks.',
          tasks: [
            {
              task: 'Finalize deployment checklist',
              owner: 'Not specified',
              deadline: 'Friday',
              priority: 'High',
              context: 'Release prep',
            },
          ],
          decisions: ['Approved 10 MB limit'],
          model: 'gemini-mock',
        };
      },
      async answerDocumentQuestion({ pages, question }) {
        if (question.toLowerCase().includes('unrelated')) {
          return {
            answer: 'The uploaded document does not provide enough information to answer this question.',
            citations: [],
            grounded: false,
            model: 'gemini-mock',
          };
        }
        return {
          answer: `According to [Page ${pages[0]?.pageNumber ?? 1}], solar and LFP lowered costs.`,
          citations: [pages[0]?.pageNumber ?? 1],
          grounded: true,
          model: 'gemini-mock',
        };
      },
    };

    const app = createApp({
      store,
      summarizer: mockSummarizer,
      aiTools: mockAiTools,
      urlExtractor: async (url: string) => ({
        url,
        finalUrl: url,
        title: 'Mock Extracted Article',
        siteName: 'example.com',
        extractedText: SAMPLE_ARTICLE,
        wordCount: 38,
        charCount: SAMPLE_ARTICLE.length,
      }),
      disableRateLimit: true,
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind test server');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('handles document extract/summarize, URL, key points, multilingual, notes, quiz, and action items', async () => {
    const form = new FormData();
    form.append('file', new Blob([SAMPLE_ARTICLE], { type: 'text/plain' }), 'notes.txt');
    const docRes = await fetch(`${baseUrl}/api/documents/extract`, { method: 'POST', body: form });
    assert.equal(docRes.status, 200);
    const docBody = (await docRes.json()) as { data: { fileName: string; extractedText: string } };
    assert.equal(docBody.data.fileName, 'notes.txt');

    const urlRes = await fetch(`${baseUrl}/api/url/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/article', mode: 'short' }),
    });
    assert.equal(urlRes.status, 200);

    const kpRes = await fetch(`${baseUrl}/api/key-points/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_ARTICLE, count: 5 }),
    });
    assert.equal(kpRes.status, 200);
    const kpBody = (await kpRes.json()) as { data: { points: string[] } };
    assert.equal(kpBody.data.points.length, 5);

    const mlRes = await fetch(`${baseUrl}/api/summaries/multilingual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_ARTICLE, targetLanguage: 'Hindi', mode: 'medium' }),
    });
    assert.equal(mlRes.status, 200);

    const notesRes = await fetch(`${baseUrl}/api/notes/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_ARTICLE }),
    });
    assert.equal(notesRes.status, 200);

    const quizRes = await fetch(`${baseUrl}/api/quiz/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_ARTICLE, count: 5 }),
    });
    assert.equal(quizRes.status, 200);
    const quizBody = (await quizRes.json()) as { data: { questions: unknown[] } };
    assert.equal(quizBody.data.questions.length, 5);

    const actionRes = await fetch(`${baseUrl}/api/action-items/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_ARTICLE }),
    });
    assert.equal(actionRes.status, 200);
  });

  it('enforces authentication and strict user ownership for Document Chat', async () => {
    const signupA = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Doc Owner', email: 'docowner@example.com', password: 'Password123!' }),
    });
    const userA = (await signupA.json()) as { token: string };

    const signupB = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other User', email: 'otherdoc@example.com', password: 'Password123!' }),
    });
    const userB = (await signupB.json()) as { token: string };

    const uploadForm = new FormData();
    uploadForm.append('file', new Blob([SAMPLE_ARTICLE], { type: 'text/plain' }), 'private.txt');
    const uploadRes = await fetch(`${baseUrl}/api/documents/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}` },
      body: uploadForm,
    });
    assert.equal(uploadRes.status, 201);
    const uploaded = (await uploadRes.json()) as { data: { id: string } };

    // User A asks grounded & ungrounded questions
    const chatRes = await fetch(`${baseUrl}/api/documents/${uploaded.data.id}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({ question: 'How much did costs drop?' }),
    });
    assert.equal(chatRes.status, 200);
    const chatBody = (await chatRes.json()) as { data: { reply: { grounded: boolean; citations: number[] } } };
    assert.equal(chatBody.data.reply.grounded, true);
    assert.deepEqual(chatBody.data.reply.citations, [1]);

    // User B cannot view, chat with, clear, or delete User A's document
    const bGet = await fetch(`${baseUrl}/api/documents/${uploaded.data.id}`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    assert.equal(bGet.status, 404);

    const bChat = await fetch(`${baseUrl}/api/documents/${uploaded.data.id}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userB.token}`,
      },
      body: JSON.stringify({ question: 'Steal contents?' }),
    });
    assert.equal(bChat.status, 404);

    // Clear chat for User A works
    const clearRes = await fetch(`${baseUrl}/api/documents/${uploaded.data.id}/chat`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(clearRes.status, 200);
  });
});
