# FrameVault — Universal Video Site Scraper & Content Browser

FrameVault is a modular, database-free universal video website extraction engine and dark-themed content browser with independent **Pornhub** and **XVideos** adapters.

> **Platform Note:** This environment builds and hosts full-stack web applications (React + Vite + Express/TypeScript) rather than native Android APK packages. The architecture mirrors the requested modular adapter, unified `ContentItem` model, isolated session controls, download manager, and player fallback design cleanly for the web.

## Features

- **18+ Age Verification Gate**: Blocks initial access until the user confirms adult age, with a re-lock control in Settings.
- **Independent Source Workspaces**: Dedicated **Pornhub** (`www.pornhub.com`) and **XVideos** (`www.xvideos.com`) cards on the Home screen opening completely separate sections with their own categories, search bars, search history, sorting, pagination, layout toggles, URL inspectors, and session markers.
- **Modular Extraction Engine (`server/extraction/`)**:
  - `WebsiteAdapter` common interface and extensible `AdapterRegistry` (`registry.ts`)
  - `PornhubAdapter` and `XVideosAdapter` with separate HTML card selectors, JSON-LD `VideoObject` parsing, and Open Graph metadata extraction
  - Safe script-free HTML parsing using `cheerio` (no execution of untrusted website scripts)
  - Strict HTTPS-only URL guard, hostname allowlists, per-hop redirect validation, DNS public-IP checks, request timeouts, and 2 MB body caps
  - Non-bypass access-gate detection (`AGE_GATE_REQUIRED`, `CAPTCHA_REQUIRED`, `LOGIN_REQUIRED`, `GEO_RESTRICTED`, `RATE_LIMITED`, `ACCESS_DENIED`) returning honest compatibility panels with direct links to the original website — **zero fabricated results**
- **Unified Content Renderer**: Displays `video`, `short`, `reel`, `image`, `text`, and `mixed` content items across **Grid** and **Feed** layouts with resilient image fallbacks.
- **Playback & Fallback**: Integrated HTML5 video player (play/pause, seek, volume, mute, 0.5x–2x speed, fullscreen, Picture-in-Picture, resume playback, keyboard shortcuts) for directly playable authorized streams, plus a clear fallback panel linking to the original website player when streams are protected.
- **Download Manager**: Queue, progress tracking (streaming fetch when cross-origin allows), pause, resume, cancel, retry, remove, clear finished, direct link fallback, and local history.
- **Zero External Database**: Temporary extraction results live in a bounded in-memory LRU TTL cache (`server/extraction/cache.ts`). Basic preferences and optional local history use `localStorage`. No passwords, cookies, or auth tokens are collected or stored.

## Folder Structure

```
server.ts                               # Express server entry (API + Vite middleware)
server/
  routes/api.ts                         # REST API routes (/api/sources, feed, search, item, status)
  extraction/
    types.ts                            # Shared ContentItem, WebsiteAdapter & error types
    urlGuard.ts                         # HTTPS, allowlist, and private-IP/DNS validation
    htmlParser.ts                       # Safe cheerio HTML, JSON-LD, and Open Graph parser
    httpClient.ts                       # Safe fetch client with redirect checks & gate detection
    cache.ts                            # Bounded in-memory TTL cache (no database)
    registry.ts                         # Extensible AdapterRegistry
    adapters/
      pornhubAdapter.ts                 # Independent Pornhub adapter
      xvideosAdapter.ts                 # Independent XVideos adapter
src/
  App.tsx                               # Navigation shell & state coordinator
  types/content.ts                      # Frontend mirror of ContentItem & UI types
  utils/
    apiClient.ts                        # Typed frontend API client
    downloadStore.ts                    # Pure download queue reducer helpers
    format.ts                           # Duration, bytes, time, and URL helpers
    storage.ts                          # Local preference & history persistence
  components/
    AgeGateModal.tsx                    # 18+ confirmation dialog
    CompatibilityPanel.tsx              # Honest error/fallback panel
    ContentRenderer.tsx                 # Unified Grid/Feed renderer
    DownloadsView.tsx                   # Integrated download manager
    ExploreView.tsx                     # Explicit opt-in combined feed & registry view
    HistoryView.tsx                     # Local browsing & search history
    HomeView.tsx                        # Hero, global search, independent source cards
    SearchView.tsx                      # Independent or parallel search
    SettingsView.tsx                    # Playback, layout, timeout & privacy settings
    SourceBrowserView.tsx               # Per-source browsing workspace
    SourceLogo.tsx                      # Custom geometric brand marks
    VideoPlayerModal.tsx                # Native video player & original-site fallback
```

## Setup & Scripts

```bash
npm install
npm run dev      # Runs Express + Vite dev server on http://localhost:3000
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production Vite build
npm start        # Runs Express server via tsx
```

## Unit Tests

Run all pure-logic tests with Node's built-in test runner via `tsx`:

```bash
npx --yes tsx --test server/extraction/urlGuard.test.ts server/extraction/htmlParser.test.ts src/utils/downloadStore.test.ts src/utils/format.test.ts
```

## Extending With New Website Adapters

1. Create `server/extraction/adapters/mySiteAdapter.ts` implementing `WebsiteAdapter` from `server/extraction/types.ts`.
2. Define its `baseUrl`, `allowedHosts`, `categories`, and `sortOptions`.
3. Register it in `server/extraction/registry.ts` with `adapterRegistry.register(new MySiteAdapter())`.

## Limitations

- Automated HTTP/HTML extraction can be restricted by source websites that serve age-verification walls, JavaScript bot challenges (CAPTCHAs), geo-restrictions, or HTTP 403/429 responses. FrameVault does not bypass these controls and falls back to opening the original website directly.
- Direct in-app playback and streaming downloads only apply to non-DRM, directly accessible HTTPS media streams.
