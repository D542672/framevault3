import dns from 'node:dns/promises';
import net from 'node:net';

export interface UrlValidationResult {
  valid: boolean;
  url?: URL;
  reason?: string;
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to a private, loopback,
 * link-local, multicast, or cloud-metadata range that must never be fetched
 * by the server.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped);
    }
  }

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // Loopback 127.0.0.0/8
    if (a === 169 && b === 254) return true; // Link-local / metadata 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 192 && b === 0) return true; // TEST-NET-1 / IETF protocol assignments
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

/**
 * Normalizes and checks if a hostname matches an adapter's explicit allowlist.
 * Exact matches and valid subdomains are allowed when specified safely.
 */
export function isHostAllowed(hostname: string, allowedHosts: string[]): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  if (net.isIP(host) !== 0) {
    return false;
  }
  return allowedHosts.some((entry) => {
    const normalized = entry.trim().toLowerCase().replace(/\.$/, '');
    if (normalized.startsWith('*.')) {
      const suffix = normalized.slice(1); // ".example.com"
      return host.endsWith(suffix) && host.length > suffix.length;
    }
    return host === normalized;
  });
}

/**
 * Strictly validates an untrusted URL against HTTPS-only, no credentials,
 * standard HTTPS port, and the provided domain allowlist.
 */
export function validateExternalUrl(rawUrl: string, allowedHosts: string[]): UrlValidationResult {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'URL is empty.' };
  }

  if (rawUrl.length > 2048) {
    return { valid: false, reason: 'URL exceeds maximum length.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'URL is malformed.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Embedded credentials in URLs are not allowed.' };
  }

  if (parsed.port && parsed.port !== '443') {
    return { valid: false, reason: 'Only standard HTTPS port 443 is permitted.' };
  }

  if (!isHostAllowed(parsed.hostname, allowedHosts)) {
    return { valid: false, reason: `Host "${parsed.hostname}" is not in the source allowlist.` };
  }

  return { valid: true, url: parsed };
}

/**
 * Performs DNS resolution to verify the target hostname does not resolve to
 * any private, loopback, link-local, or reserved IP address.
 */
export async function assertPublicDns(hostname: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!records.length) {
      return { ok: false, reason: 'Hostname did not resolve to any IP address.' };
    }
    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        return { ok: false, reason: 'Hostname resolves to a restricted network address.' };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'DNS resolution failed for target host.' };
  }
}

/**
 * Resolves a potentially relative URL against a base origin and returns it only
 * if it uses HTTPS (and optionally matches allowed hosts).
 */
export function resolveSafeHttpsUrl(
  candidate: string | undefined | null,
  baseUrl: string,
  allowedHosts?: string[],
): string | null {
  if (!candidate || typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.startsWith('javascript:') || trimmed.startsWith('data:') || trimmed.startsWith('vbscript:')) {
    return null;
  }

  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'https:') {
      if (resolved.protocol === 'http:') {
        resolved.protocol = 'https:';
      } else {
        return null;
      }
    }
    if (resolved.username || resolved.password) return null;
    if (allowedHosts && !isHostAllowed(resolved.hostname, allowedHosts)) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}
