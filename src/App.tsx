import {
  Compass,
  Download,
  History,
  Home,
  Search,
  Settings,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AgeGateModal } from './components/AgeGateModal';
import { DownloadsView } from './components/DownloadsView';
import { ExploreView } from './components/ExploreView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { SearchView } from './components/SearchView';
import { SettingsView } from './components/SettingsView';
import { BrandMark } from './components/SourceLogo';
import { SourceBrowserView } from './components/SourceBrowserView';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import type {
  AppSettings,
  AppView,
  ContentItem,
  DownloadItem,
  HistoryEntry,
  RecentSourceEntry,
  SearchHistoryEntry,
  SourceDefinition,
  SourceId,
  SourceSessionState,
} from './types/content';
import { fetchSources } from './utils/apiClient';
import {
  cancelDownload,
  clearFinishedDownloads,
  enqueueDownload,
  markDownloadCompleted,
  markDownloadFailed,
  pauseDownload,
  removeDownload,
  resumeDownload,
  updateDownloadProgress,
} from './utils/downloadStore';
import {
  appendHistoryEntry,
  appendRecentSource,
  appendSearchHistory,
  clearAllLocalData,
  DEFAULT_SETTINGS,
  loadDownloads,
  loadHistory,
  loadRecentSources,
  loadSearchHistory,
  loadSessions,
  loadSettings,
  saveDownloads,
  saveHistory,
  saveRecentSources,
  saveSearchHistory,
  saveSessions,
  saveSettings,
} from './utils/storage';

