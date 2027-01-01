import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isHostAllowed,
  isPrivateOrReservedIp,
  resolveSafeHttpsUrl,
  validateExternalUrl,
} from './urlGuard';

test('isPrivateOrReservedIp blocks loopback, RFC1918, link-local, and metadata IPs', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('172.16.4.1'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1'), true);
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);
  assert.equal(isPrivateOrReservedIp('1.1.1.1'), false);
});

test('isHostAllowed enforces exact allowlists and blocks IPs or localhost', () => {
  const allowed = ['www.pornhub.com', 'pornhub.com'];
  assert.equal(isHostAllowed('www.pornhub.com', allowed), true);
  assert.equal(isHostAllowed('PORNHUB.COM', allowed), true);
  assert.equal(isHostAllowed('evil.pornhub.com.attacker.com', allowed), false);
  assert.equal(isHostAllowed('localhost', allowed), false);
  assert.equal(isHostAllowed('127.0.0.1', allowed), false);
});

test('validateExternalUrl enforces HTTPS, no credentials, port 443, and host allowlist', () => {
  const allowed = ['www.xvideos.com', 'xvideos.com'];
  assert.equal(validateExternalUrl('https://www.xvideos.com/best', allowed).valid, true);
  assert.equal(validateExternalUrl('http://www.xvideos.com/best', allowed).valid, false);
  assert.equal(validateExternalUrl('https://user:pass@www.xvideos.com/best', allowed).valid, false);
  assert.equal(validateExternalUrl('https://www.xvideos.com:8443/best', allowed).valid, false);
  assert.equal(validateExternalUrl('https://www.pornhub.com/video', allowed).valid, false);
  assert.equal(validateExternalUrl('javascript:alert(1)', allowed).valid, false);
});

test('resolveSafeHttpsUrl upgrades relative paths and rejects unsafe schemes', () => {
  const allowed = ['www.pornhub.com', 'pornhub.com'];
  assert.equal(
    resolveSafeHttpsUrl('/view_video.php?viewkey=abc', 'https://www.pornhub.com', allowed),
    'https://www.pornhub.com/view_video.php?viewkey=abc',
  );
  assert.equal(resolveSafeHttpsUrl('javascript:void(0)', 'https://www.pornhub.com', allowed), null);
  assert.equal(resolveSafeHttpsUrl('data:text/html,hi', 'https://www.pornhub.com', allowed), null);
  assert.equal(resolveSafeHttpsUrl('https://evil.example/x', 'https://www.pornhub.com', allowed), null);
});
