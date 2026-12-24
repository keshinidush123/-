import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex items-center justify-center gap-2 rounded-lg border border-[#C99A45]/45 bg-[#2A1F18] px-4 py-2 text-xs font-medium text-[#F2CE82] hover:bg-[#382920] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5BD72]"
      >
        <Download className="h-3.5 w-3.5" />
        એપ ઇન્સ્ટોલ કરો
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#C99A45]/45 bg-[#2A1F18] px-4 py-2 text-xs font-medium text-[#F2CE82] hover:bg-[#382920] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          ફોનમાં ઇન્સ્ટોલ કરો
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="carrom-enter w-full max-w-sm rounded-xl border border-[#C99A45]/40 bg-[#1D1511] p-6 text-[#F4E9D8] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#C99A45]/20 pb-3">
                <h3 id="ios-install-title" className="font-display text-2xl font-bold text-[#FAF0DC]">
                  ઓફલાઈન એપ ઇન્સ્ટોલ કરો
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="બંધ કરો"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#D8C7AE] hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm leading-relaxed text-[#E7D8C2]">
                <li>૧. Safari બ્રાઉઝરમાં નીચેનું <strong>Share</strong> બટન દબાવો.</li>
                <li>૨. નીચે સ્ક્રોલ કરીને <strong>Add to Home Screen</strong> પસંદ કરો.</li>
                <li>૩. ત્યારબાદ ઇન્ટરનેટ વગર પણ હોમ સ્ક્રીનથી સીધી રમો.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#C23B2B] px-4 py-2.5 text-sm font-semibold text-[#FFF8EB] hover:bg-[#D14534] transition-colors"
              >
                બંધ કરો
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineNotice() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-3 left-3 z-40 flex items-center gap-2 rounded-lg border border-[#C99A45]/40 bg-[#1D1511]/95 px-3 py-1.5 text-xs font-medium text-[#F2CE82] shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>ઓફલાઈન મોડ · રમત ચાલુ</span>
    </div>
  );
}
