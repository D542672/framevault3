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

const XVIDEOS_DEFINITION: SourceDefinition = {
  id: 'xvideos',
  name: 'XVideos',
  tagline: 'Independent video catalog adapter with dedicated XVideos HTML card and metadata parsing.',
  baseUrl: 'https://www.xvideos.com',
  loginUrl: 'https://www.xvideos.com/account',
  allowedHosts: ['www.xvideos.com', 'xvideos.com'],
  accentColor: '#DC2626',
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
    { id: 'best', label: 'Best', path: '/best' },
    { id: 'home', label: 'New Releases', path: '/' },
    { id: 'verified', label: 'Verified', path: '/verified/videos' },
    { id: 'lang-en', label: 'English', path: '/lang/english' },
    { id: 'tags', label: 'Popular Tags', path: '/tags' },
  ],
  sortOptions: [
    { id: 'relevance', label: 'Relevance' },
    { id: 'uploaddate', label: 'Upload Date' },
    { id: 'rating', label: 'Rating' },
    { id: 'length', label: 'Duration' },
  ],
};

function mapSortToQueryParam(sort?: string): string {
  switch (sort) {
    case 'relevance':
    case 'uploaddate':
    case 'rating':
    case 'length':
    case 'views':
      return sort;
    default:
      return 'relevance';
  }
}

/**
 * Pure parser exposed for unit testing with static XVideos HTML fixtures.
 */
