import {
  ArrowRight,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  History,
  Search,
  Settings,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  AppView,
  ContentItem,
  HistoryEntry,
  RecentSourceEntry,
  SourceDefinition,
} from '../types/content';
import { formatRelativeTime } from '../utils/format';
import { SourceLogo } from './SourceLogo';

const HERO_IMG = '/src/assets/images/hero_cinema_prism_1798818333767.jpg';
const SOURCE_BACKDROPS: Record<string, string> = {
  pornhub: '/src/assets/images/source_amber_abstract_1798818332953.jpg',
  xvideos: '/src/assets/images/source_crimson_abstract_1798818333274.jpg',
};

interface HomeViewProps {
  sources: SourceDefinition[];
  recentSources: RecentSourceEntry[];
  history: HistoryEntry[];
  downloadsCount: number;
  onNavigate: (view: AppView) => void;
  onBrowseSource: (source: SourceDefinition) => void;
  onOpenSourceExternal: (source: SourceDefinition) => void;
  onGlobalSearch: (query: string, target: 'combined' | 'pornhub' | 'xvideos') => void;
  onOpenItem: (item: ContentItem) => void;
}

export function HomeView({
  sources,
  recentSources,
  history,
  downloadsCount,
  onNavigate,
  onBrowseSource,
  onOpenSourceExternal,
  onGlobalSearch,
  onOpenItem,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<'combined' | 'pornhub' | 'xvideos'>('combined');

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) {
      onNavigate('search');
      return;
    }
    onGlobalSearch(cleaned, target);
  };

  return (
    <div className="space-y-10">
      {/* Hero with Global Search */}
      <section className="relative overflow-hidden rounded-2xl border border-white/8 bg-[#14161B]">
        <img
          src={HERO_IMG}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C0F]/95 via-[#0B0C0F]/80 to-[#0B0C0F]/45" />

        <div className="relative z-10 p-6 md:p-10 lg:p-12">
          <p className="text-xs font-medium text-[#E5A00D]">
            Modular Content Browser · Zero Database
          </p>
          <h1 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight text-white text-balance md:text-4xl">
            Browse independent video sources in one dark workspace
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#9CA3AF] md:text-base">
            Select Pornhub or XVideos to browse independently with dedicated adapters, structured
            metadata extraction, playback fallback, and local queue management.
          </p>

          <form onSubmit={handleSearch} className="mt-7 max-w-2xl">
            <label htmlFor="home-global-search" className="sr-only">
              Search supported video websites
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                  aria-hidden="true"
                />
                <input
                  id="home-global-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search supported websites..."
                  className="w-full rounded-lg border border-white/12 bg-[#0B0C0F]/90 py-3 pr-4 pl-10 text-sm text-white placeholder-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
                />
              </div>

              <label htmlFor="home-search-target" className="sr-only">
                Target website
              </label>
              <div className="relative shrink-0">
                <select
                  id="home-search-target"
                  value={target}
                  onChange={(e) => setTarget(e.target.value as 'combined' | 'pornhub' | 'xvideos')}
                  className="w-full appearance-none rounded-lg border border-white/12 bg-[#0B0C0F]/90 py-3 pr-9 pl-4 text-sm text-[#E5E7EB] focus:border-[#E5A00D] focus:outline-none sm:w-auto"
                >
                  <option value="combined">All Sources</option>
                  <option value="pornhub">Pornhub</option>
                  <option value="xvideos">XVideos</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                  aria-hidden="true"
                />
              </div>

              <button
                type="submit"
                className="rounded-lg bg-[#E5A00D] px-6 py-3 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Two Prominent Independent Website Cards */}
      <section aria-labelledby="supported-sources-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="supported-sources-heading" className="text-xl font-semibold text-white">
              Supported Websites
            </h2>
            <p className="mt-1 text-sm text-[#9CA3AF]">
              Each source runs its own adapter, search, categories, pagination, and session state.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="hidden items-center gap-1.5 text-sm font-medium text-[#E5A00D] hover:underline sm:inline-flex whitespace-nowrap"
          >
            Combined Feed
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {sources.map((source) => {
            const backdrop = SOURCE_BACKDROPS[source.id];
            const isXVideos = source.id === 'xvideos';

            return (
              <div
                key={source.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#14161B] transition-colors hover:border-white/20"
              >
                <div className="relative h-40 w-full overflow-hidden bg-[#1C1F26]">
                  {backdrop && (
                    <img
                      src={backdrop}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover opacity-70 transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14161B] via-[#14161B]/35 to-transparent" />
                  <div className="absolute bottom-4 left-6 flex items-center gap-3.5">
                    <SourceLogo sourceId={source.id} size={44} />
                    <div>
                      <h3 className="text-xl font-semibold text-white">{source.name}</h3>
                      <p className="font-mono text-xs text-[#9CA3AF]">
                        {source.baseUrl.replace('https://', '')}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-6 p-6 pt-4">
                  <div>
                    <p className="text-sm leading-relaxed text-[#9CA3AF]">{source.tagline}</p>
                    <p className="mt-3 text-xs text-[#6B7280]">
                      Adapter: {source.id === 'pornhub' ? 'PornhubAdapter' : 'XVideosAdapter'}
                      <span aria-hidden="true"> · </span>
                      HTML / JSON-LD / Open Graph
                      <span aria-hidden="true"> · </span>
                      {source.categories.length} categories
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onBrowseSource(source)}
                      aria-label={`Browse ${source.name} content`}
                      className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                        isXVideos
                          ? 'bg-[#DC2626] text-white hover:bg-[#EF4444]'
                          : 'bg-[#E5A00D] text-[#0B0C0F] hover:bg-[#F5B01C]'
                      }`}
                    >
                      Browse Content
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <a
                      href={source.baseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onOpenSourceExternal(source)}
                      aria-label={`Open ${source.name} website`}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2.5 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-[#262A34] whitespace-nowrap"
                    >
                      Open Website
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Opened Websites & Recently Viewed Content */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="border-t border-white/8 pt-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">Recently Opened Websites</h2>
            <Clock className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
          </div>

          {recentSources.length === 0 ? (
            <p className="mt-4 text-sm text-[#6B7280]">
              Websites you browse or open directly will appear here for quick access.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/8">
              {recentSources.slice(0, 4).map((entry) => (
                <button
                  key={entry.sourceId}
                  type="button"
                  onClick={() => {
                    const found = sources.find((s) => s.id === entry.sourceId);
                    if (found) onBrowseSource(found);
                  }}
                  className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:text-white"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SourceLogo sourceId={entry.sourceId} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F3F4F6]">
                        {entry.sourceName}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        {entry.action === 'browsed' ? 'Browsed in app' : 'Opened externally'}
                        <span aria-hidden="true"> · </span>
                        {formatRelativeTime(entry.openedAt)}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-white/8 pt-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">Recently Viewed Content</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#9CA3AF] hover:text-white whitespace-nowrap"
            >
              View History
            </button>
          </div>

          {history.length === 0 ? (
            <p className="mt-4 text-sm text-[#6B7280]">
              No items viewed yet. Local viewing metadata is saved only in this browser session and
              local preferences.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/8">
              {history.slice(0, 4).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onOpenItem(entry.item)}
                  className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:text-white"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#F3F4F6]">
                      {entry.item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B7280]">
                      {entry.item.sourceName}
                      {entry.item.durationLabel && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{entry.item.durationLabel}</span>
                        </>
                      )}
                      <span aria-hidden="true"> · </span>
                      {formatRelativeTime(entry.viewedAt)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Utility Quick Actions */}
      <section className="grid grid-cols-1 gap-4 border-t border-white/8 pt-6 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('downloads')}
          className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#14161B] px-5 py-4 text-left transition-colors hover:border-white/16"
        >
          <div>
            <p className="text-sm font-semibold text-white">Download Manager</p>
            <p className="mt-0.5 text-xs text-[#9CA3AF] tabular-nums">
              {downloadsCount === 0 ? 'Queue empty' : `${downloadsCount} item${downloadsCount === 1 ? '' : 's'} in queue`}
            </p>
          </div>
          <Download className="h-5 w-5 text-[#9CA3AF]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#14161B] px-5 py-4 text-left transition-colors hover:border-white/16"
        >
          <div>
            <p className="text-sm font-semibold text-white">Browsing History</p>
            <p className="mt-0.5 text-xs text-[#9CA3AF] tabular-nums">
              {history.length === 0 ? 'No local history' : `${history.length} saved locally`}
            </p>
          </div>
          <History className="h-5 w-5 text-[#9CA3AF]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#14161B] px-5 py-4 text-left transition-colors hover:border-white/16"
        >
          <div>
            <p className="text-sm font-semibold text-white">Settings</p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">Playback, layout, and privacy</p>
          </div>
          <Settings className="h-5 w-5 text-[#9CA3AF]" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
