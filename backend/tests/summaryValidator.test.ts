import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HttpError, validateGeneratePayload } from '../src/validators/summaryValidator.js';

describe('Backend summary payload validator', () => {
  it('rejects empty text', () => {
    assert.throws(
      () => validateGeneratePayload({ sourceText: '   ', mode: 'short' }),
      (err: unknown) => err instanceof HttpError && err.code === 'EMPTY_INPUT'
    );
  });

  it('rejects invalid mode', () => {
    assert.throws(
      () =>
        validateGeneratePayload({
          sourceText:
            'This is a valid length paragraph containing well over one hundred characters and enough words for testing summary mode validation.',
          mode: 'extreme',
        }),
      (err: unknown) => err instanceof HttpError && err.code === 'INVALID_MODE'
    );
  });

  it('accepts valid payload and trims whitespace', () => {
    const out = validateGeneratePayload({
      sourceText: '  This is a sufficiently long source passage containing more than one hundred characters and eight words for summarization testing.  ',
      mode: 'MEDIUM',
    });
    assert.equal(out.mode, 'medium');
    assert.ok(!out.sourceText.startsWith(' '));
  });
});