const FALLBACK_SOURCES: SourceDefinition[] = [
  {
    id: 'pornhub',
    name: 'Pornhub',
    tagline: 'Independent video catalog adapter with HTML, JSON-LD, and Open Graph metadata extraction.',
    baseUrl: 'https://www.pornhub.com',
    loginUrl: 'https://www.pornhub.com/login',
    allowedHosts: ['www.pornhub.com', 'pornhub.com'],
    accentColor: '#F59E0B',
    supportedMethods: ['http-html', 'json-ld', 'open-graph', 'browser-fallback'],
    capabilities: {
      search: true,
      categories: true,
      pagination: true,
      sorting: true,
      directPlayback: 'external-only',
      downloads: 'authorized-only',
      loginFallback: true,
    },
    categories: [
      { id: 'featured', label: 'Featured', path: '/video' },
      { id: 'most-viewed', label: 'Most Viewed', path: '/video?o=mv' },
      { id: 'top-rated', label: 'Top Rated', path: '/video?o=tr' },
      { id: 'newest', label: 'Newest', path: '/video?o=cm' },
      { id: 'longest', label: 'Longest', path: '/video?o=lg' },
    ],
    sortOptions: [
      { id: 'mr', label: 'Most Recent' },
      { id: 'mv', label: 'Most Viewed' },
      { id: 'tr', label: 'Top Rated' },
      { id: 'lg', label: 'Longest' },
    ],
  },
  {
    id: 'xvideos',
    name: 'XVideos',
    tagline: 'Independent video catalog adapter with dedicated XVideos HTML card and metadata parsing.',
    baseUrl: 'https://www.xvideos.com',
    loginUrl: 'https://www.xvideos.com/account',
    allowedHosts: ['www.xvideos.com', 'xvideos.com'],
    accentColor: '#DC2626',
    supportedMethods: ['http-html', 'json-ld', 'open-graph', 'browser-fallback'],
    capabilities: {
      search: true,
      categories: true,
      pagination: true,
      sorting: true,
      directPlayback: 'external-only',
      downloads: 'authorized-only',
      loginFallback: true,
    },
    categories: [
      { id: 'best', label: 'Best', path: '/best' },
      { id: 'home', label: 'New Releases', path: '/' },
      { id: 'verified', label: 'Verified', path: '/verified/videos' },
      { id: 'lang-en', label: 'English', path: '/lang/english' },
      { id: 'tags', label: 'Popular Tags', path: '/tags' },
    ],
    sortOptions: [
      { id: 'relevance', label: 'Relevance' },
      { id: 'uploaddate', label: 'Upload Date' },
      { id: 'rating', label: 'Rating' },
      { id: 'length', label: 'Duration' },
    ],
  },
];

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sources, setSources] = useState<SourceDefinition[]>(FALLBACK_SOURCES);
  const [view, setView] = useState<AppView>('home');
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>(() => loadSearchHistory());
  const [recentSources, setRecentSources] = useState<RecentSourceEntry[]>(() => loadRecentSources());
  const [downloads, setDownloads] = useState<DownloadItem[]>(() => loadDownloads());
  const [sessions, setSessions] = useState<Record<string, SourceSessionState>>(() => loadSessions());
  const [activeItem, setActiveItem] = useState<ContentItem | null>(null);
  const [pendingSearch, setPendingSearch] = useState<{
    query: string;
    target: 'combined' | 'pornhub' | 'xvideos';
  }>({ query: '', target: 'combined' });

  const abortControllers = useRef<Map<string, AbortController>>(new Map());

  useEffect(() => {
    let active = true;
    fetchSources()
      .then((list) => {
        if (active && list.length > 0) {
          setSources(list);
        }
      })
      .catch(() => {
        // Keep static source definitions if API metadata is briefly unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const recordRecentSource = useCallback(
    (sourceId: SourceId, sourceName: string, action: 'browsed' | 'opened') => {
      setRecentSources((prev) => {
        const next = appendRecentSource(prev, sourceId, sourceName, action);
        saveRecentSources(next);
        return next;
      });
    },
    [],
  );

  const handleOpenItem = useCallback(
    (item: ContentItem) => {
      setActiveItem(item);
      if (settings.saveLocalHistory) {
        setHistory((prev) => {
          const next = appendHistoryEntry(prev, item);
          saveHistory(next);
          return next;
        });
      }
    },
    [settings.saveLocalHistory],
  );

  const handleRecordSearch = useCallback((target: SourceId | 'combined', query: string) => {
    setSearchHistory((prev) => {
      const next = appendSearchHistory(prev, target, query);
      saveSearchHistory(next);
      return next;
    });
  }, []);

  const handleBrowseSource = useCallback(
    (source: SourceDefinition) => {
      recordRecentSource(source.id, source.name, 'browsed');
      setView(source.id === 'xvideos' ? 'xvideos' : 'pornhub');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [recordRecentSource],
  );

  const handleOpenSourceExternal = useCallback(
    (source: SourceDefinition) => {
      recordRecentSource(source.id, source.name, 'opened');
    },
    [recordRecentSource],
  );

  const handleGlobalSearch = useCallback(
    (query: string, target: 'combined' | 'pornhub' | 'xvideos') => {
      setPendingSearch({ query, target });
      setView('search');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const handleUpdateSession = useCallback((nextState: SourceSessionState) => {
    setSessions((prev) => {
      const updated = { ...prev, [nextState.sourceId]: nextState };
      saveSessions(updated);
      return updated;
    });
  }, []);

  const updateDownloadsQueue = useCallback((updater: (prev: DownloadItem[]) => DownloadItem[]) => {
    setDownloads((prev) => {
      const next = updater(prev);
      saveDownloads(next);
      return next;
    });
  }, []);

  const handleEnqueueManual = useCallback(
    (input: {
      title: string;
      sourceWebsite: SourceId;
      sourceName: string;
      mediaUrl: string;
      originalPageUrl: string;
    }) => {
      updateDownloadsQueue((prev) => enqueueDownload(prev, input));
    },
    [updateDownloadsQueue],
  );

  const handleEnqueueFromItem = useCallback(
    (item: ContentItem) => {
      if (!item.authorizedPlaybackUrl) return;
      updateDownloadsQueue((prev) =>
        enqueueDownload(prev, {
          title: item.title,
          sourceWebsite: item.sourceWebsite,
          sourceName: item.sourceName,
          mediaUrl: item.authorizedPlaybackUrl!,
          originalPageUrl: item.originalPageUrl,
        }),
      );
      setActiveItem(null);
      setView('downloads');
    },
    [updateDownloadsQueue],
  );

  const handleStartDownload = useCallback(
    async (id: string) => {
      const item = downloads.find((d) => d.id === id);
      if (!item) return;

      const controller = new AbortController();
      abortControllers.current.set(id, controller);
      updateDownloadsQueue((prev) => updateDownloadProgress(prev, id, 0, item.totalBytes));

      try {
        const res = await fetch(item.mediaUrl, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: Source declined direct download.`);
        }
        const totalBytes = Number(res.headers.get('content-length') || 0) || null;
        const reader = res.body?.getReader();
        if (!reader) {
          throw new Error('Browser cannot stream this response directly.');
        }

        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            updateDownloadsQueue((prev) =>
              updateDownloadProgress(prev, id, received, totalBytes),
            );
          }
        }

        const blob = new Blob(chunks);
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = item.title.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'media-download';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);

        updateDownloadsQueue((prev) => markDownloadCompleted(prev, id, received));
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        updateDownloadsQueue((prev) =>
          markDownloadFailed(
            prev,
            id,
            'Cross-origin restrictions blocked in-app download streaming. Use the Direct link to download in your browser.',
          ),
        );
      } finally {
        abortControllers.current.delete(id);
      }
    },
    [downloads, updateDownloadsQueue],
  );

  const handlePauseDownload = useCallback(
    (id: string) => {
      abortControllers.current.get(id)?.abort();
      abortControllers.current.delete(id);
      updateDownloadsQueue((prev) => pauseDownload(prev, id));
    },
    [updateDownloadsQueue],
  );

  const handleCancelDownload = useCallback(
    (id: string) => {
      abortControllers.current.get(id)?.abort();
      abortControllers.current.delete(id);
      updateDownloadsQueue((prev) => cancelDownload(prev, id));
    },
    [updateDownloadsQueue],
  );

  const handleClearAllData = useCallback(() => {
    clearAllLocalData();
    setHistory([]);
    setSearchHistory([]);
    setRecentSources([]);
    setDownloads([]);
    setSessions({});
    setSettings({ ...DEFAULT_SETTINGS, ageVerified: true, ageVerifiedAt: new Date().toISOString() });
    saveSettings({ ...DEFAULT_SETTINGS, ageVerified: true, ageVerifiedAt: new Date().toISOString() });
  }, []);

  const getSessionFor = (source: SourceDefinition): SourceSessionState => {
    return (
      sessions[source.id] || {
        sourceId: source.id,
        status: 'guest',
        lastOpenedAt: null,
        note: `Authentication stays isolated on ${source.name}. FrameVault never stores passwords or session cookies.`,
      }
    );
  };

  const activeSource =
    view === 'pornhub'
      ? sources.find((s) => s.id === 'pornhub')
      : view === 'xvideos'
        ? sources.find((s) => s.id === 'xvideos')
        : undefined;

  return (
    <div className="min-h-screen bg-[#0B0C0F] text-[#F3F4F6]">
      {!settings.ageVerified && (
        <AgeGateModal
          onConfirm={() =>
            updateSettings({
              ageVerified: true,
              ageVerifiedAt: new Date().toISOString(),
            })
          }
        />
      )}

      {/* Top Navigation Bar (3-zone contract, <=56px mobile height) */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0B0C0F]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 md:h-16 md:px-6">
          <button
            type="button"
            onClick={() => setView('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BrandMark size={28} />
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              FrameVault
            </span>
          </button>

          <nav
            className="hidden items-center gap-6 md:flex"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const active = view === id || (id === 'home' && (view === 'pornhub' || view === 'xvideos'));
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#E5A00D] text-white'
                      : 'border-transparent text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setView('history')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] transition-colors hover:bg-[#1C1F26] whitespace-nowrap shrink-0"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            History
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-24 md:px-6 md:pt-8 md:pb-12">
        {view === 'home' && (
          <HomeView
            sources={sources}
            recentSources={recentSources}
            history={history}
            downloadsCount={downloads.length}
            onNavigate={setView}
            onBrowseSource={handleBrowseSource}
            onOpenSourceExternal={handleOpenSourceExternal}
            onGlobalSearch={handleGlobalSearch}
            onOpenItem={handleOpenItem}
          />
        )}

        {activeSource && (
          <SourceBrowserView
            source={activeSource}
            defaultLayout={settings.defaultLayout}
            timeoutMs={settings.extractionTimeoutMs}
            searchHistory={searchHistory}
            session={getSessionFor(activeSource)}
            onBackHome={() => setView('home')}
            onOpenItem={handleOpenItem}
            onRecordSearch={handleRecordSearch}
            onOpenExternal={(url) => {
              if (url.startsWith(activeSource.baseUrl)) {
                recordRecentSource(activeSource.id, activeSource.name, 'opened');
              }
            }}
            onUpdateSession={handleUpdateSession}
          />
        )}

        {view === 'explore' && (
          <ExploreView
            sources={sources}
            defaultLayout={settings.defaultLayout}
            timeoutMs={settings.extractionTimeoutMs}
            onOpenItem={handleOpenItem}
            onOpenExternal={() => {}}
            onBrowseSource={handleBrowseSource}
          />
        )}

        {view === 'search' && (
          <SearchView
            sources={sources}
            defaultLayout={settings.defaultLayout}
            timeoutMs={settings.extractionTimeoutMs}
            initialQuery={pendingSearch.query}
            initialTarget={pendingSearch.target}
            searchHistory={searchHistory}
            onRecordSearch={handleRecordSearch}
            onClearSearchHistory={() => {
              setSearchHistory([]);
              saveSearchHistory([]);
            }}
            onRemoveSearchEntry={(id) => {
              setSearchHistory((prev) => {
                const next = prev.filter((e) => e.id !== id);
                saveSearchHistory(next);
                return next;
              });
            }}
            onOpenItem={handleOpenItem}
            onOpenExternal={() => {}}
          />
        )}

        {view === 'downloads' && (
          <DownloadsView
            downloads={downloads}
            onEnqueueManual={handleEnqueueManual}
            onStartDownload={(id) => void handleStartDownload(id)}
            onPause={handlePauseDownload}
            onResume={(id) => updateDownloadsQueue((prev) => resumeDownload(prev, id))}
            onCancel={handleCancelDownload}
            onRemove={(id) => {
              abortControllers.current.get(id)?.abort();
              abortControllers.current.delete(id);
              updateDownloadsQueue((prev) => removeDownload(prev, id));
            }}
            onClearFinished={() => updateDownloadsQueue((prev) => clearFinishedDownloads(prev))}
          />
        )}

        {view === 'history' && (
          <HistoryView
            history={history}
            searchHistory={searchHistory}
            onOpenItem={handleOpenItem}
            onRemoveHistoryEntry={(id) => {
              setHistory((prev) => {
                const next = prev.filter((e) => e.id !== id);
                saveHistory(next);
                return next;
              });
            }}
            onClearHistory={() => {
              setHistory([]);
              saveHistory([]);
            }}
            onRunSearch={(target, query) => {
              setPendingSearch({ target, query });
              setView('search');
            }}
            onRemoveSearchEntry={(id) => {
              setSearchHistory((prev) => {
                const next = prev.filter((e) => e.id !== id);
                saveSearchHistory(next);
                return next;
              });
            }}
            onClearSearchHistory={() => {
              setSearchHistory([]);
              saveSearchHistory([]);
            }}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            onClearAllData={handleClearAllData}
            onLockAgeGate={() =>
              updateSettings({ ageVerified: false, ageVerifiedAt: null })
            }
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (60px height; combined with 56px header = 116px <= 15% of 844px) */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-white/10 bg-[#0B0C0F]/95 backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid h-[60px] grid-cols-5 items-center">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id || (id === 'home' && (view === 'pornhub' || view === 'xvideos'));
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#E5A00D]' : 'text-[#9CA3AF]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] font-medium leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Video Player Modal */}
      {activeItem && (
        <VideoPlayerModal
          item={activeItem}
          defaultPlaybackSpeed={settings.defaultPlaybackSpeed}
          defaultVolume={settings.defaultVolume}
          autoResume={settings.autoResumePlayback}
          onClose={() => setActiveItem(null)}
          onEnqueueDownload={handleEnqueueFromItem}
        />
      )}
    </div>
  );
}
