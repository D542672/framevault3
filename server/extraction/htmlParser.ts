import * as cheerio from 'cheerio';
import type { ContentItem, ContentType, SourceId } from './types';
import { resolveSafeHttpsUrl } from './urlGuard';

/**
 * Strips HTML tags and normalizes whitespace safely without executing scripts.
 */
export function cleanText(input: string | undefined | null, maxLength = 400): string {
  if (!input) return '';
  const withoutTags = input.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (withoutTags.length <= maxLength) return withoutTags;
  return `${withoutTags.slice(0, maxLength - 1).trimEnd()}…`;
}

/**
 * Parses ISO 8601 duration strings (e.g. "PT1H02M34S") or clock strings
 * (e.g. "12:34", "1:04:12") into seconds.
 */
export function parseDurationToSeconds(raw: string | number | undefined | null): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw);
  }
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO 8601 format PT#H#M#S
  const isoMatch = trimmed.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
  if (isoMatch) {
    const days = Number(isoMatch[1] || 0);
    const hours = Number(isoMatch[2] || 0);
    const minutes = Number(isoMatch[3] || 0);
    const seconds = Number(isoMatch[4] || 0);
    const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
    return total > 0 ? Math.round(total) : null;
  }

  // Clock format HH:MM:SS or MM:SS
  if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(trimmed)) {
    const parts = trimmed.split(':').map(Number);
    if (parts.length === 2) {
      return parts[0] * 60 + parts[1];
    }
    if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
  }

  // Compact text like "12 min", "1h 5m"
  let total = 0;
  let matched = false;
  const hMatch = trimmed.match(/(\d+)\s*h/i);
  const mMatch = trimmed.match(/(\d+)\s*m(?:in)?/i);
  const sMatch = trimmed.match(/(\d+)\s*s(?:ec)?/i);
  if (hMatch) {
    total += Number(hMatch[1]) * 3600;
    matched = true;
  }
  if (mMatch) {
    total += Number(mMatch[1]) * 60;
    matched = true;
  }
  if (sMatch) {
    total += Number(sMatch[1]);
    matched = true;
  }
  return matched && total > 0 ? total : null;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return '';
  }
  const s = Math.round(seconds);
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export interface JsonLdVideo {
  title?: string;
  description?: string;
  thumbnailUrl?: string;
  duration?: number | null;
  url?: string;
  contentUrl?: string;
  embedUrl?: string;
  uploadDate?: string;
  keywords?: string[];
  author?: string;
}

/**
 * Safely parses JSON-LD scripts embedded in HTML to extract VideoObject entries
 * without executing any script code.
 */
export function extractJsonLdVideos(html: string): JsonLdVideo[] {
  const $ = cheerio.load(html);
  const results: JsonLdVideo[] = [];

  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj['@graph'])) {
      visit(obj['@graph']);
    }
    const typeVal = obj['@type'];
    const types = Array.isArray(typeVal) ? typeVal : [typeVal];
    if (types.some((t) => typeof t === 'string' && t.toLowerCase().includes('videoobject'))) {
      const thumb = obj.thumbnailUrl;
      const thumbnailUrl = Array.isArray(thumb)
        ? String(thumb[0] ?? '')
        : typeof thumb === 'string'
          ? thumb
          : undefined;
      const rawKeywords = obj.keywords;
      const keywords = Array.isArray(rawKeywords)
        ? rawKeywords.map((k) => cleanText(String(k), 40)).filter(Boolean)
        : typeof rawKeywords === 'string'
          ? rawKeywords
              .split(',')
              .map((k) => cleanText(k, 40))
              .filter(Boolean)
          : [];
      const authorObj = obj.author;
      const author =
        typeof authorObj === 'string'
          ? cleanText(authorObj, 80)
          : authorObj && typeof authorObj === 'object' && 'name' in authorObj
            ? cleanText(String((authorObj as { name?: unknown }).name ?? ''), 80)
            : undefined;

      results.push({
        title: typeof obj.name === 'string' ? cleanText(obj.name, 160) : undefined,
        description: typeof obj.description === 'string' ? cleanText(obj.description, 420) : undefined,
        thumbnailUrl,
        duration: parseDurationToSeconds(obj.duration as string | number | undefined),
        url: typeof obj.url === 'string' ? obj.url : undefined,
        contentUrl: typeof obj.contentUrl === 'string' ? obj.contentUrl : undefined,
        embedUrl: typeof obj.embedUrl === 'string' ? obj.embedUrl : undefined,
        uploadDate: typeof obj.uploadDate === 'string' ? obj.uploadDate : undefined,
        keywords: keywords.slice(0, 10),
        author,
      });
    } else if (types.some((t) => typeof t === 'string' && t.toLowerCase() === 'itemlist')) {
      if (Array.isArray(obj.itemListElement)) {
        for (const el of obj.itemListElement) {
          if (el && typeof el === 'object' && 'item' in el) {
            visit((el as { item: unknown }).item);
          } else {
            visit(el);
          }
        }
      }
    }
  };

  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).text().trim();
    if (!raw || raw.length > 500_000) return;
    try {
      const parsed = JSON.parse(raw);
      visit(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  });

  return results;
}

