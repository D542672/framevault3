import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ContentItem } from '../types/content';
import { inspectSourceItemUrl } from '../utils/apiClient';
import { formatDurationSeconds, getSafeExternalUrl } from '../utils/format';
import { loadPlaybackPositions, savePlaybackPosition } from '../utils/storage';

interface VideoPlayerModalProps {
  item: ContentItem;
  defaultPlaybackSpeed: number;
  defaultVolume: number;
  autoResume: boolean;
  onClose: () => void;
  onEnqueueDownload: (item: ContentItem) => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function VideoPlayerModal({
  item: initialItem,
  defaultPlaybackSpeed,
  defaultVolume,
  autoResume,
  onClose,
  onEnqueueDownload,
}: VideoPlayerModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [item, setItem] = useState<ContentItem>(initialItem);
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [playerMode, setPlayerMode] = useState<'native' | 'embed' | 'fallback'>(
    initialItem.authorizedPlaybackUrl
      ? 'native'
      : initialItem.embedUrl
        ? 'embed'
        : 'fallback',
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initialItem.duration || 0);
  const [volume, setVolume] = useState(defaultVolume);
  const [muted, setMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(defaultPlaybackSpeed);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [resumePromptSec, setResumePromptSec] = useState<number | null>(null);

  const safeOriginalUrl = getSafeExternalUrl(item.originalPageUrl);
  const safePlaybackUrl = getSafeExternalUrl(item.authorizedPlaybackUrl);
  const safeEmbedUrl = getSafeExternalUrl(item.embedUrl);

  // Enrich item metadata (direct stream / embedUrl / full description / tags) on open
  useEffect(() => {
    setItem(initialItem);
    setPlaybackError(null);
    setPlayerMode(
      initialItem.authorizedPlaybackUrl
        ? 'native'
        : initialItem.embedUrl
          ? 'embed'
          : 'fallback',
    );

    if (initialItem.authorizedPlaybackUrl) return;

    let cancelled = false;
    setFetchingDetails(true);
    inspectSourceItemUrl({
      sourceId: initialItem.sourceWebsite,
      url: initialItem.originalPageUrl,
      timeoutMs: 8000,
    })
      .then((res) => {
        if (cancelled || !res.ok || !res.item) return;
        const enriched: ContentItem = {
          ...initialItem,
          description: res.item.description || initialItem.description,
          duration: res.item.duration ?? initialItem.duration,
          durationLabel: res.item.durationLabel || initialItem.durationLabel,
          tags: res.item.tags.length > 0 ? res.item.tags : initialItem.tags,
          publishedDate: res.item.publishedDate || initialItem.publishedDate,
          author: res.item.author || initialItem.author,
          authorizedPlaybackUrl: res.item.authorizedPlaybackUrl || initialItem.authorizedPlaybackUrl,
          embedUrl: res.item.embedUrl || initialItem.embedUrl,
          playbackKind: res.item.authorizedPlaybackUrl
            ? 'native'
            : res.item.embedUrl || initialItem.embedUrl
              ? 'embed'
              : 'external',
        };
        setItem(enriched);
        if (enriched.authorizedPlaybackUrl) {
          setPlayerMode('native');
        } else if (enriched.embedUrl) {
          setPlayerMode('embed');
        }
      })
      .catch(() => {
        // Keep initial listing metadata if detail enrichment is blocked
      })
      .finally(() => {
        if (!cancelled) setFetchingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialItem]);

  useEffect(() => {
    const positions = loadPlaybackPositions();
    const saved = positions[item.id];
    if (saved && saved > 3) {
      if (autoResume && videoRef.current) {
        videoRef.current.currentTime = saved;
      } else {
        setResumePromptSec(saved);
      }
    }
  }, [item.id, autoResume]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (!videoRef.current || playerMode !== 'native' || !safePlaybackUrl) return;
      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        videoRef.current.currentTime = Math.min(duration || 99999, videoRef.current.currentTime + 10);
      } else if (e.key === 'ArrowLeft') {
        videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f') {
        handleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = muted;
    }
  }, [volume, muted]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {
        setPlaybackError('Direct playback was rejected by the browser or source stream.');
        if (safeEmbedUrl) setPlayerMode('embed');
      });
    } else {
      vid.pause();
    }
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const handlePiP = async () => {
    const vid = videoRef.current;
    if (!vid || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await vid.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP unsupported state
    }
  };

  const handleCopyUrl = async () => {
    if (!safeOriginalUrl) return;
    try {
      await navigator.clipboard.writeText(safeOriginalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
    >
      <div
        ref={containerRef}
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14161B] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/8 px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <span className={item.sourceWebsite === 'xvideos' ? 'text-[#F87171]' : 'text-[#F59E0B]'}>
                {item.sourceName}
              </span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="capitalize">{item.contentType}</span>
              {item.durationLabel && (
                <>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <span className="font-mono tabular-nums">{item.durationLabel}</span>
                </>
              )}
              {fetchingDetails && (
                <>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <span className="inline-flex items-center gap-1 text-[#9CA3AF]">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    Checking stream
                  </span>
                </>
              )}
            </div>
            <h2 id="player-modal-title" className="mt-0.5 truncate text-base font-semibold text-white">
              {item.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* In-App Player Mode Switcher */}
        {(safePlaybackUrl || safeEmbedUrl) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#101216] px-5 py-2">
            <div className="flex items-center gap-1.5">
              {safePlaybackUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPlaybackError(null);
                    setPlayerMode('native');
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    playerMode === 'native'
                      ? 'bg-[#E5A00D] text-[#0B0C0F]'
                      : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  Native Player
                </button>
              )}
              {safeEmbedUrl && (
                <button
                  type="button"
                  onClick={() => setPlayerMode('embed')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    playerMode === 'embed'
                      ? 'bg-[#E5A00D] text-[#0B0C0F]'
                      : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  In-App Player
                </button>
              )}
              <button
                type="button"
                onClick={() => setPlayerMode('fallback')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  playerMode === 'fallback'
                    ? 'bg-[#262A34] text-white'
                    : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
                }`}
              >
                Info &amp; Link
              </button>
            </div>
            <button
              type="button"
              onClick={handleFullscreen}
              className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF] hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              Fullscreen
            </button>
          </div>
        )}

        <div className="overflow-y-auto">
          <div className="bg-black">
            {playerMode === 'native' && safePlaybackUrl && !playbackError ? (
              <div>
                <video
                  ref={videoRef}
                  src={safePlaybackUrl}
                  poster={getSafeExternalUrl(item.thumbnailUrl) || undefined}
                  playsInline
                  preload="metadata"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onLoadedMetadata={(e) => {
                    const vid = e.currentTarget;
                    if (Number.isFinite(vid.duration) && vid.duration > 0) {
                      setDuration(vid.duration);
                    }
                  }}
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    setCurrentTime(t);
                    savePlaybackPosition(item.id, t);
                  }}
                  onError={() => {
                    setPlaybackError(
                      'This direct stream could not be decoded natively. Switch to In-App Player or open the original website.',
                    );
                    if (safeEmbedUrl) setPlayerMode('embed');
                  }}
                  className="aspect-video w-full bg-black object-contain"
                />

                {resumePromptSec !== null && (
                  <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#1C1F26] px-4 py-2 text-xs text-[#E5E7EB]">
                    <span>Saved position at {formatDurationSeconds(resumePromptSec)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) videoRef.current.currentTime = resumePromptSec;
                        setResumePromptSec(null);
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[#E5A00D] hover:underline"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Resume
                    </button>
                  </div>
                )}

                <div className="space-y-3 border-t border-white/8 bg-[#101216] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="w-12 font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {formatDurationSeconds(currentTime)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.5}
                      value={Math.min(currentTime, duration || 100)}
                      aria-label="Seek video position"
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setCurrentTime(next);
                        if (videoRef.current) videoRef.current.currentTime = next;
                      }}
                      className="h-1.5 flex-1 cursor-pointer accent-[#E5A00D]"
                    />
                    <span className="w-12 text-right font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {formatDurationSeconds(duration)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={isPlaying ? 'Pause video' : 'Play video'}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5A00D] text-[#0B0C0F] hover:bg-[#F5B01C]"
                      >
                        {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        aria-label={muted ? 'Unmute' : 'Mute'}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#D1D5DB] hover:bg-white/8"
                      >
                        {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      </button>

                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={muted ? 0 : volume}
                        aria-label="Volume"
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setVolume(v);
                          if (v > 0 && muted) setMuted(false);
                        }}
                        className="w-20 cursor-pointer accent-[#E5A00D]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <label htmlFor="playback-speed-select" className="sr-only">
                        Playback speed
                      </label>
                      <select
                        id="playback-speed-select"
                        value={playbackSpeed}
                        onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                        className="rounded-lg border border-white/12 bg-[#1C1F26] px-2.5 py-1.5 font-mono text-xs text-white"
                      >
                        {SPEED_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}x
                          </option>
                        ))}
                      </select>

                      {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                        <button
                          type="button"
                          onClick={handlePiP}
                          aria-label="Toggle Picture in Picture"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#D1D5DB] hover:bg-white/8"
                        >
                          <PictureInPicture2 className="h-4 w-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleFullscreen}
                        aria-label="Toggle fullscreen"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#D1D5DB] hover:bg-white/8"
                      >
                        <Maximize2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : playerMode === 'embed' && safeEmbedUrl ? (
              <div className="relative aspect-video w-full bg-black">
                <iframe
                  title={`${item.sourceName} in-app player for ${item.title}`}
                  src={safeEmbedUrl}
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin allow-presentation"
                  className="h-full w-full border-0"
                />
              </div>
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#14161B] to-[#0B0C0F] px-6 text-center">
                <div className="max-w-md space-y-2">
                  <p className="text-base font-semibold text-white">
                    Original Website Player Available
                  </p>
                  <p className="text-sm leading-relaxed text-[#9CA3AF]">
                    {playbackError ||
                      `This video uses ${item.sourceName}'s own player. Use the In-App Player tab (or the embedded WebView in the Android app) to play inside FrameVault, or open the original page directly.`}
                  </p>
                </div>

                {safeOriginalUrl && (
                  <a
                    href={safeOriginalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#E5A00D] px-5 py-2.5 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C]"
                  >
                    Open on {item.sourceName}
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4 p-5">
            <p className="text-sm leading-relaxed text-[#D1D5DB]">{item.description}</p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280]">
              {item.author && <span>Creator: {item.author}</span>}
              {item.category && <span>Category: {item.category}</span>}
              {item.publishedDate && <span>Published: {item.publishedDate}</span>}
              {playerMode === 'embed' && (
                <span>If the embedded frame is blank due to site or browser restrictions, use Open Original Page.</span>
              )}
            </div>

            {item.tags.length > 0 && (
              <p className="text-xs text-[#9CA3AF]">{item.tags.join(' · ')}</p>
            )}

            <div className="flex flex-wrap items-center gap-3 border-t border-white/8 pt-4">
              {safeOriginalUrl && (
                <a
                  href={safeOriginalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#262A34]"
                >
                  Open Original Page
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

              {safeOriginalUrl && (
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2 text-sm font-medium text-[#D1D5DB] transition-colors hover:bg-[#262A34]"
                >
                  {copied ? <Check className="h-4 w-4 text-[#10B981]" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Link Copied' : 'Copy Link'}
                </button>
              )}

              {safePlaybackUrl && (
                <button
                  type="button"
                  onClick={() => onEnqueueDownload(item)}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2 text-sm font-medium text-[#D1D5DB] transition-colors hover:bg-[#262A34]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Add to Downloads
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
