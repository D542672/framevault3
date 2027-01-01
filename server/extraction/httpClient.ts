import type { ExtractionErrorCode } from './types';
import { assertPublicDns, validateExternalUrl } from './urlGuard';

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB cap
const MAX_REDIRECTS = 3;

export interface SafeFetchResult {
  ok: boolean;
  status?: number;
  finalUrl: string;
  contentType?: string;
  body?: string;
  errorCode?: ExtractionErrorCode;
  errorMessage?: string;
  durationMs: number;
}

export interface DetectedAccessGate {
  code: ExtractionErrorCode;
  title: string;
  message: string;
}

/**
 * Inspects HTML text for common access-control walls (age verification,
 * CAPTCHA, bot challenge, login wall, geo restriction).
 * Never attempts to bypass any wall—reports clearly so the user can open the
 * original site in a browser.
 */
export function detectAccessGate(html: string, status: number): DetectedAccessGate | null {
  const lower = html.slice(0, 32_000).toLowerCase();

  if (status === 429 || lower.includes('too many requests') || lower.includes('rate limit exceeded')) {
    return {
      code: 'RATE_LIMITED',
      title: 'Rate limit reached',
      message: 'The website temporarily limited automated requests. Wait a moment before retrying or open the site directly.',
    };
  }

  if (
    lower.includes('cf-challenge') ||
    lower.includes('just a moment...') ||
    lower.includes('g-recaptcha') ||
    lower.includes('hcaptcha') ||
    lower.includes('captcha-delivery') ||
    lower.includes('please verify you are a human')
  ) {
    return {
      code: 'CAPTCHA_REQUIRED',
      title: 'Human verification required',
      message: 'This website presented a CAPTCHA or bot-protection challenge. Automated bypass is disabled; open the original page in your browser.',
    };
  }

  if (
    lower.includes('age verification') ||
    lower.includes('verify your age') ||
    lower.includes('are you 18') ||
    lower.includes('over 18') ||
    lower.includes('entry-modal') ||
    lower.includes('age-disclaimer') ||
    (lower.includes('18+') && lower.includes('enter') && !lower.includes('video'))
  ) {
    return {
      code: 'AGE_GATE_REQUIRED',
      title: 'Age verification wall detected',
      message: 'The source website returned an age-verification screen before displaying listings. Open the original website directly to verify your age.',
    };
  }

  if (
    lower.includes('not available in your country') ||
    lower.includes('content is restricted in your region') ||
    lower.includes('unavailable in your location') ||
    lower.includes('geo-blocked')
  ) {
    return {
      code: 'GEO_RESTRICTED',
      title: 'Region restricted',
      message: 'The website indicates content is unavailable from this network location.',
    };
  }

  if (
    status === 401 ||
    (lower.includes('sign in to continue') && lower.includes('password'))
  ) {
    return {
      code: 'LOGIN_REQUIRED',
      title: 'Sign-in required',
      message: 'This page requires authentication on the original website. Use the original website login flow; passwords are never collected here.',
    };
  }

  if (status === 403) {
    return {
      code: 'ACCESS_DENIED',
      title: 'Access restricted by source site',
      message: 'The website denied direct automated retrieval (HTTP 403). Open the original website in your browser to browse directly.',
    };
  }

  return null;
}

/**
 * Fetches an external HTTPS page strictly validating every redirect hop
 * against the adapter's host allowlist and DNS public-IP checks.
 */