export interface OpenGraphMetadata {
  title?: string;
  description?: string;
  image?: string;
  video?: string;
  url?: string;
  type?: string;
  duration?: number | null;
  tags: string[];
}

export function extractOpenGraph(html: string): OpenGraphMetadata {
  const $ = cheerio.load(html);
  const readMeta = (selector: string): string | undefined => {
    const value = $(selector).first().attr('content');
    return value ? cleanText(value, 500) : undefined;
  };

  const tags: string[] = [];
  $('meta[property="video:tag"], meta[name="keywords"]').each((_, el) => {
    const content = $(el).attr('content');
    if (!content) return;
    for (const part of content.split(',')) {
      const cleaned = cleanText(part, 40);
      if (cleaned && !tags.includes(cleaned) && tags.length < 12) {
        tags.push(cleaned);
      }
    }
  });

  return {
    title:
      readMeta('meta[property="og:title"]') ||
      readMeta('meta[name="twitter:title"]') ||
      cleanText($('title').first().text(), 160) ||
      undefined,
    description:
      readMeta('meta[property="og:description"]') ||
      readMeta('meta[name="description"]') ||
      undefined,
    image:
      readMeta('meta[property="og:image"]') ||
      readMeta('meta[name="twitter:image"]') ||
      undefined,
    video:
      readMeta('meta[property="og:video:secure_url"]') ||
      readMeta('meta[property="og:video:url"]') ||
      readMeta('meta[property="og:video"]') ||
      undefined,
    url: readMeta('meta[property="og:url"]') || $('link[rel="canonical"]').first().attr('href') || undefined,
    type: readMeta('meta[property="og:type"]'),
    duration: parseDurationToSeconds(readMeta('meta[property="video:duration"]')),
    tags,
  };
}

/**
 * Checks whether a candidate media URL looks like a directly playable standard
 * video file (mp4/webm/m3u8) without DRM markers.
 */
export function isPlayableDirectMediaUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return /\.(mp4|webm|m4v|ogg|m3u8)(\?|#|$)/i.test(parsed.pathname + parsed.search);
  } catch {
    return false;
  }
}

export function buildDetailContentItem(params: {
  sourceId: SourceId;
  sourceName: string;
  targetUrl: string;
  allowedHosts: string[];
  baseUrl: string;
  html: string;
}): ContentItem | null {
  const { sourceId, sourceName, targetUrl, allowedHosts, baseUrl, html } = params;
  const jsonLd = extractJsonLdVideos(html)[0];
  const og = extractOpenGraph(html);

  const title = jsonLd?.title || og.title;
  if (!title) return null;

  const originalPageUrl =
    resolveSafeHttpsUrl(jsonLd?.url || og.url || targetUrl, baseUrl, allowedHosts) || targetUrl;

  const thumbnailUrl = resolveSafeHttpsUrl(jsonLd?.thumbnailUrl || og.image, baseUrl) || '';

  const candidateMedia = resolveSafeHttpsUrl(jsonLd?.contentUrl || og.video, baseUrl);
  const authorizedPlaybackUrl = isPlayableDirectMediaUrl(candidateMedia) ? candidateMedia : null;

  const embedUrl = resolveSafeHttpsUrl(jsonLd?.embedUrl, baseUrl, allowedHosts);

  const duration = jsonLd?.duration ?? og.duration ?? null;
  const tags = Array.from(new Set([...(jsonLd?.keywords || []), ...og.tags])).slice(0, 10);

  let contentType: ContentType = 'video';
  if (duration && duration <= 60) {
    contentType = 'short';
  } else if (!authorizedPlaybackUrl && og.type?.toLowerCase().includes('article')) {
    contentType = 'text';
  }

  return {
    id: `${sourceId}-${Buffer.from(originalPageUrl).toString('base64url').slice(0, 20)}`,
    sourceWebsite: sourceId,
    sourceName,
    contentType,
    title,
    description: jsonLd?.description || og.description || 'Metadata extracted from the authorized public page.',
    thumbnailUrl,
    duration,
    durationLabel: formatDuration(duration),
    originalPageUrl,
    authorizedPlaybackUrl,
    embedUrl: embedUrl || null,
    playbackKind: authorizedPlaybackUrl ? 'native' : embedUrl ? 'embed' : 'external',
    tags,
    category: tags[0] || 'General',
    publishedDate: jsonLd?.uploadDate || null,
    author: jsonLd?.author,
  };
}
