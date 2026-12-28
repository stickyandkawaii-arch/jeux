import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Mail, X } from 'lucide-react';
import { getMailClubDeadlineAlert } from '../utils/seasonalNotices';
import { useSiteTheme } from '../utils/siteTheme';

const STORAGE_KEY = 'sk_mailclub_deadline_popup_seen_at';
const REOPEN_COOLDOWN_MS = 48 * 60 * 60 * 1000;

function isExcludedPath(pathname: string): boolean {
  const normalized = (pathname || '/').toLowerCase().trim();
  return normalized === '/mailclub' || normalized.startsWith('/mailclub/') || normalized.startsWith('/__/auth');
}

function isWithinCooldown(nowMs: number): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const lastSeenAt = Number(raw);
    if (!Number.isFinite(lastSeenAt) || lastSeenAt <= 0) return false;
    return nowMs - lastSeenAt < REOPEN_COOLDOWN_MS;
  } catch {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const lastSeenAt = Number(raw);
      return Number.isFinite(lastSeenAt) && lastSeenAt > 0 && nowMs - lastSeenAt < REOPEN_COOLDOWN_MS;
    } catch {
      return false;
    }
  }
}

function markSeen(nowMs: number = Date.now()): void {
  const value = String(nowMs);
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    try {
      sessionStorage.setItem(STORAGE_KEY, value);
    } catch {}
  }
}

