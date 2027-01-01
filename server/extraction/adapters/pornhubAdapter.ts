import * as cheerio from 'cheerio';
import { MemoryCache } from '../cache';
import {
  buildDetailContentItem,
  cleanText,
  extractJsonLdVideos,
  formatDuration,
  parseDurationToSeconds,
} from '../htmlParser';
import { safeFetchHtml } from '../httpClient';
import type {
  ContentItem,
  DetailExtractionResult,
  ExtractionError,
  ExtractionResult,
  FeedOptions,
  SearchOptions,
  SourceDefinition,
  SourceStatusResult,
  WebsiteAdapter,
} from '../types';
import { resolveSafeHttpsUrl, validateExternalUrl } from '../urlGuard';

const PORNHUB_DEFINITION: SourceDefinition = {
  id: 'pornhub',
  name: 'Pornhub',
  tagline: 'Independent video catalog adapter with HTML, JSON-LD, and Open Graph metadata extraction.',
  baseUrl: 'https://www.pornhub.com',
  loginUrl: 'https://www.pornhub.com/login',
  allowedHosts: ['www.pornhub.com', 'pornhub.com'],
  accentColor: '#F59E0B',
  supportedMethods: ['http-html', 'json-ld', 'open-graph', 'browser-fallback'],
  capabilities: {
    search: true,
    categories: true,
    pagination: true,
    sorting: true,
    directPlayback: 'external-only',
    downloads: 'authorized-only',
    loginFallback: true,
  },
  categories: [
    { id: 'featured', label: 'Featured', path: '/video' },
    { id: 'most-viewed', label: 'Most Viewed', path: '/video?o=mv' },
    { id: 'top-rated', label: 'Top Rated', path: '/video?o=tr' },
    { id: 'newest', label: 'Newest', path: '/video?o=cm' },
    { id: 'longest', label: 'Longest', path: '/video?o=lg' },
  ],
  sortOptions: [
    { id: 'mr', label: 'Most Recent' },
    { id: 'mv', label: 'Most Viewed' },
    { id: 'tr', label: 'Top Rated' },
    { id: 'lg', label: 'Longest' },
  ],
};

function mapSortToQueryParam(sort?: string): string {
  switch (sort) {
    case 'mv':
    case 'tr':
    case 'lg':
    case 'mr':
    case 'cm':
      return sort;
    default:
      return 'mr';
  }
}

/**
 * Pure parser exposed for unit testing with static HTML fixtures.
 */
