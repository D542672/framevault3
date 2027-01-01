import { Download, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import type { AppSettings, FeedLayout } from '../types/content';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearAllData: () => void;
  onLockAgeGate: () => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onClearAllData,
  onLockAgeGate,
}: SettingsViewProps) {
  return (
    <div className="space-y-8">
      <div className="border-b border-white/8 pb-6">
        <h1 className="text-2xl font-semibold text-white">Settings</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Manage local playback, layout, extraction timeout, and privacy controls. No external
          database or account is required.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Display & Playback */}
        <section className="space-y-5 rounded-2xl border border-white/8 bg-[#14161B] p-6">
          <h2 className="text-base font-semibold text-white">Display &amp; Playback</h2>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#E5E7EB]">Default feed layout</p>
              <p className="text-xs text-[#6B7280]">Applied when opening a website section</p>
            </div>
            <select
              aria-label="Default feed layout"
              value={settings.defaultLayout}
              onChange={(e) => onUpdateSettings({ defaultLayout: e.target.value as FeedLayout })}
              className="rounded-lg border border-white/12 bg-[#0B0C0F] px-3 py-2 text-sm text-white"
            >
              <option value="grid">Grid</option>
              <option value="feed">Feed</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-white/8 pt-4">
            <div>
              <p className="text-sm font-medium text-[#E5E7EB]">Default playback speed</p>
              <p className="text-xs text-[#6B7280]">Used for natively playable video streams</p>
            </div>
            <select
              aria-label="Default playback speed"
              value={settings.defaultPlaybackSpeed}
              onChange={(e) => onUpdateSettings({ defaultPlaybackSpeed: Number(e.target.value) })}
              className="rounded-lg border border-white/12 bg-[#0B0C0F] px-3 py-2 font-mono text-sm text-white"
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => (
                <option key={speed} value={speed}>
                  {speed}x
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/8 pt-4">
            <div>
              <p className="text-sm font-medium text-[#E5E7EB]">Auto-resume playback</p>
              <p className="text-xs text-[#6B7280]">Jump back to saved timestamp automatically</p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoResumePlayback}
              onChange={(e) => onUpdateSettings({ autoResumePlayback: e.target.checked })}
              className="h-4 w-4 accent-[#E5A00D]"
            />
          </label>
        </section>

        {/* Extraction & Privacy */}
        <section className="space-y-5 rounded-2xl border border-white/8 bg-[#14161B] p-6">
          <h2 className="text-base font-semibold text-white">Extraction &amp; Privacy</h2>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#E5E7EB]">Request timeout</p>
              <p className="text-xs text-[#6B7280]">Maximum wait per adapter request</p>
            </div>
            <select
              aria-label="Extraction timeout"
              value={settings.extractionTimeoutMs}
              onChange={(e) => onUpdateSettings({ extractionTimeoutMs: Number(e.target.value) })}
              className="rounded-lg border border-white/12 bg-[#0B0C0F] px-3 py-2 font-mono text-sm text-white"
            >
              <option value={5000}>5s</option>
              <option value={10000}>10s</option>
              <option value={15000}>15s</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/8 pt-4">
            <div>
              <p className="text-sm font-medium text-[#E5E7EB]">Save local browsing history</p>
              <p className="text-xs text-[#6B7280]">Stored only in local browser preferences</p>
            </div>
            <input
              type="checkbox"
              checked={settings.saveLocalHistory}
              onChange={(e) => onUpdateSettings({ saveLocalHistory: e.target.checked })}
              className="h-4 w-4 accent-[#E5A00D]"
            />
          </label>

          <div className="flex flex-wrap items-center gap-3 border-t border-white/8 pt-4">
            <button
              type="button"
              onClick={onLockAgeGate}
              className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2 text-xs font-medium text-white hover:bg-[#262A34]"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Re-lock 18+ Gate
            </button>

            <button
              type="button"
              onClick={onClearAllData}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-4 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#DC2626]/20"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Local Data
            </button>
          </div>
        </section>
      </div>

      {/* Security & Architecture Notes */}
      <section className="rounded-2xl border border-white/8 bg-[#14161B] p-6">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <ShieldCheck className="h-5 w-5 text-[#E5A00D]" aria-hidden="true" />
          Security &amp; Runtime Architecture
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 text-sm leading-relaxed text-[#9CA3AF] md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#D1D5DB]">
              Safeguards Enforced
            </h3>
            <p>
              Every adapter request validates HTTPS-only URLs, strict hostname allowlists, redirect
              hops, and DNS resolution to prevent restricted network access. HTML is parsed safely
              without executing untrusted scripts.
            </p>
            <p>
              Age gates, logins, CAPTCHAs, regional limits, and DRM streams are never bypassed.
              When direct extraction or playback is unavailable, FrameVault provides an honest
              compatibility notice and direct link to the original website.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#D1D5DB]">
              Platform &amp; Storage Model
            </h3>
            <p>
              This application runs as a database-free React + Express web browser with modular
              TypeScript adapters (<code className="font-mono text-xs text-[#E5E7EB]">PornhubAdapter</code>,{' '}
              <code className="font-mono text-xs text-[#E5E7EB]">XVideosAdapter</code>) and an in-memory TTL cache.
            </p>
            <p>
              Because this build environment targets web applications rather than native Android
              APK packaging, native playback uses HTML5 video with fullscreen, speed, PiP, and
              resume controls mirroring the Media3 ExoPlayer architecture.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/8 pt-5">
          <div>
            <p className="text-sm font-medium text-white">Export Complete Source Archive</p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Includes the full React + Express web app AND the native Android Kotlin/Compose/ExoPlayer project in android-app/.
            </p>
          </div>
          <a
            href="/framevault-source.zip"
            download="framevault-source.zip"
            className="inline-flex items-center gap-2 rounded-lg bg-[#E5A00D] px-4 py-2.5 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download Source ZIP
          </a>
        </div>
      </section>
    </div>
  );
}
