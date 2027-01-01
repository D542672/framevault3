import { ExternalLink, Play, Search, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { ContentItem, HistoryEntry, SearchHistoryEntry } from '../types/content';
import { formatRelativeTime, getSafeExternalUrl } from '../utils/format';

interface HistoryViewProps {
  history: HistoryEntry[];
  searchHistory: SearchHistoryEntry[];
  onOpenItem: (item: ContentItem) => void;
  onRemoveHistoryEntry: (id: string) => void;
  onClearHistory: () => void;
  onRunSearch: (target: 'combined' | 'pornhub' | 'xvideos', query: string) => void;
  onRemoveSearchEntry: (id: string) => void;
  onClearSearchHistory: () => void;
}

export function HistoryView({
  history,
  searchHistory,
  onOpenItem,
  onRemoveHistoryEntry,
  onClearHistory,
  onRunSearch,
  onRemoveSearchEntry,
  onClearSearchHistory,
}: HistoryViewProps) {
  const [sourceFilter, setSourceFilter] = useState<'all' | 'pornhub' | 'xvideos'>('all');
  const [filterText, setFilterText] = useState('');

  const filteredHistory = history.filter((entry) => {
    if (sourceFilter !== 'all' && entry.item.sourceWebsite !== sourceFilter) return false;
    if (filterText.trim() && !entry.item.title.toLowerCase().includes(filterText.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const filteredSearches = searchHistory.filter((entry) => {
    if (sourceFilter !== 'all' && entry.sourceWebsite !== sourceFilter) return false;
    if (filterText.trim() && !entry.query.toLowerCase().includes(filterText.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Browsing History</h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Stored locally in your browser preferences only. Never synced to any external database.
          </p>
        </div>

        {(history.length > 0 || searchHistory.length > 0) && (
          <button
            type="button"
            onClick={() => {
              onClearHistory();
              onClearSearchHistory();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:bg-[#1C1F26] whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear All History
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#14161B] p-1">
          {(['all', 'pornhub', 'xvideos'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setSourceFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                sourceFilter === tab ? 'bg-[#262A34] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {tab === 'all' ? 'All Sources' : tab === 'pornhub' ? 'Pornhub' : 'XVideos'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter history..."
            aria-label="Filter browsing history"
            className="w-full rounded-lg border border-white/12 bg-[#14161B] py-2 pr-3 pl-9 text-sm text-white placeholder-[#6B7280]"
          />
        </div>
      </div>

      {/* Viewed Content */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">Viewed Content</h2>
        {filteredHistory.length === 0 ? (
          <p className="rounded-2xl border border-white/8 bg-[#14161B] p-6 text-sm text-[#6B7280]">
            No matching viewed items recorded locally.
          </p>
        ) : (
          <div className="divide-y divide-white/8 rounded-2xl border border-white/8 bg-[#14161B]">
            {filteredHistory.map((entry) => {
              const safeUrl = getSafeExternalUrl(entry.item.originalPageUrl);
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                      <span className={entry.item.sourceWebsite === 'xvideos' ? 'text-[#F87171]' : 'text-[#F59E0B]'}>
                        {entry.item.sourceName}
                      </span>
                      <span aria-hidden="true" className="text-white/20">·</span>
                      <span>{formatRelativeTime(entry.viewedAt)}</span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-white">
                      {entry.item.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenItem(entry.item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A00D] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F] hover:bg-[#F5B01C]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Open
                    </button>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${entry.item.title} on original website`}
                        className="rounded-lg border border-white/12 p-1.5 text-[#9CA3AF] hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveHistoryEntry(entry.id)}
                      aria-label={`Remove ${entry.item.title} from history`}
                      className="rounded-lg p-1.5 text-[#6B7280] hover:text-[#F87171]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Search History */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">Search Queries</h2>
        {filteredSearches.length === 0 ? (
          <p className="rounded-2xl border border-white/8 bg-[#14161B] p-6 text-sm text-[#6B7280]">
            No matching search queries recorded locally.
          </p>
        ) : (
          <div className="divide-y divide-white/8 rounded-2xl border border-white/8 bg-[#14161B]">
            {filteredSearches.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-4 p-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    const target: 'combined' | 'pornhub' | 'xvideos' =
                      entry.sourceWebsite === 'pornhub'
                        ? 'pornhub'
                        : entry.sourceWebsite === 'xvideos'
                          ? 'xvideos'
                          : 'combined';
                    onRunSearch(target, entry.query);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-medium text-white hover:text-[#E5A00D]">
                    {entry.query}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7280] capitalize">
                    {entry.sourceWebsite}
                    <span aria-hidden="true"> · </span>
                    {formatRelativeTime(entry.searchedAt)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveSearchEntry(entry.id)}
                  aria-label={`Remove query ${entry.query}`}
                  className="rounded-lg p-1.5 text-[#6B7280] hover:text-[#F87171]"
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
