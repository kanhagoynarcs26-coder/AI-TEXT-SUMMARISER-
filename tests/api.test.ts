import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server/app.ts';
import { signAuthToken } from '../server/auth.ts';
import type { SummarizerClient } from '../server/gemini.ts';
import { createFileDataStore } from '../server/store.ts';
import { AppError } from '../server/types.ts';

const SAMPLE_TEXT =
  'Renewable energy storage systems including utility-scale lithium iron phosphate batteries and long-duration iron-air technologies play a critical role in stabilizing modern electricity grids with high solar and wind penetration.';

describe('REST API integration tests (mocked Gemini client)', () => {
  let server: http.Server;
  let baseUrl: string;
  let tempDir: string;
  let shouldFailGemini = false;

  before(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'summariser-test-'));
    const store = createFileDataStore(path.join(tempDir, 'store.json'));

    const mockSummarizer: SummarizerClient = {
      async generateSummary({ sourceText, mode, title }) {
        if (shouldFailGemini) {
          throw new AppError(502, 'GEMINI_UPSTREAM_ERROR', 'Simulated Gemini failure');
        }
        const summaryText =
          mode === 'short'
            ? 'Utility-scale battery storage stabilizes renewable electricity grids.'
            : mode === 'long'
              ? 'Utility-scale lithium iron phosphate and long-duration iron-air storage systems stabilize modern electricity grids that rely heavily on variable solar and wind generation.'
              : 'Battery storage technologies help stabilize electricity grids powered by solar and wind energy.';

        return {
          title: title || 'Renewable Grid Storage',
          mode,
          summary_text: summaryText,
          summaryText,
          keyPoints: ['Batteries stabilize renewable grids', 'Supports solar and wind integration'],
          model: 'gemini-4-hydrogen-mock',
          metrics: {
            sourceWords: sourceText.split(/\s+/).length,
            sourceChars: sourceText.length,
            summaryWords: summaryText.split(/\s+/).length,
            summaryChars: summaryText.length,
            compressionPercent: 60,
          },
        };
      },
    };

    const app = createApp({
      store,
      summarizer: mockSummarizer,
      disableRateLimit: true,
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to resolve test server port');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('serves GET /health', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string };
    assert.equal(body.status, 'ok');
  });

  it('generates summaries on POST /api/summaries/generate and /api/summarize', async () => {
    const res = await fetch(`${baseUrl}/api/summaries/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_TEXT, mode: 'short' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { data: { summaryText: string; title: string } };
    assert.ok(body.data.summaryText.length > 10);
    assert.equal(body.data.title, 'Renewable Grid Storage');

    const aliasRes = await fetch(`${baseUrl}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: SAMPLE_TEXT, mode: 'medium' }),
    });
    assert.equal(aliasRes.status, 200);
  });

  it('rejects invalid mode and propagates Gemini failure honestly', async () => {
    const badModeRes = await fetch(`${baseUrl}/api/summaries/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_TEXT, mode: 'invalid' }),
    });
    assert.equal(badModeRes.status, 400);

    shouldFailGemini = true;
    const failRes = await fetch(`${baseUrl}/api/summaries/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceText: SAMPLE_TEXT, mode: 'medium' }),
    });
    shouldFailGemini = false;
    assert.equal(failRes.status, 502);
  });

  it('enforces authentication, CRUD, search, pagination, and strict user ownership', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/summaries`);
    assert.equal(unauthRes.status, 401);

    const signupA = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Tester',
        email: 'alice@example.com',
        password: 'Password123!',
      }),
    });
    assert.equal(signupA.status, 201);
    const userA = (await signupA.json()) as { token: string; user: { id: string } };

    const signupB = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bob Tester',
        email: 'bob@example.com',
        password: 'Password123!',
      }),
    });
    assert.equal(signupB.status, 201);
    const userB = (await signupB.json()) as { token: string; user: { id: string } };

    // Create 3 summaries for User A (even if maliciously passing ownerId in body)
    const createdIds: string[] = [];
    for (const [idx, mode] of (['short', 'medium', 'long'] as const).entries()) {
      const createRes = await fetch(`${baseUrl}/api/summaries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.token}`,
        },
        body: JSON.stringify({
          ownerId: userB.user.id,
          title: `Research Note ${idx + 1}`,
          sourceText: SAMPLE_TEXT,
          mode,
          summaryText: `Summary output ${idx + 1} for ${mode}`,
        }),
      });
      assert.equal(createRes.status, 201);
      const created = (await createRes.json()) as { data: { id: string; ownerId: string } };
      assert.equal(created.data.ownerId, userA.user.id);
      createdIds.push(created.data.id);
    }

    // Pagination & search for User A
    const page1Res = await fetch(`${baseUrl}/api/summaries?page=1&limit=2`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as {
      data: { items: unknown[]; total: number; totalPages: number };
    };
    assert.equal(page1.data.total, 3);
    assert.equal(page1.data.totalPages, 2);
    assert.equal(page1.data.items.length, 2);

    const searchRes = await fetch(`${baseUrl}/api/summaries?mode=short&search=Research`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(searchRes.status, 200);
    const searchData = (await searchRes.json()) as { data: { total: number } };
    assert.equal(searchData.data.total, 1);

    // Ownership isolation: User B cannot view, edit, or delete User A's summary
    const targetId = createdIds[0];
    const bGet = await fetch(`${baseUrl}/api/summaries/${targetId}`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    assert.equal(bGet.status, 404);

    const bPatch = await fetch(`${baseUrl}/api/summaries/${targetId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userB.token}`,
      },
      body: JSON.stringify({ title: 'Tampered' }),
    });
    assert.equal(bPatch.status, 404);

    const bDelete = await fetch(`${baseUrl}/api/summaries/${targetId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    assert.equal(bDelete.status, 404);

    // User A edits and deletes own summary
    const aPatch = await fetch(`${baseUrl}/api/summaries/${targetId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({ title: 'Updated Research Title' }),
    });
    assert.equal(aPatch.status, 200);
    const patched = (await aPatch.json()) as { data: { title: string } };
    assert.equal(patched.data.title, 'Updated Research Title');

    const aDelete = await fetch(`${baseUrl}/api/summaries/${targetId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(aDelete.status, 200);

    // Expired token rejection
    const expiredToken = signAuthToken(
      { id: userA.user.id, email: 'alice@example.com', name: 'Alice Tester' },
      -10
    );
    const expiredRes = await fetch(`${baseUrl}/api/summaries`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);
  });
});