export function parseXVideosListingHtml(html: string, baseUrl = XVIDEOS_DEFINITION.baseUrl): {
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

  let foundHtml = false;
  $('div.thumb-block, div[id^="video_"]').each((_, el) => {
    const card = $(el);
    const titleAnchor = card.find('p.title a, .thumb-under a').first();
    const thumbAnchor = card.find('.thumb a').first();
    const rawHref = titleAnchor.attr('href') || thumbAnchor.attr('href');
    const originalPageUrl = resolveSafeHttpsUrl(rawHref, baseUrl, XVIDEOS_DEFINITION.allowedHosts);
    if (!originalPageUrl) return;

    const title = cleanText(
      titleAnchor.attr('title') ||
        titleAnchor.text() ||
        card.find('img').first().attr('alt') ||
        '',
      140,
    );
    if (!title) return;

    const img = card.find('img').first();
    const rawThumb =
      img.attr('data-src') ||
      img.attr('data-thumb') ||
      img.attr('src') ||
      '';
    const thumbnailUrl = resolveSafeHttpsUrl(rawThumb, baseUrl) || '';

    const rawDuration = cleanText(
      card.find('span.duration, .duration').first().text(),
      20,
    );
    const duration = parseDurationToSeconds(rawDuration);

    const author = cleanText(card.find('span.name, .metadata a').first().text(), 60) || undefined;
    const viewsLabel = cleanText(card.find('span.sprfluous, .metadata').first().text(), 40) || undefined;
    const dataId = card.attr('data-id') || card.attr('id')?.replace(/^video_/, '') || '';
    const safeNumericId = dataId.replace(/[^0-9]/g, '');
    const id = dataId
      ? `xvideos-${dataId.replace(/[^a-zA-Z0-9_-]/g, '')}`
      : `xvideos-${Buffer.from(originalPageUrl).toString('base64url').slice(0, 18)}`;
    const embedUrl = safeNumericId ? `https://www.xvideos.com/embedframe/${safeNumericId}` : null;

    foundHtml = true;
    pushItem({
      id,
      sourceWebsite: 'xvideos',
      sourceName: 'XVideos',
      contentType: duration && duration <= 60 ? 'short' : 'video',
      title,
      description: author ? `Published by ${author} on XVideos.` : 'Public listing extracted from XVideos.',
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

  let foundJsonLd = false;
  const jsonLdVideos = extractJsonLdVideos(html);
  for (const v of jsonLdVideos) {
    const pageUrl = resolveSafeHttpsUrl(v.url, baseUrl, XVIDEOS_DEFINITION.allowedHosts);
    if (!pageUrl || !v.title) continue;
    const embedUrl = resolveSafeHttpsUrl(v.embedUrl, baseUrl, XVIDEOS_DEFINITION.allowedHosts);
    foundJsonLd = true;
    pushItem({
      id: `xvideos-${Buffer.from(pageUrl).toString('base64url').slice(0, 18)}`,
      sourceWebsite: 'xvideos',
      sourceName: 'XVideos',
      contentType: v.duration && v.duration <= 60 ? 'short' : 'video',
      title: v.title,
      description: v.description || 'Structured metadata extracted from XVideos.',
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
    $('a.next-page, link[rel="next"], li.next a').length > 0 || items.length >= 20;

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
    WEBSITE_UNAVAILABLE: 'XVideos is temporarily unavailable',
    CONNECTION_TIMEOUT: 'Connection to XVideos timed out',
    UNSUPPORTED_PAGE: 'Page unavailable or unsupported',
    STRUCTURE_CHANGED: 'No compatible video cards detected',
    LOGIN_REQUIRED: 'XVideos sign-in required',
    SESSION_EXPIRED: 'Session expired',
    AGE_GATE_REQUIRED: 'XVideos age verification required',
    CAPTCHA_REQUIRED: 'XVideos verification challenge detected',
    GEO_RESTRICTED: 'Content restricted in this region',
    EMPTY_RESULTS: 'No matching results found',
    RATE_LIMITED: 'XVideos rate limit reached',
    ACCESS_DENIED: 'XVideos blocked direct extraction',
    INVALID_URL: 'Invalid XVideos URL',
    NETWORK_ERROR: 'Could not reach XVideos',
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

export class XVideosAdapter implements WebsiteAdapter {
  readonly definition = XVIDEOS_DEFINITION;
  private readonly cache = new MemoryCache<ExtractionResult>(40, 180_000);

  private buildFeedUrl(options: FeedOptions): string {
    const page = Math.max(1, Math.min(options.page || 1, 100));
    const category = this.definition.categories.find((c) => c.id === options.category);
    const path = category ? category.path : '/';
    const url = new URL(path, this.definition.baseUrl);
    if (page > 1) {
      if (path === '/') {
        url.pathname = `/new/${page}`;
      } else {
        url.searchParams.set('p', String(page - 1));
      }
    }
    if (options.sort && options.sort !== 'relevance') {
      url.searchParams.set('sort', mapSortToQueryParam(options.sort));
    }
    return url.toString();
  }

  private buildSearchUrl(options: SearchOptions): string {
    const page = Math.max(1, Math.min(options.page || 1, 100));
    const url = new URL('/', this.definition.baseUrl);
    url.searchParams.set('k', options.query.trim());
    if (options.sort) {
      url.searchParams.set('sort', mapSortToQueryParam(options.sort));
    }
    if (page > 1) {
      url.searchParams.set('p', String(page - 1));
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
          res.errorMessage || 'Could not retrieve content from XVideos.',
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

    const parsed = parseXVideosListingHtml(res.body, this.definition.baseUrl);
    if (parsed.items.length === 0) {
      const code = isSearch ? 'EMPTY_RESULTS' : 'STRUCTURE_CHANGED';
      const message = isSearch
        ? 'No publicly accessible video listings matched this query, or the page structure requires direct browser viewing.'
        : 'The fetched page did not expose recognizable public video listings. XVideos may require browser rendering, age confirmation, or have updated its markup.';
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
        error: buildError('EMPTY_RESULTS', this.definition.baseUrl, 'Enter a search term to query XVideos.'),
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
        error: buildError('INVALID_URL', targetUrl, validation.reason || 'URL must belong to www.xvideos.com.'),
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
        error: buildError('STRUCTURE_CHANGED', res.finalUrl, 'Could not extract structured metadata from this XVideos page.', res.status),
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
    const res = await safeFetchHtml(`${this.definition.baseUrl}/`, this.definition.allowedHosts, timeoutMs);
    const checkedAt = new Date().toISOString();

    if (res.ok) {
      const parsed = parseXVideosListingHtml(res.body || '', this.definition.baseUrl);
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
