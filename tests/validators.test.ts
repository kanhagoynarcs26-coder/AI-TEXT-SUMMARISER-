import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from '../server/types.ts';
import { countWords, normalizeWhitespace, parseSummaryMode, validateGenerateInput } from '../server/validators.ts';

describe('Input validation & normalization', () => {
  it('rejects empty text input', () => {
    assert.throws(
      () => validateGenerateInput({ sourceText: '   \n\t  ', mode: 'medium' }),
      (err: unknown) => err instanceof AppError && err.code === 'EMPTY_INPUT' && err.statusCode === 400
    );
  });

  it('rejects insufficient text length below 100 characters', () => {
    assert.throws(
      () => validateGenerateInput({ sourceText: 'Too short text with several words but under one hundred characters.', mode: 'short' }),
      (err: unknown) => err instanceof AppError && err.code === 'INSUFFICIENT_TEXT'
    );
  });

  it('rejects invalid summary modes', () => {
    assert.throws(
      () => parseSummaryMode('ultra-long'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MODE'
    );
  });

  it('normalizes extra whitespace and accepts valid short/medium/long modes', () => {
    const raw = '  Artificial   intelligence   transforms   modern   education   and   scientific   research   across   universities   worldwide.  ';
    const result = validateGenerateInput({
      sourceText: raw,
      mode: 'LONG',
      title: '  AI   in Education  ',
    });

    assert.equal(result.mode, 'long');
    assert.equal(result.title, 'AI in Education');
    assert.ok(!result.sourceText.includes('   '));
    assert.equal(normalizeWhitespace('hello   world\n\n\n\nthere'), 'hello world\n\nthere');
    assert.equal(countWords('one two   three\nfour'), 4);
  });
});
