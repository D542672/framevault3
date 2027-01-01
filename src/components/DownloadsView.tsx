import {
  Download,
  ExternalLink,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { DownloadItem, SourceId } from '../types/content';
import { formatBytes, formatRelativeTime, getSafeExternalUrl, isHttpsUrl } from '../utils/format';

interface DownloadsViewProps {
  downloads: DownloadItem[];
  onEnqueueManual: (input: {
    title: string;
    sourceWebsite: SourceId;
    sourceName: string;
    mediaUrl: string;
    originalPageUrl: string;
  }) => void;
  onStartDownload: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onRemove: (id: string) => void;
  onClearFinished: () => void;
}

export function DownloadsView({
  downloads,
  onEnqueueManual,
  onStartDownload,
  onPause,
  onResume,
  onCancel,
  onRemove,
  onClearFinished,
}: DownloadsViewProps) {
  const [title, setTitle] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [source, setSource] = useState<'pornhub' | 'xvideos'>('pornhub');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedUrl = mediaUrl.trim();
    if (!isHttpsUrl(cleanedUrl)) {
      setFormError('Enter a valid HTTPS URL pointing to an authorized direct media file.');
      return;
    }
    setFormError(null);
    onEnqueueManual({
      title: title.trim() || 'Authorized media download',
      sourceWebsite: source,
      sourceName: source === 'pornhub' ? 'Pornhub' : 'XVideos',
      mediaUrl: cleanedUrl,
      originalPageUrl: cleanedUrl,
    });
    setTitle('');
    setMediaUrl('');
  };

  const activeCount = downloads.filter(
    (d) => d.status === 'queued' || d.status === 'downloading' || d.status === 'paused',
  ).length;
  const finishedCount = downloads.length - activeCount;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Download Manager</h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Queue authorized direct HTTPS media files. DRM-protected streams and restricted sites
            are never bypassed.
          </p>
        </div>

        {finishedCount > 0 && (
          <button
            type="button"
            onClick={onClearFinished}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:bg-[#1C1F26] whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Finished ({finishedCount})
          </button>
        )}
      </div>

      {/* Add Authorized Download Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-white/8 bg-[#14161B] p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Plus className="h-4 w-4 text-[#E5A00D]" aria-hidden="true" />
          Add Authorized Direct Media URL
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1.4fr_160px_auto]">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Label (optional)"
            aria-label="Download title"
            className="rounded-lg border border-white/12 bg-[#0B0C0F] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
          />
          <input
            type="url"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder="https://example.com/authorized-video.mp4"
            aria-label="Authorized HTTPS media URL"
            required
            className="rounded-lg border border-white/12 bg-[#0B0C0F] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
          />
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as 'pornhub' | 'xvideos')}
            aria-label="Source website"
            className="rounded-lg border border-white/12 bg-[#0B0C0F] px-3 py-2.5 text-sm text-[#E5E7EB]"
          >
            <option value="pornhub">Pornhub</option>
            <option value="xvideos">XVideos</option>
          </select>
          <button
            type="submit"
            className="rounded-lg bg-[#E5A00D] px-5 py-2.5 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
          >
            Add to Queue
          </button>
        </div>

        {formError && <p className="text-xs text-[#F87171]">{formError}</p>}
      </form>

      {/* Queue List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
          <span className="tabular-nums">
            {downloads.length} total · {activeCount} active
          </span>
          <span>Storage: Browser Downloads folder</span>
        </div>

        {downloads.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#14161B] p-10 text-center">
            <Download className="mx-auto h-7 w-7 text-[#6B7280]" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-white">Your download queue is empty</p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Add an authorized direct HTTPS media link above or from inside the video player.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {downloads.map((item) => {
              const safeUrl = getSafeExternalUrl(item.mediaUrl);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-white/8 bg-[#14161B] p-4 md:p-5"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                        <span className={item.sourceWebsite === 'xvideos' ? 'text-[#F87171]' : 'text-[#F59E0B]'}>
                          {item.sourceName}
                        </span>
                        <span aria-hidden="true" className="text-white/20">·</span>
                        <span className="capitalize font-medium text-[#E5E7EB]">{item.status}</span>
                        <span aria-hidden="true" className="text-white/20">·</span>
                        <span className="font-mono tabular-nums">
                          {formatBytes(item.downloadedBytes)}
                          {item.totalBytes ? ` / ${formatBytes(item.totalBytes)}` : ''}
                        </span>
                        <span aria-hidden="true" className="text-white/20">·</span>
                        <span>{formatRelativeTime(item.updatedAt)}</span>
                      </div>

                      <h3 className="mt-1 truncate text-sm font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 truncate font-mono text-xs text-[#6B7280]">
                        {item.mediaUrl}
                      </p>

                      {(item.status === 'downloading' || item.status === 'paused' || item.status === 'completed') && (
                        <div className="mt-3 flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1C1F26]">
                            <div
                              className={`h-full transition-all duration-200 ${
                                item.status === 'completed'
                                  ? 'bg-[#10B981]'
                                  : item.status === 'paused'
                                    ? 'bg-[#6B7280]'
                                    : 'bg-[#E5A00D]'
                              }`}
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                          <span className="w-10 text-right font-mono text-xs text-[#9CA3AF] tabular-nums">
                            {item.progress}%
                          </span>
                        </div>
                      )}

                      {item.errorMessage && (
                        <p className="mt-2 text-xs text-[#F87171]">{item.errorMessage}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {item.status === 'queued' && (
                        <button
                          type="button"
                          onClick={() => onStartDownload(item.id)}
                          aria-label={`Start ${item.title}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A00D] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F] hover:bg-[#F5B01C]"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          Start
                        </button>
                      )}

                      {item.status === 'downloading' && (
                        <button
                          type="button"
                          onClick={() => onPause(item.id)}
                          aria-label={`Pause ${item.title}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#262A34]"
                        >
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          Pause
                        </button>
                      )}

                      {(item.status === 'paused' || item.status === 'failed') && (
                        <button
                          type="button"
                          onClick={() => onResume(item.id)}
                          aria-label={`Resume ${item.title}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#262A34]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.status === 'failed' ? 'Retry' : 'Resume'}
                        </button>
                      )}

                      {item.status !== 'completed' && item.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => onCancel(item.id)}
                          aria-label={`Cancel ${item.title}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:bg-white/5 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </button>
                      )}

                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${item.title} directly in browser`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:bg-white/5 hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Direct
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="rounded-lg p-1.5 text-[#6B7280] hover:bg-white/5 hover:text-[#F87171]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
