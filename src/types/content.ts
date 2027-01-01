export type SourceId = 'pornhub' | 'xvideos' | (string & {});

export type ContentType = 'video' | 'short' | 'reel' | 'image' | 'text' | 'mixed';

export type FeedLayout = 'grid' | 'feed';

export type AppView =
  | 'home'
  | 'pornhub'
  | 'xvideos'
  | 'explore'
  | 'search'
  | 'downloads'
  | 'history'
  | 'settings';

export interface ContentItem {
  id: string;
  sourceWebsite: SourceId;
  sourceName: string;
  contentType: ContentType;
  title: string;
  description: string;
  thumbnailUrl: string;
  duration: number | null;
  durationLabel: string;
  originalPageUrl: string;
  authorizedPlaybackUrl: string | null;
  embedUrl?: string | null;
  playbackKind: 'native' | 'embed' | 'external' | 'none';
  tags: string[];
  category: string;
  publishedDate: string | null;
  author?: string;
  viewsLabel?: string;
}

export type ExtractionErrorCode =
  | 'WEBSITE_UNAVAILABLE'
  | 'CONNECTION_TIMEOUT'
  | 'UNSUPPORTED_PAGE'
  | 'STRUCTURE_CHANGED'
  | 'LOGIN_REQUIRED'
  | 'SESSION_EXPIRED'
  | 'AGE_GATE_REQUIRED'
  | 'CAPTCHA_REQUIRED'
  | 'GEO_RESTRICTED'
  | 'EMPTY_RESULTS'
  | 'RATE_LIMITED'
  | 'ACCESS_DENIED'
  | 'INVALID_URL'
  | 'NETWORK_ERROR';

export interface ExtractionError {
  code: ExtractionErrorCode;
  title: string;
  message: string;
  httpStatus?: number;
  targetUrl: string;
  methodAttempted: 'html' | 'json-ld' | 'open-graph' | 'combined';
  retryable: boolean;
  requiresBrowserFallback: boolean;
}

export interface ExtractionDiagnostics {
  method: 'html' | 'json-ld' | 'open-graph' | 'combined' | 'none';
  durationMs: number;
  httpStatus?: number;
  targetUrl: string;
  cached: boolean;
  note?: string;
}

export interface ExtractionResult {
  ok: boolean;
  sourceId: SourceId;
  sourceName: string;
  items: ContentItem[];
  page: number;
  hasNextPage: boolean;
  totalEstimated?: number;
  error?: ExtractionError;
  diagnostics: ExtractionDiagnostics;
}

export interface DetailExtractionResult {
  ok: boolean;
  sourceId: SourceId;
  item?: ContentItem;
  error?: ExtractionError;
  diagnostics: ExtractionDiagnostics;
}

export interface SourceStatusResult {
  sourceId: SourceId;
  sourceName: string;
  reachable: boolean;
  status: 'compatible' | 'age_gate' | 'captcha' | 'access_denied' | 'rate_limited' | 'timeout' | 'unavailable';
  httpStatus?: number;
  message: string;
  checkedAt: string;
  latencyMs: number;
  originalUrl: string;
}

export interface CategoryOption {
  id: string;
  label: string;
  path: string;
}

export interface SortOption {
  id: string;
  label: string;
}

export interface SourceDefinition {
  id: SourceId;
  name: string;
  tagline: string;
  baseUrl: string;
  loginUrl: string;
  allowedHosts: string[];
  accentColor: string;
  supportedMethods: Array<'http-html' | 'json-ld' | 'open-graph' | 'browser-fallback'>;
  capabilities: {
    search: boolean;
    categories: boolean;
    pagination: boolean;
    sorting: boolean;
    directPlayback: 'conditional' | 'external-only';
    downloads: 'authorized-only' | 'disabled';
    loginFallback: boolean;
  };
  categories: CategoryOption[];
  sortOptions: SortOption[];
}

export type DownloadStatus = 'queued' | 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface DownloadItem {
  id: string;
  title: string;
  sourceWebsite: SourceId;
  sourceName: string;
  mediaUrl: string;
  originalPageUrl: string;
  status: DownloadStatus;
  progress: number; // 0..100
  downloadedBytes: number;
  totalBytes: number | null;
  storageLocation: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  item: ContentItem;
  viewedAt: string;
  lastPositionSec?: number;
}

export interface SearchHistoryEntry {
  id: string;
  sourceWebsite: SourceId | 'combined';
  query: string;
  searchedAt: string;
}

export interface RecentSourceEntry {
  sourceId: SourceId;
  sourceName: string;
  action: 'browsed' | 'opened';
  openedAt: string;
}

export interface SourceSessionState {
  sourceId: SourceId;
  status: 'guest' | 'external_opened' | 'expired';
  lastOpenedAt: string | null;
  note: string;
}

export interface AppSettings {
  ageVerified: boolean;
  ageVerifiedAt: string | null;
  defaultLayout: FeedLayout;
  defaultPlaybackSpeed: number;
  autoResumePlayback: boolean;
  saveLocalHistory: boolean;
  extractionTimeoutMs: number;
  defaultVolume: number;
}
