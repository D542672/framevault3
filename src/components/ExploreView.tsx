import { LayoutGrid, List, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ContentItem, ExtractionResult, FeedLayout, SourceDefinition } from '../types/content';
import { fetchSourceFeed } from '../utils/apiClient';
import { CompatibilityPanel } from './CompatibilityPanel';
import { ContentCardSkeleton, ContentRenderer } from './ContentRenderer';
import { SourceLogo } from './SourceLogo';

interface ExploreViewProps {
  sources: SourceDefinition[];
  defaultLayout: FeedLayout;
  timeoutMs: number;
  onOpenItem: (item: ContentItem) => void;
  onOpenExternal: (url: string) => void;
  onBrowseSource: (source: SourceDefinition) => void;
}

export function ExploreView({
  sources,
  defaultLayout,
  timeoutMs,
  onOpenItem,
  onOpenExternal,
  onBrowseSource,
}: ExploreViewProps) {
  const [layout, setLayout] = useState<FeedLayout>(defaultLayout);
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(false);
  const [results, setResults] = useState<ExtractionResult[]>([]);

  const loadCombined = useCallback(async () => {
    setLoading(true);
    try {
      const targetSources =
        sourceFilter === 'all' ? sources : sources.filter((s) => s.id === sourceFilter);
      const responses = await Promise.all(
        targetSources.map((s) =>
          fetchSourceFeed({ sourceId: s.id, page: 1, timeoutMs }).catch(
            (): ExtractionResult => ({
              ok: false,
              sourceId: s.id,
              sourceName: s.name,
              items: [],
              page: 1,
              hasNextPage: false,
              error: {
                code: 'NETWORK_ERROR',
                title: `Could not reach ${s.name}`,
                message: 'Adapter request failed.',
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
  }, [sources, sourceFilter, timeoutMs]);

  useEffect(() => {
    void loadCombined();
  }, [loadCombined]);

  const combinedItems = results.flatMap((r) => (r.ok ? r.items : []));
  const failedResults = results.filter((r) => !r.ok && r.error);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Explore Combined Feed</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#9CA3AF]">
            Sources stay separate everywhere else in the app. Use this view when you explicitly want
            to inspect combined feed output across registered adapters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCombined()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#14161B] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1C1F26] disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh Sources
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#14161B] p-1">
          <button
            type="button"
            onClick={() => setSourceFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              sourceFilter === 'all' ? 'bg-[#262A34] text-white' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            All Sources
          </button>
          {sources.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSourceFilter(s.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                sourceFilter === s.id ? 'bg-[#262A34] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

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
      ) : (
        <div className="space-y-6">
          {combinedItems.length > 0 && (
            <ContentRenderer
              items={combinedItems}
              layout={layout}
              onPlay={onOpenItem}
              onOpenExternal={(item) => onOpenExternal(item.originalPageUrl)}
            />
          )}

          {failedResults.length > 0 && (
            <div className="space-y-4">
              {failedResults.map((res) => (
                <CompatibilityPanel
                  key={res.sourceId}
                  sourceName={res.sourceName}
                  error={res.error!}
                  diagnostics={res.diagnostics}
                  onRetry={() => void loadCombined()}
                  onOpenExternal={onOpenExternal}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Extensible Adapter Registry */}
      <section className="border-t border-white/8 pt-6">
        <h2 className="text-lg font-semibold text-white">Registered Extraction Adapters</h2>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Additional websites can plug into <code className="font-mono text-xs text-[#E5E7EB]">AdapterRegistry</code> using the shared <code className="font-mono text-xs text-[#E5E7EB]">WebsiteAdapter</code> interface without modifying frontend components.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {sources.map((source) => (
            <div
              key={source.id}
              className="flex items-start justify-between gap-4 rounded-2xl border border-white/8 bg-[#14161B] p-5"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <SourceLogo sourceId={source.id} size={40} />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white">{source.name}</h3>
                  <p className="mt-0.5 font-mono text-xs text-[#6B7280] truncate">
                    {source.allowedHosts.join(', ')}
                  </p>
                  <p className="mt-2 text-xs text-[#9CA3AF]">
                    Methods: {source.supportedMethods.join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onBrowseSource(source)}
                className="rounded-lg border border-white/12 bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#262A34] whitespace-nowrap"
              >
                Open
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
