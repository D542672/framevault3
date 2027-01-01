import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes, formatDurationSeconds, getSafeExternalUrl, isHttpsUrl } from './format';

test('formatDurationSeconds formats hours, minutes, and seconds', () => {
  assert.equal(formatDurationSeconds(0), '0:00');
  assert.equal(formatDurationSeconds(65), '1:05');
  assert.equal(formatDurationSeconds(3661), '1:01:01');
});

test('formatBytes formats human-readable file sizes', () => {
  assert.equal(formatBytes(null), 'Unknown size');
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
});

test('URL helpers reject unsafe schemes and credentials', () => {
  assert.equal(getSafeExternalUrl('https://www.pornhub.com'), 'https://www.pornhub.com/');
  assert.equal(getSafeExternalUrl('javascript:alert(1)'), null);
  assert.equal(isHttpsUrl('https://www.xvideos.com/best'), true);
  assert.equal(isHttpsUrl('http://www.xvideos.com/best'), false);
});
