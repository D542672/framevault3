import { Router } from 'express';
import { adapterRegistry } from '../extraction/registry';
import { assertPublicDns, validateExternalUrl } from '../extraction/urlGuard';

export const apiRouter = Router();

function parseTimeout(raw: unknown, fallback = 10_000): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(3000, Math.min(Math.round(num), 20_000));
}

function parsePage(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(Math.floor(num), 100);
}

apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    sourcesCount: adapterRegistry.listDefinitions().length,
    database: 'none',
  });
});

apiRouter.get('/sources', (_req, res) => {
  res.json({
    sources: adapterRegistry.listDefinitions(),
  });
});

apiRouter.get('/sources/:sourceId/status', async (req, res) => {
  const adapter = adapterRegistry.get(req.params.sourceId);
  if (!adapter) {
    res.status(404).json({ ok: false, error: 'Unsupported website source.' });
    return;
  }
  const timeoutMs = parseTimeout(req.query.timeoutMs, 8000);
  const status = await adapter.checkStatus(timeoutMs);
  res.json(status);
});

apiRouter.get('/sources/:sourceId/feed', async (req, res) => {
  const adapter = adapterRegistry.get(req.params.sourceId);
  if (!adapter) {
    res.status(404).json({ ok: false, error: 'Unsupported website source.' });
    return;
  }
  const page = parsePage(req.query.page);
  const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 60) : undefined;
  const sort = typeof req.query.sort === 'string' ? req.query.sort.slice(0, 30) : undefined;
  const timeoutMs = parseTimeout(req.query.timeoutMs);

  const result = await adapter.getFeed({ page, category, sort, timeoutMs });
  res.json(result);
});

apiRouter.get('/sources/:sourceId/search', async (req, res) => {
  const adapter = adapterRegistry.get(req.params.sourceId);
  if (!adapter) {
    res.status(404).json({ ok: false, error: 'Unsupported website source.' });
    return;
  }
  const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 140) : '';
  if (!query) {
    res.status(400).json({ ok: false, error: 'Search query "q" is required.' });
    return;
  }
  const page = parsePage(req.query.page);
  const sort = typeof req.query.sort === 'string' ? req.query.sort.slice(0, 30) : undefined;
  const timeoutMs = parseTimeout(req.query.timeoutMs);

  const result = await adapter.search({ query, page, sort, timeoutMs });
  res.json(result);
});

apiRouter.get('/sources/:sourceId/item', async (req, res) => {
  const adapter = adapterRegistry.get(req.params.sourceId);
  if (!adapter) {
    res.status(404).json({ ok: false, error: 'Unsupported website source.' });
    return;
  }
  const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!targetUrl) {
    res.status(400).json({ ok: false, error: 'Item URL is required.' });
    return;
  }
  const timeoutMs = parseTimeout(req.query.timeoutMs);
  const result = await adapter.getItemDetails(targetUrl, timeoutMs);
  res.json(result);
});

/**
 * Strict HTTPS allowlisted media/thumbnail inspection proxy for authorized
 * assets only. Blocks private IPs, redirects outside allowlist, non-media
 * content types, and excessive sizes.
 */
apiRouter.get('/media/check', async (req, res) => {
  const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const allowedHosts = adapterRegistry.getAllAllowedHosts();
  const validation = validateExternalUrl(targetUrl, allowedHosts);

  if (!validation.valid || !validation.url) {
    res.status(400).json({
      ok: false,
      error: validation.reason || 'Only allowlisted HTTPS URLs can be checked.',
    });
    return;
  }

  const dnsCheck = await assertPublicDns(validation.url.hostname);
  if (!dnsCheck.ok) {
    res.status(403).json({ ok: false, error: dnsCheck.reason || 'Restricted host.' });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const upstream = await fetch(validation.url.toString(), {
      method: 'HEAD',
      redirect: 'manual',
      signal: controller.signal,
    });
    res.json({
      ok: upstream.ok,
      status: upstream.status,
      contentType: upstream.headers.get('content-type') || '',
      contentLength: Number(upstream.headers.get('content-length') || 0) || null,
      acceptRanges: upstream.headers.get('accept-ranges') || '',
    });
  } catch {
    res.status(502).json({ ok: false, error: 'Could not reach media endpoint.' });
  } finally {
    clearTimeout(timer);
  }
});
