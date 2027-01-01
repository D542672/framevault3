import { ExternalLink, FileText, Film, Image as ImageIcon, Play } from 'lucide-react';
import { useState } from 'react';
import type { ContentItem, FeedLayout } from '../types/content';
import { getSafeExternalUrl } from '../utils/format';

interface ContentRendererProps {
  items: ContentItem[];
  layout: FeedLayout;
  onPlay: (item: ContentItem) => void;
  onOpenExternal?: (item: ContentItem) => void;
}

function ContentThumbnail({ item, compact }: { item: ContentItem; compact?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeThumb = getSafeExternalUrl(item.thumbnailUrl);
  const showImage = Boolean(safeThumb && !imgFailed);

  const aspectClass =
    item.contentType === 'reel' || item.contentType === 'short'
      ? compact
        ? 'aspect-[4/3]'
        : 'aspect-[16/9]'
      : 'aspect-video';

  return (
    <div className={`relative w-full overflow-hidden rounded-xl bg-[#1C1F26] ${aspectClass}`}>
      {showImage ? (
        <img
          src={safeThumb!}
          alt={item.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1C1F26] via-[#14161B] to-[#0F1116] p-4 text-center">
          {item.contentType === 'image' ? (
            <ImageIcon className="h-7 w-7 text-[#6B7280]" aria-hidden="true" />
          ) : item.contentType === 'text' ? (
            <FileText className="h-7 w-7 text-[#6B7280]" aria-hidden="true" />
          ) : (
            <Film className="h-7 w-7 text-[#6B7280]" aria-hidden="true" />
          )}
          <span className="max-w-[200px] truncate text-xs text-[#6B7280]">{item.sourceName}</span>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

      {item.durationLabel && (
        <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-xs font-medium text-white tabular-nums">
          {item.durationLabel}
        </span>
      )}
    </div>
  );
}

export function ContentCardSkeleton({ layout }: { layout: FeedLayout }) {
  if (layout === 'feed') {
    return (
      <div className="animate-pulse rounded-2xl border border-white/8 bg-[#14161B] p-4 md:p-5">
        <div className="grid gap-5 md:grid-cols-[340px_1fr]">
          <div className="aspect-video w-full rounded-xl bg-[#1C1F26]" />
          <div className="flex flex-col justify-between gap-4 py-1">
            <div className="space-y-3">
              <div className="h-3 w-28 rounded bg-[#1C1F26]" />
              <div className="h-5 w-4/5 rounded bg-[#1C1F26]" />
              <div className="h-4 w-full rounded bg-[#1C1F26]" />
              <div className="h-4 w-2/3 rounded bg-[#1C1F26]" />
            </div>
            <div className="flex gap-3">
              <div className="h-9 w-28 rounded-lg bg-[#1C1F26]" />
              <div className="h-9 w-36 rounded-lg bg-[#1C1F26]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-pulse space-y-3 rounded-2xl border border-white/8 bg-[#14161B] p-3">
      <div className="aspect-video w-full rounded-xl bg-[#1C1F26]" />
      <div className="space-y-2 px-1 pb-1">
        <div className="h-3 w-24 rounded bg-[#1C1F26]" />
        <div className="h-4 w-full rounded bg-[#1C1F26]" />
        <div className="h-4 w-3/4 rounded bg-[#1C1F26]" />
      </div>
    </div>
  );
}

/**
 * Shared ContentRenderer supporting video, short, reel, image, text, and
 * mixed content items in responsive Grid or Feed layouts.
 */
export function ContentRenderer({ items, layout, onPlay, onOpenExternal }: ContentRendererProps) {
  if (layout === 'feed') {
    return (
      <div className="space-y-4">
        {items.map((item) => {
          const safeUrl = getSafeExternalUrl(item.originalPageUrl);
          return (
            <article
              key={item.id}
              className="group rounded-2xl border border-white/8 bg-[#14161B] p-4 transition-colors hover:border-white/16 md:p-5"
            >
              <div className="grid gap-5 md:grid-cols-[320px_1fr] items-stretch">
                <button
                  type="button"
                  onClick={() => onPlay(item)}
                  className="block w-full text-left focus-visible:outline-2"
                  aria-label={`Open details for ${item.title}`}
                >
                  <ContentThumbnail item={item} />
                </button>

                <div className="flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                      <span className={item.sourceWebsite === 'xvideos' ? 'text-[#F87171]' : 'text-[#F59E0B]'}>
                        {item.sourceName}
                      </span>
                      <span aria-hidden="true" className="text-white/20">·</span>
                      <span className="capitalize">{item.contentType}</span>
                      {item.author && (
                        <>
                          <span aria-hidden="true" className="text-white/20">·</span>
                          <span>{item.author}</span>
                        </>
                      )}
                      {item.viewsLabel && (
                        <>
                          <span aria-hidden="true" className="text-white/20">·</span>
                          <span className="tabular-nums">{item.viewsLabel}</span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-2 text-lg font-semibold leading-snug text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#9CA3AF]">
                      {item.description}
                    </p>

                    {item.tags.length > 0 && (
                      <p className="mt-3 text-xs text-[#6B7280] line-clamp-1">
                        {item.tags.slice(0, 6).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onPlay(item)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#E5A00D] px-4 py-2 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      {item.playbackKind === 'native' || item.playbackKind === 'embed' ? 'Play Video' : 'View & Play'}
                    </button>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onOpenExternal?.(item)}
                        className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-[#262A34] whitespace-nowrap"
                      >
                        Open Original
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const safeUrl = getSafeExternalUrl(item.originalPageUrl);
        return (
          <article
            key={item.id}
            className="group flex flex-col justify-between rounded-2xl border border-white/8 bg-[#14161B] p-3 transition-colors hover:border-white/16"
          >
            <div>
              <button
                type="button"
                onClick={() => onPlay(item)}
                className="block w-full text-left"
                aria-label={`Open ${item.title}`}
              >
                <ContentThumbnail item={item} compact />
              </button>

              <div className="px-1 pt-3">
                <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                  <span className={item.sourceWebsite === 'xvideos' ? 'text-[#F87171]' : 'text-[#F59E0B]'}>
                    {item.sourceName}
                  </span>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <span className="capitalize">{item.contentType}</span>
                  {item.viewsLabel && (
                    <>
                      <span aria-hidden="true" className="text-white/20">·</span>
                      <span className="truncate tabular-nums">{item.viewsLabel}</span>
                    </>
                  )}
                </div>

                <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-white">
                  {item.title}
                </h3>

                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6B7280]">
                  {item.description}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 px-1 pb-1">
              <button
                type="button"
                onClick={() => onPlay(item)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A00D] px-3.5 py-2 text-xs font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                {item.playbackKind === 'native' || item.playbackKind === 'embed' ? 'Play' : 'Open Player'}
              </button>
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onOpenExternal?.(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#9CA3AF] transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap"
                  aria-label={`Open ${item.title} on ${item.sourceName}`}
                >
                  Original
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
