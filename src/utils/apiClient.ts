import type {
  DetailExtractionResult,
  ExtractionResult,
  SourceDefinition,
  SourceStatusResult,
} from '../types/content';

export async function fetchSources(): Promise<SourceDefinition[]> {
  const res = await fetch('/api/sources');
  if (!res.ok) {
    throw new Error('Failed to load supported sources.');
  }
  const data = (await res.json()) as { sources: SourceDefinition[] };
  return data.sources;
}

export async function fetchSourceStatus(
  sourceId: string,
  timeoutMs = 8000,
): Promise<SourceStatusResult> {
  const params = new URLSearchParams({ timeoutMs: String(timeoutMs) });
  const res = await fetch(`/api/sources/${encodeURIComponent(sourceId)}/status?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Could not check status for ${sourceId}.`);
  }
  return (await res.json()) as SourceStatusResult;
}

export async function fetchSourceFeed(params: {
  sourceId: string;
  page: number;
  category?: string;
  sort?: string;
  timeoutMs?: number;
}): Promise<ExtractionResult> {
  const qs = new URLSearchParams({ page: String(params.page) });
  if (params.category) qs.set('category', params.category);
  if (params.sort) qs.set('sort', params.sort);
  if (params.timeoutMs) qs.set('timeoutMs', String(params.timeoutMs));

  const res = await fetch(`/api/sources/${encodeURIComponent(params.sourceId)}/feed?${qs.toString()}`);
  return (await res.json()) as ExtractionResult;
}

export async function searchSource(params: {
  sourceId: string;
  query: string;
  page: number;
  sort?: string;
  timeoutMs?: number;
}): Promise<ExtractionResult> {
  const qs = new URLSearchParams({
    q: params.query,
    page: String(params.page),
  });
  if (params.sort) qs.set('sort', params.sort);
  if (params.timeoutMs) qs.set('timeoutMs', String(params.timeoutMs));

  const res = await fetch(`/api/sources/${encodeURIComponent(params.sourceId)}/search?${qs.toString()}`);
  return (await res.json()) as ExtractionResult;
}

export async function inspectSourceItemUrl(params: {
  sourceId: string;
  url: string;
  timeoutMs?: number;
}): Promise<DetailExtractionResult> {
  const qs = new URLSearchParams({ url: params.url });
  if (params.timeoutMs) qs.set('timeoutMs', String(params.timeoutMs));

  const res = await fetch(`/api/sources/${encodeURIComponent(params.sourceId)}/item?${qs.toString()}`);
  return (await res.json()) as DetailExtractionResult;
}
