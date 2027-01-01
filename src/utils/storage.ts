import type {
  AppSettings,
  ContentItem,
  DownloadItem,
  HistoryEntry,
  RecentSourceEntry,
  SearchHistoryEntry,
  SourceId,
  SourceSessionState,
} from '../types/content';

const KEYS = {
  settings: 'framevault.settings.v1',
  history: 'framevault.history.v1',
  searchHistory: 'framevault.searchHistory.v1',
  recentSources: 'framevault.recentSources.v1',
  downloads: 'framevault.downloads.v1',
  sessions: 'framevault.sessions.v1',
  playbackPositions: 'framevault.positions.v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  ageVerified: false,
  ageVerifiedAt: null,
  defaultLayout: 'grid',
  defaultPlaybackSpeed: 1,
  autoResumePlayback: true,
  saveLocalHistory: true,
  extractionTimeoutMs: 10000,
  defaultVolume: 0.85,
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function loadSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...readJson<Partial<AppSettings>>(KEYS.settings, {}) };
}

export function saveSettings(settings: AppSettings): void {
  writeJson(KEYS.settings, settings);
}

export function loadHistory(): HistoryEntry[] {
  return readJson<HistoryEntry[]>(KEYS.history, []);
}

export function saveHistory(entries: HistoryEntry[]): void {
  writeJson(KEYS.history, entries.slice(0, 60));
}

export function appendHistoryEntry(
  entries: HistoryEntry[],
  item: ContentItem,
  lastPositionSec?: number,
): HistoryEntry[] {
  const now = new Date().toISOString();
  const filtered = entries.filter((e) => e.item.id !== item.id);
  return [{ id: `hist-${item.id}`, item, viewedAt: now, lastPositionSec }, ...filtered].slice(0, 60);
}

export function loadSearchHistory(): SearchHistoryEntry[] {
  return readJson<SearchHistoryEntry[]>(KEYS.searchHistory, []);
}

export function saveSearchHistory(entries: SearchHistoryEntry[]): void {
  writeJson(KEYS.searchHistory, entries.slice(0, 40));
}

export function appendSearchHistory(
  entries: SearchHistoryEntry[],
  sourceWebsite: SourceId | 'combined',
  query: string,
): SearchHistoryEntry[] {
  const clean = query.trim();
  if (!clean) return entries;
  const filtered = entries.filter(
    (e) => !(e.sourceWebsite === sourceWebsite && e.query.toLowerCase() === clean.toLowerCase()),
  );
  return [
    {
      id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceWebsite,
      query: clean,
      searchedAt: new Date().toISOString(),
    },
    ...filtered,
  ].slice(0, 40);
}

export function loadRecentSources(): RecentSourceEntry[] {
  return readJson<RecentSourceEntry[]>(KEYS.recentSources, []);
}

export function saveRecentSources(entries: RecentSourceEntry[]): void {
  writeJson(KEYS.recentSources, entries.slice(0, 12));
}

export function appendRecentSource(
  entries: RecentSourceEntry[],
  sourceId: SourceId,
  sourceName: string,
  action: 'browsed' | 'opened',
): RecentSourceEntry[] {
  const filtered = entries.filter((e) => e.sourceId !== sourceId);
  return [
    { sourceId, sourceName, action, openedAt: new Date().toISOString() },
    ...filtered,
  ].slice(0, 12);
}

export function loadDownloads(): DownloadItem[] {
  return readJson<DownloadItem[]>(KEYS.downloads, []);
}

export function saveDownloads(entries: DownloadItem[]): void {
  writeJson(KEYS.downloads, entries.slice(0, 50));
}

export function loadSessions(): Record<string, SourceSessionState> {
  return readJson<Record<string, SourceSessionState>>(KEYS.sessions, {});
}

export function saveSessions(sessions: Record<string, SourceSessionState>): void {
  writeJson(KEYS.sessions, sessions);
}

export function loadPlaybackPositions(): Record<string, number> {
  return readJson<Record<string, number>>(KEYS.playbackPositions, {});
}

export function savePlaybackPosition(itemId: string, positionSec: number): void {
  const current = loadPlaybackPositions();
  if (positionSec <= 2) {
    delete current[itemId];
  } else {
    current[itemId] = Math.floor(positionSec);
  }
  writeJson(KEYS.playbackPositions, current);
}

export function clearAllLocalData(): void {
  if (typeof window === 'undefined') return;
  Object.values(KEYS).forEach((key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  });
}
