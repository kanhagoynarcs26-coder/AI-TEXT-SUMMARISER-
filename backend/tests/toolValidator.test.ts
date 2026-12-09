import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isPrivateOrReservedIp, validatePublicArticleUrl } from '../src/services/urlService.js';
import { HttpError } from '../src/validators/summaryValidator.js';
import { parseItemCount, validateToolSourceText } from '../src/validators/toolValidator.js';

describe('Backend AI tools validators & SSRF defense', () => {
  it('validates item counts and source text requirements', () => {
    assert.equal(parseItemCount(5), 5);
    assert.equal(parseItemCount(15), 15);
    assert.throws(
      () => parseItemCount(12),
      (err: unknown) => err instanceof HttpError && err.code === 'INVALID_COUNT'
    );
    assert.throws(
      () => validateToolSourceText({ sourceText: 'Too short.' }),
      (err: unknown) => err instanceof HttpError && err.code === 'INSUFFICIENT_TEXT'
    );
  });

  it('blocks private IPv4/IPv6 ranges and local URLs', async () => {
    assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
    assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
    assert.equal(isPrivateOrReservedIp('10.10.0.1'), true);
    assert.equal(isPrivateOrReservedIp('::1'), true);
    assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);

    await assert.rejects(
      () => validatePublicArticleUrl('http://127.0.0.1:8080/internal'),
      (err: unknown) => err instanceof HttpError
    );
    await assert.rejects(
      () => validatePublicArticleUrl('file:///etc/hosts'),
      (err: unknown) => err instanceof HttpError
    );
  });
});
