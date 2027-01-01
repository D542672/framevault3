import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  Link2,
  List,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type {
  ContentItem,
  ExtractionResult,
  FeedLayout,
  SearchHistoryEntry,
  SourceDefinition,
  SourceSessionState,
  SourceStatusResult,
} from '../types/content';
import {
  fetchSourceFeed,
  fetchSourceStatus,
  inspectSourceItemUrl,
  searchSource,
} from '../utils/apiClient';
import { CompatibilityPanel } from './CompatibilityPanel';
import { ContentCardSkeleton, ContentRenderer } from './ContentRenderer';
import { SourceLogo } from './SourceLogo';

interface SourceBrowserViewProps {
  source: SourceDefinition;
  defaultLayout: FeedLayout;
  timeoutMs: number;
  initialQuery?: string;
  searchHistory: SearchHistoryEntry[];
  session: SourceSessionState;
  onBackHome: () => void;
  onOpenItem: (item: ContentItem) => void;
  onRecordSearch: (sourceId: string, query: string) => void;
  onOpenExternal: (url: string) => void;
  onUpdateSession: (next: SourceSessionState) => void;
}

export function SourceBrowserView({
  source,
  defaultLayout,
  timeoutMs,
  initialQuery = '',
  searchHistory,
  session,
  onBackHome,
  onOpenItem,
  onRecordSearch,
  onOpenExternal,
  onUpdateSession,
}: SourceBrowserViewProps) {
  const [layout, setLayout] = useState<FeedLayout>(defaultLayout);
  const [category, setCategory] = useState<string>(source.categories[0]?.id || '');
  const [sort, setSort] = useState<string>(source.sortOptions[0]?.id || '');
  const [page, setPage] = useState<number>(1);
  const [queryInput, setQueryInput] = useState<string>(initialQuery);
  const [activeQuery, setActiveQuery] = useState<string>(initialQuery);
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [status, setStatus] = useState<SourceStatusResult | null>(null);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(false);

  // Authorized URL inspector
  const [inspectUrl, setInspectUrl] = useState<string>('');
  const [inspectLoading, setInspectLoading] = useState<boolean>(false);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const sourceSearchHistory = searchHistory
    .filter((entry) => entry.sourceWebsite === source.id)
    .slice(0, 6);

  const loadContent = useCallback(
    async (opts: { page: number; category: string; sort: string; query: string }) => {
      setLoading(true);
      try {
        const res = opts.query.trim()
          ? await searchSource({
              sourceId: source.id,
              query: opts.query.trim(),
              page: opts.page,
              sort: opts.sort,
              timeoutMs,
            })
          : await fetchSourceFeed({
              sourceId: source.id,
              page: opts.page,
              category: opts.category,
              sort: opts.sort,
              timeoutMs,
            });
        setResult(res);
      } catch {
        setResult({
          ok: false,
          sourceId: source.id,
          sourceName: source.name,
          items: [],
          page: opts.page,
          hasNextPage: false,
          error: {
            code: 'NETWORK_ERROR',
            title: `Could not reach ${source.name} adapter`,
            message: 'The extraction request failed before completing. Retry or open the original website.',
            targetUrl: source.baseUrl,
            methodAttempted: 'combined',
            retryable: true,
            requiresBrowserFallback: true,
          },
          diagnostics: {
            method: 'none',
            durationMs: 0,
            targetUrl: source.baseUrl,
            cached: false,
          },
        });
      } finally {
        setLoading(false);
      }
    },
    [source.id, source.name, source.baseUrl, timeoutMs],
  );

  useEffect(() => {
    setPage(1);
    setCategory(source.categories[0]?.id || '');
    setSort(source.sortOptions[0]?.id || '');
    setQueryInput(initialQuery);
    setActiveQuery(initialQuery);
    setStatus(null);
    setInspectError(null);
    void loadContent({
      page: 1,
      category: source.categories[0]?.id || '',
      sort: source.sortOptions[0]?.id || '',
      query: initialQuery,
    });
  }, [source.id, initialQuery, loadContent, source.categories, source.sortOptions]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = queryInput.trim();
    setActiveQuery(cleaned);
    setPage(1);
    if (cleaned) {
      onRecordSearch(source.id, cleaned);
    }
    void loadContent({ page: 1, category, sort, query: cleaned });
  };

  const handleClearSearch = () => {
    setQueryInput('');
    setActiveQuery('');
    setPage(1);
    void loadContent({ page: 1, category, sort, query: '' });
  };

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    setActiveQuery('');
    setQueryInput('');
    setPage(1);
    void loadContent({ page: 1, category: nextCategory, sort, query: '' });
  };

  const handleSortChange = (nextSort: string) => {
    setSort(nextSort);
    setPage(1);
    void loadContent({ page: 1, category, sort: nextSort, query: activeQuery });
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1) return;
    setPage(nextPage);
    void loadContent({ page: nextPage, category, sort, query: activeQuery });
  };

  const handleCheckStatus = async () => {
    setCheckingStatus(true);
    try {
      const next = await fetchSourceStatus(source.id, timeoutMs);
      setStatus(next);
    } catch {
      setStatus({
        sourceId: source.id,
        sourceName: source.name,
        reachable: false,
        status: 'unavailable',
        message: 'Could not run compatibility check right now.',
        checkedAt: new Date().toISOString(),
        latencyMs: 0,
        originalUrl: source.baseUrl,
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleInspectUrl = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inspectUrl.trim();
    if (!trimmed) return;
    setInspectLoading(true);
    setInspectError(null);
    try {
      const detail = await inspectSourceItemUrl({ sourceId: source.id, url: trimmed, timeoutMs });
      if (detail.ok && detail.item) {
        onOpenItem(detail.item);
        setInspectUrl('');
      } else {
        setInspectError(detail.error?.message || 'Could not extract metadata from that URL.');
      }
    } catch {
      setInspectError('Network error while inspecting URL.');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleOpenLogin = () => {
    onOpenExternal(source.loginUrl);
    onUpdateSession({
      sourceId: source.id,
      status: 'external_opened',
      lastOpenedAt: new Date().toISOString(),
      note: `Login page opened directly on ${source.name}. Cookies remain isolated in your browser.`,
    });
  };

  const handleResetSession = () => {
    onUpdateSession({
      sourceId: source.id,
      status: 'guest',
      lastOpenedAt: null,
      note: 'Local session marker cleared. No passwords or tokens are stored.',
    });
  };

  const isXVideos = source.id === 'xvideos';

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-5 rounded-2xl border border-white/8 bg-[#14161B] p-5 md:flex-row md:items-center md:justify-between md:p-6">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={onBackHome}
            aria-label="Back to Home"
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1C1F26] text-[#D1D5DB] transition-colors hover:bg-[#262A34] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <SourceLogo sourceId={source.id} size={44} />

          <div>
            <h1 className="text-2xl font-semibold text-white">{source.name}</h1>
            <p className="mt-0.5 font-mono text-xs text-[#9CA3AF]">
              {source.baseUrl.replace('https://', '')} · Independent Section
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCheckStatus}
            disabled={checkingStatus}
            className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] transition-colors hover:bg-[#262A34] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? 'animate-spin' : ''}`} aria-hidden="true" />
            Check Compatibility
          </button>
          <a
            href={source.baseUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpenExternal(source.baseUrl)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              isXVideos
                ? 'bg-[#DC2626] text-white hover:bg-[#EF4444]'
                : 'bg-[#E5A00D] text-[#0B0C0F] hover:bg-[#F5B01C]'
            }`}
          >
            Open Website
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Live Status Banner if checked */}
      {status && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#14161B] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#D1D5DB]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#E5A00D]" aria-hidden="true" />
            <span className="font-medium capitalize">{status.status.replace(/_/g, ' ')}</span>
            {status.httpStatus && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span className="font-mono tabular-nums text-[#9CA3AF]">HTTP {status.httpStatus}</span>
              </>
            )}
            <span aria-hidden="true" className="text-white/20">·</span>
            <span className="text-[#9CA3AF]">{status.message}</span>
          </div>
          <span className="font-mono text-[#6B7280] tabular-nums">{status.latencyMs} ms</span>
        </div>
      )}

      {/* Search + Categories + Sort + Layout Controls */}
      <div className="space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={`Search ${source.name}...`}
              aria-label={`Search ${source.name}`}
              className="w-full rounded-lg border border-white/12 bg-[#14161B] py-2.5 pr-10 pl-10 text-sm text-white placeholder-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
            />
            {queryInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <label htmlFor={`${source.id}-sort`} className="sr-only">
            Sort results
          </label>
          <div className="relative shrink-0">
            <select
              id={`${source.id}-sort`}
              value={sort}
              onChange={(e) => handleSortChange(e.target.value)}
              className="w-full appearance-none rounded-lg border border-white/12 bg-[#14161B] py-2.5 pr-9 pl-3.5 text-sm text-[#E5E7EB] sm:w-auto"
            >
              {source.sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
              aria-hidden="true"
            />
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#E5A00D] px-5 py-2.5 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
          >
            Search
          </button>
        </form>

        {sourceSearchHistory.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
            <span>Recent:</span>
            {sourceSearchHistory.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => {
                  setQueryInput(sh.query);
                  setActiveQuery(sh.query);
                  setPage(1);
                  void loadContent({ page: 1, category, sort, query: sh.query });
                }}
                className="text-[#9CA3AF] underline-offset-2 hover:text-white hover:underline"
              >
                {sh.query}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {source.categories.map((cat) => {
              const active = !activeQuery && category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? isXVideos
                        ? 'bg-[#DC2626]/20 text-[#FCA5A5]'
                        : 'bg-[#E5A00D]/20 text-[#FCD34D]'
                      : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#14161B] p-1">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              aria-label="Grid layout"
              aria-pressed={layout === 'grid'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                layout === 'grid' ? 'bg-[#262A34] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setLayout('feed')}
              aria-label="Feed layout"
              aria-pressed={layout === 'feed'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                layout === 'feed' ? 'bg-[#262A34] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              Feed
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div
          className={
            layout === 'grid'
              ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3'
              : 'space-y-4'
          }
          aria-busy="true"
          aria-label={`Loading ${source.name} content`}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <ContentCardSkeleton key={i} layout={layout} />
          ))}
        </div>
      ) : result && result.ok && result.items.length > 0 ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3AF]">
            <span>
              {activeQuery
                ? `Search results for "${activeQuery}"`
                : `${source.categories.find((c) => c.id === category)?.label || 'Feed'} listings`}
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{result.items.length} items</span>
              <span aria-hidden="true"> · </span>
              <span>Extracted via {result.diagnostics.method}</span>
              {result.diagnostics.cached && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>Cached</span>
                </>
              )}
            </span>
            <span className="font-mono tabular-nums text-[#6B7280]">
              {result.diagnostics.durationMs} ms
            </span>
          </div>

          <ContentRenderer
            items={result.items}
            layout={layout}
            onPlay={onOpenItem}
            onOpenExternal={(item) => onOpenExternal(item.originalPageUrl)}
          />

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-white/8 pt-5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => handlePageChange(page - 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#14161B] px-4 py-2 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-[#1C1F26] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </button>
            <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">Page {page}</span>
            <button
              type="button"
              disabled={!result.hasNextPage}
              onClick={() => handlePageChange(page + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#14161B] px-4 py-2 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-[#1C1F26] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : result?.error ? (
        <CompatibilityPanel
          sourceName={source.name}
          error={result.error}
          diagnostics={result.diagnostics}
          onRetry={() => void loadContent({ page, category, sort, query: activeQuery })}
          onOpenExternal={onOpenExternal}
        />
      ) : null}

      {/* Lower utility split: URL Metadata Inspector + Independent Session Panel */}
      <section className="grid grid-cols-1 gap-6 border-t border-white/8 pt-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-[#14161B] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Link2 className="h-4 w-4 text-[#E5A00D]" aria-hidden="true" />
            Inspect Authorized {source.name} URL
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF]">
            Paste a specific public HTTPS page URL from {source.allowedHosts[0]} to read JSON-LD and
            Open Graph metadata directly.
          </p>

          <form onSubmit={handleInspectUrl} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <label htmlFor={`${source.id}-inspect-url`} className="sr-only">
              Authorized {source.name} HTTPS URL
            </label>
            <input
              id={`${source.id}-inspect-url`}
              type="url"
              value={inspectUrl}
              onChange={(e) => setInspectUrl(e.target.value)}
              placeholder={`https://${source.allowedHosts[0]}/...`}
              className="flex-1 rounded-lg border border-white/12 bg-[#0B0C0F] px-3.5 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
            />
            <button
              type="submit"
              disabled={inspectLoading}
              className="rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#262A34] disabled:opacity-50 whitespace-nowrap"
            >
              {inspectLoading ? 'Reading…' : 'Inspect'}
            </button>
          </form>

          {inspectError && <p className="mt-2.5 text-xs text-[#F87171]">{inspectError}</p>}
        </div>

        <div className="rounded-2xl border border-white/8 bg-[#14161B] p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <UserCircle2 className="h-4 w-4 text-[#9CA3AF]" aria-hidden="true" />
              Isolated {source.name} Session
            </div>
            <span className="text-xs font-medium text-[#9CA3AF] capitalize">
              {session.status.replace('_', ' ')}
            </span>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF]">
            {session.note ||
              `Authentication happens strictly on ${source.name}. FrameVault never collects passwords or extracts session tokens.`}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenLogin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#1C1F26] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#262A34] whitespace-nowrap"
            >
              Open Login on {source.name}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleResetSession}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-transparent px-3.5 py-2 text-xs font-medium text-[#9CA3AF] transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Marker
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
