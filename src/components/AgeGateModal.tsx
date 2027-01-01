import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { BrandMark } from './SourceLogo';

interface AgeGateModalProps {
  onConfirm: () => void;
}

export function AgeGateModal({ onConfirm }: AgeGateModalProps) {
  const [declined, setDeclined] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0C0F]/95 px-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14161B] p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <BrandMark size={32} />
          <span className="font-display text-lg font-semibold text-white">FrameVault</span>
        </div>

        <h1 id="age-gate-title" className="mt-6 text-2xl font-semibold text-white text-balance">
          Adults Only (18+) Access Confirmation
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#9CA3AF]">
          This content browser connects to independent adult video websites. By entering, you confirm
          that you are at least 18 years old (or the age of majority in your jurisdiction) and agree
          to access only content permitted by local law and the source website.
        </p>

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-white/8 bg-[#1C1F26] p-3.5 text-xs leading-relaxed text-[#D1D5DB]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" aria-hidden="true" />
          <span>
            No external database, no password collection, and no bypassing of age gates, logins,
            CAPTCHAs, or DRM controls. Temporary results stay in memory only.
          </span>
        </div>

        {declined && (
          <p className="mt-4 text-sm text-[#F87171]">
            Access declined. Please close this browser tab to exit.
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-lg bg-[#E5A00D] px-5 py-3 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F5B01C] whitespace-nowrap"
          >
            I am 18 or older — Enter
          </button>
          <button
            type="button"
            onClick={() => setDeclined(true)}
            className="rounded-lg border border-white/12 bg-transparent px-5 py-3 text-sm font-medium text-[#D1D5DB] transition-colors hover:bg-white/5 whitespace-nowrap"
          >
            Exit
          </button>
        </div>
      </div>
    </div>
  );
}