export function parsePornhubListingHtml(html: string, baseUrl = PORNHUB_DEFINITION.baseUrl): {
  items: ContentItem[];
  hasNextPage: boolean;
  method: 'html' | 'json-ld' | 'combined' | 'none';
} {
  const $ = cheerio.load(html);
  const items: ContentItem[] = [];
  const seenUrls = new Set<string>();

  const pushItem = (item: ContentItem) => {
    if (!item.originalPageUrl || seenUrls.has(item.originalPageUrl)) return;
    seenUrls.add(item.originalPageUrl);
    items.push(item);
  };

  // Pornhub card structure parser (never executes embedded scripts)
  const selectors = [
    'li.pcVideoListItem',
    'li[data-video-id]',
    'div.videoblock',
    'div.phimage',
  ];

  let foundHtml = false;
  for (const sel of selectors) {
    $(sel).each((_, el) => {
      const card = $(el);
      const anchor = card.find('a[href*="view_video.php"], a[href*="/view_video"]').first();
      const rawHref = anchor.attr('href');
      const originalPageUrl = resolveSafeHttpsUrl(
        rawHref,
        baseUrl,
        PORNHUB_DEFINITION.allowedHosts,
      );
      if (!originalPageUrl) return;

      const title = cleanText(
        card.find('span.title a').first().text() ||
          anchor.attr('title') ||
          card.find('img').first().attr('alt') ||
          anchor.text(),
        140,
      );
      if (!title) return;

      const img = card.find('img').first();
      const rawThumb =
        img.attr('data-src') ||
        img.attr('data-thumb_url') ||
        img.attr('data-mediumthumb') ||
        img.attr('src') ||
        '';
      const thumbnailUrl = resolveSafeHttpsUrl(rawThumb, baseUrl) || '';

      const rawDuration = cleanText(
        card.find('var.duration, .duration, span.duration').first().text(),
        20,
      );
      const duration = parseDurationToSeconds(rawDuration);

      const author = cleanText(card.find('.usernameWrap a, .videoUploaderBlock a').first().text(), 60) || undefined;
      const viewsLabel = cleanText(card.find('.views var, span.views').first().text(), 30) || undefined;

      const parsedPageUrl = new URL(originalPageUrl);
      const rawVkey =
        card.attr('data-video-vkey') ||
        parsedPageUrl.searchParams.get('viewkey') ||
        '';
      const safeVkey = rawVkey.replace(/[^a-zA-Z0-9_-]/g, '');
      const vkey = safeVkey || (card.attr('data-video-id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const id = vkey
        ? `pornhub-${vkey}`
        : `pornhub-${Buffer.from(originalPageUrl).toString('base64url').slice(0, 18)}`;
      const embedUrl = safeVkey ? `https://www.pornhub.com/embed/${safeVkey}` : null;

      foundHtml = true;
      pushItem({
        id,
        sourceWebsite: 'pornhub',
        sourceName: 'Pornhub',
        contentType: duration && duration <= 60 ? 'short' : 'video',
        title,
        description: author ? `Published by ${author} on Pornhub.` : 'Public listing extracted from Pornhub.',
        thumbnailUrl,
        duration,
        durationLabel: formatDuration(duration),
        originalPageUrl,
        authorizedPlaybackUrl: null,
        embedUrl,
        playbackKind: embedUrl ? 'embed' : 'external',
        tags: [],
        category: 'Video',
        publishedDate: null,
        author,
        viewsLabel,
      });
    });

    if (items.length > 0) break;
  }

  // Fallback / enrichment from JSON-LD VideoObject / ItemList
  let foundJsonLd = false;
  const jsonLdVideos = extractJsonLdVideos(html);
  for (const v of jsonLdVideos) {
    const pageUrl = resolveSafeHttpsUrl(v.url, baseUrl, PORNHUB_DEFINITION.allowedHosts);
    if (!pageUrl || !v.title) continue;
    const embedUrl = resolveSafeHttpsUrl(v.embedUrl, baseUrl, PORNHUB_DEFINITION.allowedHosts);
    foundJsonLd = true;
    pushItem({
      id: `pornhub-${Buffer.from(pageUrl).toString('base64url').slice(0, 18)}`,
      sourceWebsite: 'pornhub',
      sourceName: 'Pornhub',
      contentType: v.duration && v.duration <= 60 ? 'short' : 'video',
      title: v.title,
      description: v.description || 'Structured metadata extracted from Pornhub.',
      thumbnailUrl: resolveSafeHttpsUrl(v.thumbnailUrl, baseUrl) || '',
      duration: v.duration ?? null,
      durationLabel: formatDuration(v.duration),
      originalPageUrl: pageUrl,
      authorizedPlaybackUrl: null,
      embedUrl: embedUrl || null,
      playbackKind: embedUrl ? 'embed' : 'external',
      tags: v.keywords || [],
      category: v.keywords?.[0] || 'Video',
      publishedDate: v.uploadDate || null,
      author: v.author,
    });
  }

  const hasNextPage =
    $('li.page_next a, a.orangeButton[rel="next"], link[rel="next"]').length > 0 ||
    items.length >= 20;

  const method =
    foundHtml && foundJsonLd ? 'combined' : foundHtml ? 'html' : foundJsonLd ? 'json-ld' : 'none';

  return { items, hasNextPage, method };
}

function buildError(
  code: ExtractionError['code'],
  targetUrl: string,
  message: string,
  httpStatus?: number,
): ExtractionError {
  const titles: Record<ExtractionError['code'], string> = {
    WEBSITE_UNAVAILABLE: 'Pornhub is temporarily unavailable',
    CONNECTION_TIMEOUT: 'Connection to Pornhub timed out',
    UNSUPPORTED_PAGE: 'Page unavailable or unsupported',
    STRUCTURE_CHANGED: 'No compatible video cards detected',
    LOGIN_REQUIRED: 'Pornhub sign-in required',
    SESSION_EXPIRED: 'Session expired',
    AGE_GATE_REQUIRED: 'Pornhub age verification required',
    CAPTCHA_REQUIRED: 'Pornhub verification challenge detected',
    GEO_RESTRICTED: 'Content restricted in this region',
    EMPTY_RESULTS: 'No matching results found',
    RATE_LIMITED: 'Pornhub rate limit reached',
    ACCESS_DENIED: 'Pornhub blocked direct extraction',
    INVALID_URL: 'Invalid Pornhub URL',
    NETWORK_ERROR: 'Could not reach Pornhub',
  };

  return {
    code,
    title: titles[code],
    message,
    httpStatus,
    targetUrl,
    methodAttempted: 'combined',
    retryable: ['WEBSITE_UNAVAILABLE', 'CONNECTION_TIMEOUT', 'NETWORK_ERROR', 'RATE_LIMITED'].includes(code),
    requiresBrowserFallback: ['AGE_GATE_REQUIRED', 'CAPTCHA_REQUIRED', 'LOGIN_REQUIRED', 'ACCESS_DENIED', 'GEO_RESTRICTED', 'STRUCTURE_CHANGED'].includes(code),
  };
}

export class PornhubAdapter implements WebsiteAdapter {
  readonly definition = PORNHUB_DEFINITION;
  private readonly cache = new MemoryCache<ExtractionResult>(40, 180_000);

  private buildFeedUrl(options: FeedOptions): string {
    const page = Math.max(1, Math.min(options.page || 1, 100));
    const category = this.definition.categories.find((c) => c.id === options.category);
    const url = new URL(category ? category.path : '/video', this.definition.baseUrl);
    if (options.sort) {
      url.searchParams.set('o', mapSortToQueryParam(options.sort));
    }
    if (page > 1) {
      url.searchParams.set('page', String(page));
    }
    return url.toString();
  }

  private buildSearchUrl(options: SearchOptions): string {
    const page = Math.max(1, Math.min(options.page || 1, 100));
    const url = new URL('/video/search', this.definition.baseUrl);
    url.searchParams.set('search', options.query.trim());
    if (options.sort) {
      url.searchParams.set('o', mapSortToQueryParam(options.sort));
    }
    if (page > 1) {
      url.searchParams.set('page', String(page));
    }
    return url.toString();
  }

  private async runListingExtraction(targetUrl: string, page: number, timeoutMs?: number, isSearch = false): Promise<ExtractionResult> {
    const cacheKey = `${targetUrl}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return {
        ...cached,
        diagnostics: { ...cached.diagnostics, cached: true },
      };
    }

    const res = await safeFetchHtml(targetUrl, this.definition.allowedHosts, timeoutMs);
    if (!res.ok || !res.body) {
      return {
        ok: false,
        sourceId: this.definition.id,
        sourceName: this.definition.name,
        items: [],
        page,
        hasNextPage: false,
        error: buildError(
          res.errorCode || 'NETWORK_ERROR',
          res.finalUrl,
          res.errorMessage || 'Could not retrieve content from Pornhub.',
          res.status,
        ),
        diagnostics: {
          method: 'combined',
          durationMs: res.durationMs,
          httpStatus: res.status,
          targetUrl: res.finalUrl,
          cached: false,
        },
      };
    }

    const parsed = parsePornhubListingHtml(res.body, this.definition.baseUrl);
    if (parsed.items.length === 0) {
      const code = isSearch ? 'EMPTY_RESULTS' : 'STRUCTURE_CHANGED';
      const message = isSearch
        ? 'No publicly accessible video listings matched this query, or the page structure requires direct browser viewing.'
        : 'The fetched page did not expose recognizable public video listings. Pornhub may require browser rendering, age confirmation, or have updated its markup.';
      return {
        ok: false,
        sourceId: this.definition.id,
        sourceName: this.definition.name,
        items: [],
        page,
        hasNextPage: false,
        error: buildError(code, res.finalUrl, message, res.status),
        diagnostics: {
          method: parsed.method,
          durationMs: res.durationMs,
          httpStatus: res.status,
          targetUrl: res.finalUrl,
          cached: false,
        },
      };
    }

    const result: ExtractionResult = {
      ok: true,
      sourceId: this.definition.id,
      sourceName: this.definition.name,
      items: parsed.items,
      page,
      hasNextPage: parsed.hasNextPage,
      diagnostics: {
        method: parsed.method,
        durationMs: res.durationMs,
        httpStatus: res.status,
        targetUrl: res.finalUrl,
        cached: false,
      },
    };
    this.cache.set(cacheKey, result);
    return result;
  }

  async getFeed(options: FeedOptions): Promise<ExtractionResult> {
    return this.runListingExtraction(this.buildFeedUrl(options), Math.max(1, options.page || 1), options.timeoutMs, false);
  }

  async search(options: SearchOptions): Promise<ExtractionResult> {
    const query = options.query.trim();
    if (!query) {
      return {
        ok: false,
        sourceId: this.definition.id,
        sourceName: this.definition.name,
        items: [],
        page: 1,
        hasNextPage: false,
        error: buildError('EMPTY_RESULTS', this.definition.baseUrl, 'Enter a search term to query Pornhub.'),
        diagnostics: {
          method: 'none',
          durationMs: 0,
          targetUrl: this.definition.baseUrl,
          cached: false,
        },
      };
    }
    return this.runListingExtraction(this.buildSearchUrl(options), Math.max(1, options.page || 1), options.timeoutMs, true);
  }

  async getItemDetails(targetUrl: string, timeoutMs?: number): Promise<DetailExtractionResult> {
    const validation = validateExternalUrl(targetUrl, this.definition.allowedHosts);
    if (!validation.valid || !validation.url) {
      return {
        ok: false,
        sourceId: this.definition.id,
        error: buildError('INVALID_URL', targetUrl, validation.reason || 'URL must belong to www.pornhub.com.'),
        diagnostics: { method: 'none', durationMs: 0, targetUrl, cached: false },
      };
    }

    const res = await safeFetchHtml(validation.url.toString(), this.definition.allowedHosts, timeoutMs);
    if (!res.ok || !res.body) {
      return {
        ok: false,
        sourceId: this.definition.id,
        error: buildError(res.errorCode || 'NETWORK_ERROR', res.finalUrl, res.errorMessage || 'Failed to read item metadata.', res.status),
        diagnostics: {
          method: 'combined',
          durationMs: res.durationMs,
          httpStatus: res.status,
          targetUrl: res.finalUrl,
          cached: false,
        },
      };
    }

    const item = buildDetailContentItem({
      sourceId: this.definition.id,
      sourceName: this.definition.name,
      targetUrl: res.finalUrl,
      allowedHosts: this.definition.allowedHosts,
      baseUrl: this.definition.baseUrl,
      html: res.body,
    });

    if (!item) {
      return {
        ok: false,
        sourceId: this.definition.id,
        error: buildError('STRUCTURE_CHANGED', res.finalUrl, 'Could not extract structured metadata from this Pornhub page.', res.status),
        diagnostics: {
          method: 'open-graph',
          durationMs: res.durationMs,
          httpStatus: res.status,
          targetUrl: res.finalUrl,
          cached: false,
        },
      };
    }

    return {
      ok: true,
      sourceId: this.definition.id,
      item,
      diagnostics: {
        method: 'combined',
        durationMs: res.durationMs,
        httpStatus: res.status,
        targetUrl: res.finalUrl,
        cached: false,
      },
    };
  }

  async checkStatus(timeoutMs = 8000): Promise<SourceStatusResult> {
    const res = await safeFetchHtml(`${this.definition.baseUrl}/video`, this.definition.allowedHosts, timeoutMs);
    const checkedAt = new Date().toISOString();

    if (res.ok) {
      const parsed = parsePornhubListingHtml(res.body || '', this.definition.baseUrl);
      return {
        sourceId: this.definition.id,
        sourceName: this.definition.name,
        reachable: true,
        status: 'compatible',
        httpStatus: res.status,
        message:
          parsed.items.length > 0
            ? `Reachable (${parsed.items.length} public cards detected via ${parsed.method}).`
            : 'Reachable, though automated markup extraction returned 0 cards.',
        checkedAt,
        latencyMs: res.durationMs,
        originalUrl: this.definition.baseUrl,
      };
    }

    const mapStatus = (code?: string): SourceStatusResult['status'] => {
      if (code === 'AGE_GATE_REQUIRED') return 'age_gate';
      if (code === 'CAPTCHA_REQUIRED') return 'captcha';
      if (code === 'RATE_LIMITED') return 'rate_limited';
      if (code === 'CONNECTION_TIMEOUT') return 'timeout';
      if (code === 'ACCESS_DENIED' || code === 'GEO_RESTRICTED') return 'access_denied';
      return 'unavailable';
    };

    return {
      sourceId: this.definition.id,
      sourceName: this.definition.name,
      reachable: res.status !== undefined,
      status: mapStatus(res.errorCode),
      httpStatus: res.status,
      message: res.errorMessage || 'Unable to verify direct extraction compatibility.',
      checkedAt,
      latencyMs: res.durationMs,
      originalUrl: this.definition.baseUrl,
    };
  }
}
