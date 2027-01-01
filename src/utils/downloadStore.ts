import type { DownloadItem, SourceId } from '../types/content';

export interface EnqueueDownloadInput {
  id?: string;
  title: string;
  sourceWebsite: SourceId;
  sourceName: string;
  mediaUrl: string;
  originalPageUrl: string;
  totalBytes?: number | null;
}

export function enqueueDownload(queue: DownloadItem[], input: EnqueueDownloadInput): DownloadItem[] {
  const now = new Date().toISOString();
  const id = input.id || `dl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const existing = queue.find((item) => item.mediaUrl === input.mediaUrl && item.status !== 'cancelled');
  if (existing) {
    return queue;
  }

  const next: DownloadItem = {
    id,
    title: input.title.trim() || 'Authorized media download',
    sourceWebsite: input.sourceWebsite,
    sourceName: input.sourceName,
    mediaUrl: input.mediaUrl.trim(),
    originalPageUrl: input.originalPageUrl.trim(),
    status: 'queued',
    progress: 0,
    downloadedBytes: 0,
    totalBytes: input.totalBytes ?? null,
    storageLocation: 'Browser Downloads folder',
    createdAt: now,
    updatedAt: now,
  };
  return [next, ...queue];
}

export function pauseDownload(queue: DownloadItem[], id: string): DownloadItem[] {
  const now = new Date().toISOString();
  return queue.map((item) => {
    if (item.id !== id) return item;
    if (item.status !== 'downloading' && item.status !== 'queued') return item;
    return { ...item, status: 'paused', updatedAt: now };
  });
}

export function resumeDownload(queue: DownloadItem[], id: string): DownloadItem[] {
  const now = new Date().toISOString();
  return queue.map((item) => {
    if (item.id !== id) return item;
    if (item.status !== 'paused' && item.status !== 'failed') return item;
    return { ...item, status: 'queued', errorMessage: undefined, updatedAt: now };
  });
}

export function cancelDownload(queue: DownloadItem[], id: string): DownloadItem[] {
  const now = new Date().toISOString();
  return queue.map((item) => {
    if (item.id !== id) return item;
    if (item.status === 'completed') return item;
    return { ...item, status: 'cancelled', updatedAt: now };
  });
}

export function updateDownloadProgress(
  queue: DownloadItem[],
  id: string,
  downloadedBytes: number,
  totalBytes: number | null,
): DownloadItem[] {
  const now = new Date().toISOString();
  return queue.map((item) => {
    if (item.id !== id) return item;
    const progress =
      totalBytes && totalBytes > 0
        ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
        : Math.min(99, item.progress);
    return {
      ...item,
      status: 'downloading',
      downloadedBytes,
      totalBytes,
      progress,
      updatedAt: now,
    };
  });
}

export function markDownloadCompleted(queue: DownloadItem[], id: string, bytes: number): DownloadItem[] {
  const now = new Date().toISOString();
  return queue.map((item) => {
    if (item.id !== id) return item;
    return {
      ...item,
      status: 'completed',
      progress: 100,
      downloadedBytes: bytes,
      totalBytes: item.totalBytes ?? bytes,
      errorMessage: undefined,
      updatedAt: now,
    };
  });
}

export function markDownloadFailed(queue: DownloadItem[], id: string, errorMessage: string): DownloadItem[] {
  const now = new Date().toISOString();
  return queue.map((item) => {
    if (item.id !== id) return item;
    return {
      ...item,
      status: 'failed',
      errorMessage,
      updatedAt: now,
    };
  });
}

export function removeDownload(queue: DownloadItem[], id: string): DownloadItem[] {
  return queue.filter((item) => item.id !== id);
}

export function clearFinishedDownloads(queue: DownloadItem[]): DownloadItem[] {
  return queue.filter((item) => item.status === 'queued' || item.status === 'downloading' || item.status === 'paused');
}
