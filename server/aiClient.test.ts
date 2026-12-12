
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAiRateLimit,
  classifyAiError,
  isOriginAllowedForClientApi,
  resetAiRateLimitsForTests,
  resolveGeminiApiKey,
} from './aiClient';

test('resolveGeminiApiKey prefers GEMINI_API_KEY2 and falls back to GEMINI_API_KEY', () => {
  const both = resolveGeminiApiKey({
    GEMINI_API_KEY2: 'real-key-2',
    GEMINI_API_KEY: 'real-key-1',
  });

  assert.deepEqual(both, {
    apiKey: 'real-key-2',
    source: 'GEMINI_API_KEY2',
  });

  const fallback = resolveGeminiApiKey({
    GEMINI_API_KEY2: 'MY_GEMINI_API_KEY',
    GEMINI_API_KEY: 'real-key-1',
  });

  assert.deepEqual(fallback, {
    apiKey: 'real-key-1',
    source: 'GEMINI_API_KEY',
  });

  const none = resolveGeminiApiKey({
    GEMINI_API_KEY2: '',
    GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
  });

  assert.deepEqual(none, {
    apiKey: null,
    source: 'none',
  });
});

test('checkAiRateLimit enforces sliding window limits and recovers after window', () => {
  resetAiRateLimitsForTests();

  const base = 1_700_000_000_000;

  assert.equal(
    checkAiRateLimit('client-a', base, 2, 10_000).allowed,
    true
  );

  assert.equal(
    checkAiRateLimit('client-a', base + 1000, 2, 10_000).allowed,
    true
  );

  const blocked = checkAiRateLimit(
    'client-a',
    base + 2000,
    2,
    10_000
  );

  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  const recovered = checkAiRateLimit(
    'client-a',
    base + 11_000,
    2,
    10_000
  );

  assert.equal(recovered.allowed, true);
});

test('classifyAiError maps Gemini upstream errors safely without leaking raw messages', () => {
  const invalid = classifyAiError(
    new Error('API_KEY_INVALID for key AIzaFakeSecretValue123')
  );

  assert.equal(invalid.status, 401);
  assert.equal(invalid.code, 'INVALID_KEY');
  assert.equal(invalid.retryable, false);
  assert.equal(
    invalid.message.includes('AIzaFakeSecretValue123'),
    false
  );

  const quota = classifyAiError(
    new Error('429 RESOURCE_EXHAUSTED quota exceeded')
  );

  assert.equal(quota.status, 429);
  assert.equal(quota.code, 'QUOTA_EXCEEDED');

  // Quota errors must not be retried automatically.
  assert.equal(quota.retryable, false);

  const timeout = classifyAiError(
    new Error('fetch failed: request timed out')
  );

  assert.equal(timeout.status, 504);
  assert.equal(timeout.code, 'TIMEOUT');
  assert.equal(timeout.retryable, true);
});

test('isOriginAllowedForClientApi allows Capacitor/local/configured origins and rejects wildcard/foreign domains', () => {
  assert.equal(
    isOriginAllowedForClientApi('capacitor://localhost', {}),
    true
  );

  assert.equal(
    isOriginAllowedForClientApi('https://localhost', {}),
    true
  );

  assert.equal(
    isOriginAllowedForClientApi('http://localhost:3000', {}),
    true
  );

  assert.equal(
    isOriginAllowedForClientApi('https://calc.example.com', {
      APP_URL: 'https://calc.example.com/',
    }),
    true
  );

  assert.equal(
    isOriginAllowedForClientApi('https://mobile-api.example.com', {
      CORS_ALLOWED_ORIGINS: '*, https://mobile-api.example.com',
    }),
    true
  );

  assert.equal(
    isOriginAllowedForClientApi('https://evil.example.org', {
      CORS_ALLOWED_ORIGINS: '*',
    }),
    false
  );
});