export async function safeFetchHtml(
  initialUrl: string,
  allowedHosts: string[],
  timeoutMs = 10_000,
): Promise<SafeFetchResult> {
  const started = Date.now();
  const clampedTimeout = Math.max(2000, Math.min(timeoutMs, 20_000));
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const validation = validateExternalUrl(currentUrl, allowedHosts);
    if (!validation.valid || !validation.url) {
      return {
        ok: false,
        finalUrl: currentUrl,
        errorCode: 'INVALID_URL',
        errorMessage: validation.reason || 'URL failed security validation.',
        durationMs: Date.now() - started,
      };
    }

    const dnsCheck = await assertPublicDns(validation.url.hostname);
    if (!dnsCheck.ok) {
      return {
        ok: false,
        finalUrl: validation.url.toString(),
        errorCode: 'ACCESS_DENIED',
        errorMessage: dnsCheck.reason || 'Blocked target network address.',
        durationMs: Date.now() - started,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), clampedTimeout);

    let response: Response;
    try {
      response = await fetch(validation.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'FrameVault-ContentBrowser/1.0 (+https://localhost; read-only metadata client)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        finalUrl: validation.url.toString(),
        errorCode: isAbort ? 'CONNECTION_TIMEOUT' : 'NETWORK_ERROR',
        errorMessage: isAbort
          ? `Request timed out after ${Math.round(clampedTimeout / 1000)} seconds.`
          : 'Could not reach the source website from this server network.',
        durationMs: Date.now() - started,
      };
    } finally {
      clearTimeout(timer);
    }

    // Handle redirects safely
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return {
          ok: false,
          status: response.status,
          finalUrl: validation.url.toString(),
          errorCode: 'UNSUPPORTED_PAGE',
          errorMessage: 'Website returned an empty redirect.',
          durationMs: Date.now() - started,
        };
      }
      if (hop === MAX_REDIRECTS) {
        return {
          ok: false,
          status: response.status,
          finalUrl: validation.url.toString(),
          errorCode: 'UNSUPPORTED_PAGE',
          errorMessage: 'Website redirected too many times.',
          durationMs: Date.now() - started,
        };
      }
      try {
        currentUrl = new URL(location, validation.url).toString();
      } catch {
        return {
          ok: false,
          status: response.status,
          finalUrl: validation.url.toString(),
          errorCode: 'INVALID_URL',
          errorMessage: 'Website redirected to a malformed URL.',
          durationMs: Date.now() - started,
        };
      }
      continue;
    }

    const contentType = response.headers.get('content-type') || '';

    if (response.status === 404 || response.status === 410) {
      return {
        ok: false,
        status: response.status,
        finalUrl: validation.url.toString(),
        contentType,
        errorCode: 'UNSUPPORTED_PAGE',
        errorMessage: 'The requested page could not be found on the source website.',
        durationMs: Date.now() - started,
      };
    }

    if (response.status >= 500) {
      return {
        ok: false,
        status: response.status,
        finalUrl: validation.url.toString(),
        contentType,
        errorCode: 'WEBSITE_UNAVAILABLE',
        errorMessage: `The source website returned a server error (HTTP ${response.status}).`,
        durationMs: Date.now() - started,
      };
    }

    // Stream response safely with byte cap
    const reader = response.body?.getReader();
    let totalBytes = 0;
    const chunks: Uint8Array[] = [];
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            await reader.cancel();
            break;
          }
          chunks.push(value);
        }
      }
    }

    const body = Buffer.concat(chunks).toString('utf8');

    const gate = detectAccessGate(body, response.status);
    if (gate) {
      return {
        ok: false,
        status: response.status,
        finalUrl: validation.url.toString(),
        contentType,
        body,
        errorCode: gate.code,
        errorMessage: gate.message,
        durationMs: Date.now() - started,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        finalUrl: validation.url.toString(),
        contentType,
        body,
        errorCode: 'ACCESS_DENIED',
        errorMessage: `Website returned HTTP ${response.status}.`,
        durationMs: Date.now() - started,
      };
    }

    return {
      ok: true,
      status: response.status,
      finalUrl: validation.url.toString(),
      contentType,
      body,
      durationMs: Date.now() - started,
    };
  }

  return {
    ok: false,
    finalUrl: initialUrl,
    errorCode: 'UNSUPPORTED_PAGE',
    errorMessage: 'Exceeded safe redirect limit.',
    durationMs: Date.now() - started,
  };
}
