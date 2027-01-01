import { AlertTriangle, ExternalLink, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import type { ExtractionDiagnostics, ExtractionError } from '../types/content';
import { getSafeExternalUrl } from '../utils/format';

interface CompatibilityPanelProps {
  sourceName: string;
  error: ExtractionError;
  diagnostics?: ExtractionDiagnostics;
  onRetry?: () => void;
  onOpenExternal?: (url: string) => void;
}

export function CompatibilityPanel({
  sourceName,
  error,
  diagnostics,
  onRetry,
  onOpenExternal,
}: CompatibilityPanelProps) {
  const safeTarget = getSafeExternalUrl(error.targetUrl);

  const Icon =
    error.code === 'AGE_GATE_REQUIRED' || error.code === 'LOGIN_REQUIRED'
      ? Lock
      : error.code === 'CAPTCHA_REQUIRED' || error.code === 'ACCESS_DENIED' || error.code === 'GEO_RESTRICTED'
        ? ShieldAlert
        : AlertTriangle;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#14161B] p-6 md:p-8">
      <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#F59E0B]">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{sourceName}</span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span className="font-mono text-[#9CA3AF]">{error.code.replace(/_/g, ' ')}</span>
            {error.httpStatus && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span className="font-mono tabular-nums text-[#9CA3AF]">HTTP {error.httpStatus}</span>
              </>
            )}
          </div>

          <h3 className="mt-3 text-xl font-semibold text-white">{error.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">{error.message}</p>

          <p className="mt-3 text-xs leading-relaxed text-[#6B7280]">
            No fabricated results are displayed. This browser never bypasses CAPTCHAs, age checks,
            authentication walls, paywalls, or regional restrictions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#1C1F26] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#262A34] whitespace-nowrap"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry Extraction
            </button>
          )}
          {safeTarget && (
            <a
              href={safeTarget}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onOpenExternal?.(safeTarget)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E5A00D] px-4 py-2.5 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
            >
              Open Original Website
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {diagnostics && (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/8 pt-4 text-xs text-[#6B7280] font-mono tabular-nums">
          <span>Method: {diagnostics.method}</span>
          <span aria-hidden="true">·</span>
          <span>Latency: {diagnostics.durationMs} ms</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-md" title={diagnostics.targetUrl}>
            Target: {diagnostics.targetUrl}
          </span>
        </div>
      )}
    </div>
  );
}
