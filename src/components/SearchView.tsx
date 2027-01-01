import { LayoutGrid, List, Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type {
  ContentItem,
  ExtractionResult,
  FeedLayout,
  SearchHistoryEntry,
  SourceDefinition,
} from '../types/content';
import { searchSource } from '../utils/apiClient';
import { formatRelativeTime } from '../utils/format';
import { CompatibilityPanel } from './CompatibilityPanel';
import { ContentCardSkeleton, ContentRenderer } from './ContentRenderer';

interface SearchViewProps {
  sources: SourceDefinition[];
  defaultLayout: FeedLayout;
  timeoutMs: number;
  initialQuery?: string;
  initialTarget?: 'combined' | 'pornhub' | 'xvideos';
  searchHistory: SearchHistoryEntry[];
  onRecordSearch: (target: 'combined' | 'pornhub' | 'xvideos', query: string) => void;
  onClearSearchHistory: () => void;
  onRemoveSearchEntry: (id: string) => void;
  onOpenItem: (item: ContentItem) => void;
  onOpenExternal: (url: string) => void;
}

export function SearchView({
  sources,
  defaultLayout,
  timeoutMs,
  initialQuery = '',
  initialTarget = 'combined',
  searchHistory,
  onRecordSearch,
  onClearSearchHistory,
  onRemoveSearchEntry,
  onOpenItem,
  onOpenExternal,
}: SearchViewProps) {
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [target, setTarget] = useState<'combined' | 'pornhub' | 'xvideos'>(initialTarget);
  const [layout, setLayout] = useState<FeedLayout>(defaultLayout);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<ExtractionResult[]>([]);

  const executeSearch = useCallback(
    async (q: string, t: 'combined' | 'pornhub' | 'xvideos') => {
      const cleaned = q.trim();
      if (!cleaned) return;
      setLoading(true);
      setHasSearched(true);
      onRecordSearch(t, cleaned);

      const targets =
        t === 'combined' ? sources : sources.filter((s) => s.id === t);
      try {
        const responses = await Promise.all(
          targets.map((s) =>
            searchSource({ sourceId: s.id, query: cleaned, page: 1, timeoutMs }).catch(
              (): ExtractionResult => ({
                ok: false,
                sourceId: s.id,
                sourceName: s.name,
                items: [],
                page: 1,
                hasNextPage: false,
                error: {
                  code: 'NETWORK_ERROR',
                  title: `Search failed on ${s.name}`,
                  message: 'Could not reach the adapter endpoint.',
                  targetUrl: s.baseUrl,
                  methodAttempted: 'combined',
                  retryable: true,
                  requiresBrowserFallback: true,
                },
                diagnostics: {
                  method: 'none',
                  durationMs: 0,
                  targetUrl: s.baseUrl,
                  cached: false,
                },
              }),
            ),
          ),
        );
        setResults(responses);
      } finally {
        setLoading(false);
      }
    },
    [sources, timeoutMs, onRecordSearch],
  );

  useEffect(() => {
    if (initialQuery.trim()) {
      setQueryInput(initialQuery);
      setTarget(initialTarget);
      void executeSearch(initialQuery, initialTarget);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery, initialTarget]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeSearch(queryInput, target);
  };

  const items = results.flatMap((r) => (r.ok ? r.items : []));
  const errors = results.filter((r) => !r.ok && r.error);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-white">Search</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Query Pornhub, XVideos, or both independently. No results are ever fabricated.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Enter keywords..."
              aria-label="Search keywords"
              className="w-full rounded-lg border border-white/12 bg-[#14161B] py-3 pr-10 pl-10 text-sm text-white placeholder-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  setHasSearched(false);
                  setResults([]);
                }}
                aria-label="Clear search query"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#6B7280] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <label htmlFor="global-search-source" className="sr-only">
            Search website target
          </label>
          <select
            id="global-search-source"
            value={target}
            onChange={(e) => setTarget(e.target.value as 'combined' | 'pornhub' | 'xvideos')}
            className="rounded-lg border border-white/12 bg-[#14161B] px-3.5 py-3 text-sm text-[#E5E7EB]"
          >
            <option value="combined">Both Websites</option>
            <option value="pornhub">Pornhub Only</option>
            <option value="xvideos">XVideos Only</option>
          </select>

          <button
            type="submit"
            className="rounded-lg bg-[#E5A00D] px-6 py-3 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
          >
            Search
          </button>
        </div>

        <div className="flex items-center justify-end">
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#14161B] p-1">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                layout === 'grid' ? 'bg-[#262A34] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setLayout('feed')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                layout === 'feed' ? 'bg-[#262A34] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              Feed
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div
          className={
            layout === 'grid'
              ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3'
              : 'space-y-4'
          }
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <ContentCardSkeleton key={i} layout={layout} />
          ))}
        </div>
      ) : hasSearched ? (
        <div className="space-y-6">
          {items.length > 0 && (
            <ContentRenderer
              items={items}
              layout={layout}
              onPlay={onOpenItem}
              onOpenExternal={(item) => onOpenExternal(item.originalPageUrl)}
            />
          )}

          {errors.map((res) => (
            <CompatibilityPanel
              key={res.sourceId}
              sourceName={res.sourceName}
              error={res.error!}
              diagnostics={res.diagnostics}
              onRetry={() => void executeSearch(queryInput, target)}
              onOpenExternal={onOpenExternal}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/8 bg-[#14161B] p-8 text-center">
          <p className="text-sm text-[#9CA3AF]">
            Enter a keyword above to query the selected website adapters in real time.
          </p>
        </div>
      )}

      {/* Search History */}
      <section className="border-t border-white/8 pt-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-white">Search History</h2>
          {searchHistory.length > 0 && (
            <button
              type="button"
              onClick={onClearSearchHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear All
            </button>
          )}
        </div>

        {searchHistory.length === 0 ? (
          <p className="mt-3 text-sm text-[#6B7280]">No recent searches yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-white/8">
            {searchHistory.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    const nextTarget: 'combined' | 'pornhub' | 'xvideos' =
                      entry.sourceWebsite === 'pornhub'
                        ? 'pornhub'
                        : entry.sourceWebsite === 'xvideos'
                          ? 'xvideos'
                          : 'combined';
                    setQueryInput(entry.query);
                    setTarget(nextTarget);
                    void executeSearch(entry.query, nextTarget);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-medium text-[#F3F4F6] hover:text-[#E5A00D]">
                    {entry.query}
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    <span className="capitalize">{entry.sourceWebsite}</span>
                    <span aria-hidden="true"> · </span>
                    {formatRelativeTime(entry.searchedAt)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveSearchEntry(entry.id)}
                  aria-label={`Remove search "${entry.query}"`}
                  className="rounded p-1.5 text-[#6B7280] hover:bg-white/5 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