export const MailClubDeadlinePopup: React.FC = () => {
  const siteTheme = useSiteTheme();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [open, setOpen] = useState(false);

  const alertInfo = useMemo(() => getMailClubDeadlineAlert(nowMs), [nowMs]);

  const dismiss = useCallback(() => {
    markSeen(Date.now());
    setOpen(false);
  }, []);

  // Refresh date periodically in case a tab stays open across midnight (Paris time)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Show every 48 hours during the last 5 days of the month on any entry page
  useEffect(() => {
    if (!alertInfo.active) {
      setOpen(false);
      return;
    }
    if (typeof window === 'undefined') return;
    if (isExcludedPath(window.location.pathname)) {
      setOpen(false);
      return;
    }
    if (isWithinCooldown(Date.now())) {
      return;
    }

    const showTimer = window.setTimeout(() => {
      const ts = Date.now();
      if (isExcludedPath(window.location.pathname) || isWithinCooldown(ts)) {
        return;
      }
      markSeen(ts);
      setOpen(true);
      try {
        (window as any).__skPrefetchRoute?.('mailclub');
      } catch {}
    }, 450);

    return () => window.clearTimeout(showTimer);
  }, [alertInfo.active, alertInfo.monthKey]);

  // Auto-close if user navigates to /mailclub
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const handleLocationChange = () => {
      if (isExcludedPath(window.location.pathname)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismiss();
      }
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, dismiss]);

  if (!open || !alertInfo.active) return null;

  const isLastDay = alertInfo.daysRemaining <= 1;
  const countdownLabel = isLastDay
    ? 'Dernier jour !'
    : `Plus que ${alertInfo.daysRemaining} jours`;

  const handleDiscoverClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    dismiss();
    if (typeof (window as any).__onOpenMailClub === 'function') {
      (window as any).__onOpenMailClub();
    } else {
      window.history.pushState(null, '', '/mailclub');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const palette =
    siteTheme === 'noel'
      ? {
          headerBg: 'bg-gradient-to-br from-[#142D24] via-[#1F4A3C] to-[#142D24]',
          border: 'border-[#D8B25D]/60',
          badgeBg: 'bg-[#FBE192]/20 border-[#FBE192]/50 text-[#FFF3C8]',
          iconRing: 'bg-[#FBE192]/20 border-[#FBE192]/50 text-[#FBE192]',
          cta: 'bg-[#1F4A3C] hover:bg-[#173A2F] text-white',
          accentText: 'text-[#1F4A3C]',
          cardBorder: 'border-[#D7DFD9]',
        }
      : siteTheme === 'hiver'
        ? {
            headerBg: 'bg-gradient-to-br from-[#153956] via-[#215982] to-[#153956]',
            border: 'border-[#9EC8E6]/60',
            badgeBg: 'bg-[#FBE192]/20 border-[#FBE192]/50 text-[#FFF3C8]',
            iconRing: 'bg-[#FBE192]/20 border-[#FBE192]/50 text-[#FBE192]',
            cta: 'bg-[#215982] hover:bg-[#184466] text-white',
            accentText: 'text-[#215982]',
            cardBorder: 'border-[#C9DAE7]',
          }
        : {
            headerBg: 'bg-gradient-to-br from-[#4B2675] via-[#6B3FA0] to-[#4B2675]',
            border: 'border-[#D5BFF0]/60',
            badgeBg: 'bg-[#FBE192]/20 border-[#FBE192]/50 text-[#FFF3C8]',
            iconRing: 'bg-[#FBE192]/20 border-[#FBE192]/50 text-[#FBE192]',
            cta: 'bg-[#5D3B82] hover:bg-[#4B2D6C] text-white',
            accentText: 'text-[#5D3B82]',
            cardBorder: 'border-[#DDD0EC]',
          };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-[#0F1E2E]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mailclub-deadline-popup-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          dismiss();
        }
      }}
    >
      <div
        className={`relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white border ${palette.cardBorder} shadow-2xl font-sans`}
      >
        {/* Starry gradient header */}
        <div className={`relative overflow-hidden px-6 pt-6 pb-5 text-white ${palette.headerBg} border-b ${palette.border}`}>
          <svg
            aria-hidden="true"
            viewBox="0 0 400 120"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-50"
          >
            <path d="M40,22 L42,28 L48,30 L42,32 L40,38 L38,32 L32,30 L38,28 Z" fill="#FBE192" opacity="0.7" />
            <path d="M352,20 L353.8,24.8 L358.6,26.6 L353.8,28.4 L352,33.2 L350.2,28.4 L345.4,26.6 L350.2,24.8 Z" fill="#FBE192" opacity="0.65" />
            <path d="M312,86 L313.4,89.8 L317.2,91.2 L313.4,92.6 L312,96.4 L310.6,92.6 L306.8,91.2 L310.6,89.8 Z" fill="#FBE192" opacity="0.5" />
            <circle cx="88" cy="88" r="1.8" fill="#FFF4CF" opacity="0.55" />
            <circle cx="290" cy="36" r="1.5" fill="#FFF4CF" opacity="0.45" />
            <circle cx="115" cy="24" r="1.3" fill="#FFF4CF" opacity="0.45" />
          </svg>

          <button
            type="button"
            onClick={dismiss}
            aria-label="Fermer l’alerte"
            className="relative z-10 float-right -mt-1 -mr-1 p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative z-10 flex flex-col items-start gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className={`w-10 h-10 rounded-xl border ${palette.iconRing} flex items-center justify-center shrink-0`}>
                <Mail className="w-5 h-5" />
              </div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-wider ${palette.badgeBg}`}>
                <Clock className="w-3.5 h-3.5" />
                {countdownLabel}
              </span>
            </div>

            <h2
              id="mailclub-deadline-popup-title"
              className="text-xl sm:text-2xl font-extrabold leading-tight text-[#FFFDF8]"
            >
              {isLastDay
                ? `Dernier jour pour le ${alertInfo.clubLabel}`
                : `Bientôt la clôture du ${alertInfo.clubLabel}`}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-center sm:text-left">
          <p className="text-[15px] text-[#3F3731] leading-relaxed">
            {isLastDay ? (
              <>
                C’est le <strong className={palette.accentText}>dernier jour</strong> (jusqu’au{' '}
                <strong>{alertInfo.deadlineDateLabel}</strong> à minuit) pour t’abonner au Mail Club
                et recevoir le courrier du mois prochain.
              </>
            ) : (
              <>
                Il ne te reste plus que{' '}
                <strong className={palette.accentText}>{alertInfo.daysRemaining} jours</strong>{' '}
                (jusqu’au <strong>{alertInfo.deadlineDateLabel}</strong>) pour t’abonner au Mail
                Club et recevoir le courrier du mois prochain.
              </>
            )}
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
            <a
              href="/mailclub"
              onClick={handleDiscoverClick}
              onPointerEnter={() => {
                try {
                  (window as any).__skPrefetchRoute?.('mailclub');
                } catch {}
              }}
              className={`group flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-[15px] shadow-sm transition-colors cursor-pointer ${palette.cta}`}
            >
              <span>Découvrir le Mail Club</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </a>
            <button
              type="button"
              onClick={dismiss}
              className="px-4 py-3 rounded-xl text-sm font-semibold text-[#5C534A] hover:text-[#1E1B18] hover:bg-[#F4F1EC] transition-colors cursor-pointer"
            >
              Plus tard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
