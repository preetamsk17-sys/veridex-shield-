import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Bell,
  BellRing,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FALLBACK_THREAT_INTEL,
  sanitizeAdvisoryUrl,
  type ThreatIntelItem,
  type ThreatIntelRegion,
} from '../utils/threatIntel';

interface ThreatBellDrawerProps {
  open: boolean;
  onClose: () => void;
  items: ThreatIntelItem[];
  loading: boolean;
  sourceMode: 'live' | 'mixed' | 'fallback';
  updatedAt: string | null;
  onRefresh: () => void;
  onTestSimilar: (item: ThreatIntelItem) => void;
  onTestPopup: () => void;
  pushSupported: boolean;
  pushEnabled: boolean;
  pushBusy: boolean;
  pushNote: string | null;
  onTogglePush: () => void;
  initialRegion?: ThreatIntelRegion;
  regionSyncKey?: number;
}

function formatRelativeDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const diffMin = Math.floor((Date.now() - ms) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const ThreatBellDrawer: React.FC<ThreatBellDrawerProps> = ({
  open,
  onClose,
  items,
  loading,
  sourceMode,
  updatedAt,
  onRefresh,
  onTestSimilar,
  onTestPopup,
  pushSupported,
  pushEnabled,
  pushBusy,
  pushNote,
  onTogglePush,
  initialRegion,
  regionSyncKey,
}) => {
  const [regionFilter, setRegionFilter] = useState<ThreatIntelRegion>(
    initialRegion || 'INDIA'
  );
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (initialRegion) {
      setRegionFilter(initialRegion);
    }
  }, [initialRegion, regionSyncKey]);

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      prevActive?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  const effectiveItems = items.length > 0 ? items : FALLBACK_THREAT_INTEL;

  const counts = useMemo(() => {
    let india = 0;
    let global = 0;
    for (const item of effectiveItems) {
      if (item.region === 'INDIA') india++;
      else global++;
    }
    return { india, global };
  }, [effectiveItems]);

  const visibleItems = useMemo(
    () => effectiveItems.filter((item) => item.region === regionFilter),
    [effectiveItems, regionFilter]
  );

  if (!open || typeof document === 'undefined') return null;

  const drawer = (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-[#141413]/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="threat-bell-drawer-title"
      data-testid="threat-intel-drawer"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-[#faf9f6] text-[#141413] border-l border-[#141413]/12 shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#141413]/10 bg-[#faf9f6] px-5 py-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <h2
              id="threat-bell-drawer-title"
              className="font-display text-xl font-semibold tracking-tight text-[#141413]"
            >
              Live Cyber &amp; Scam Advisories
            </h2>
            <p className="text-xs text-[#141413]/60 leading-relaxed">
              {sourceMode === 'live'
                ? 'Verified public feeds • updated every 5 min'
                : sourceMode === 'mixed'
                  ? 'Live feeds + verified baseline advisories'
                  : 'Verified Indian & global cyber-hygiene advisories'}
              {updatedAt ? ` • ${formatRelativeDate(updatedAt)}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onTestPopup}
              data-testid="threat-test-popup-btn"
              aria-label="Test Pop-Up"
              title="Test Pop-Up"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#141413]/12 bg-white text-[#141413]/75 hover:text-[#1D5FBF] hover:border-[#1D5FBF]/40 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh advisories"
              title="Refresh advisories"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#141413]/12 bg-white text-[#141413]/70 hover:text-[#141413] hover:border-[#141413]/30 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close advisories drawer"
              data-testid="threat-drawer-close"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#141413]/12 bg-white text-[#141413]/70 hover:text-[#141413] hover:border-[#141413]/30 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Device Screen Push Opt-In Row */}
        <div className="border-b border-[#141413]/10 bg-[#f2f0ea]/65 px-5 py-2.5 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {pushEnabled ? (
                <BellRing className="w-4 h-4 text-[#0F6B45] shrink-0" aria-hidden="true" />
              ) : (
                <Bell className="w-4 h-4 text-[#141413]/65 shrink-0" aria-hidden="true" />
              )}
              <span className="text-xs font-medium text-[#141413] truncate">
                Pop Up on Device Screen
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={pushEnabled}
              aria-label="Pop Up on Device Screen"
              data-testid="threat-device-push-toggle"
              disabled={pushBusy || !pushSupported}
              onClick={onTogglePush}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                pushEnabled
                  ? 'border-[#0F6B45] bg-[#0F6B45]'
                  : 'border-[#141413]/20 bg-white'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full transition-transform ${
                  pushEnabled
                    ? 'translate-x-[22px] bg-white'
                    : 'translate-x-[3px] bg-[#141413]/45'
                }`}
              />
            </button>
          </div>
          {pushNote && (
            <p className="text-[11px] leading-snug text-[#141413]/65">
              {pushNote}
            </p>
          )}
        </div>

        {/* Region Filter Pills */}
        <div className="flex items-center gap-2 border-b border-[#141413]/10 bg-[#faf9f6] px-5 py-3 shrink-0">
          <div
            role="tablist"
            aria-label="Advisory regions"
            className="inline-flex w-full rounded-full border border-[#141413]/12 bg-[#f2f0ea] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={regionFilter === 'INDIA'}
              data-testid="threat-filter-india"
              onClick={() => setRegionFilter('INDIA')}
              className={`flex-1 inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all cursor-pointer ${
                regionFilter === 'INDIA'
                  ? 'bg-[#141413] text-[#faf9f6] shadow-2xs'
                  : 'text-[#141413]/70 hover:text-[#141413]'
              }`}
            >
              <span>India Alerts</span>
              <span
                className={`font-mono text-[10px] ${
                  regionFilter === 'INDIA' ? 'text-[#faf9f6]/75' : 'text-[#141413]/50'
                }`}
              >
                {counts.india}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={regionFilter === 'GLOBAL'}
              data-testid="threat-filter-global"
              onClick={() => setRegionFilter('GLOBAL')}
              className={`flex-1 inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all cursor-pointer ${
                regionFilter === 'GLOBAL'
                  ? 'bg-[#141413] text-[#faf9f6] shadow-2xs'
                  : 'text-[#141413]/70 hover:text-[#141413]'
              }`}
            >
              <span>Global Radar</span>
              <span
                className={`font-mono text-[10px] ${
                  regionFilter === 'GLOBAL' ? 'text-[#faf9f6]/75' : 'text-[#141413]/50'
                }`}
              >
                {counts.global}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Advisory Cards */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading && items.length === 0 ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#141413]/10 bg-white p-4 space-y-2.5 animate-pulse"
                >
                  <div className="h-4 w-20 rounded bg-[#f2f0ea]" />
                  <div className="h-4 w-5/6 rounded bg-[#f2f0ea]" />
                  <div className="h-3 w-full rounded bg-[#f2f0ea]" />
                  <div className="h-3 w-2/3 rounded bg-[#f2f0ea]" />
                </div>
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-[#141413]/10 bg-white p-6 text-center space-y-2">
              <ShieldAlert className="w-5 h-5 mx-auto text-[#141413]/45" aria-hidden="true" />
              <p className="text-sm font-medium text-[#141413]">
                No recent {regionFilter === 'INDIA' ? 'India' : 'global'} advisories right now.
              </p>
              <p className="text-xs text-[#141413]/60">
                Switch regions or tap refresh to check the official feeds again.
              </p>
            </div>
          ) : (
            visibleItems.map((item) => {
              const safeHref = sanitizeAdvisoryUrl(item.sourceUrl);
              return (
                <article
                  key={item.id}
                  data-testid="threat-advisory-card"
                  className="rounded-2xl border border-[#141413]/10 bg-white p-4 shadow-2xs space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] uppercase ${
                        item.region === 'INDIA'
                          ? 'border-[#0F6B45]/25 bg-[#0F6B45]/8 text-[#0F6B45]'
                          : 'border-[#1D5FBF]/25 bg-[#1D5FBF]/8 text-[#1D5FBF]'
                      }`}
                    >
                      {item.region}
                    </span>
                    <span className="font-mono text-[10px] text-[#141413]/50 truncate">
                      {item.sourceName}
                      {item.publishedAt ? ` • ${formatRelativeDate(item.publishedAt)}` : ''}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold leading-snug text-[#141413]">
                    {item.title}
                  </h3>

                  <p className="text-xs leading-relaxed text-[#141413]/72 line-clamp-2">
                    {item.summary}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#141413]/8">
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-[#1D5FBF] hover:underline whitespace-nowrap"
                      >
                        <span>Official Source</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-xs text-[#141413]/45">{item.sourceName}</span>
                    )}

                    <button
                      type="button"
                      data-testid="threat-test-similar-btn"
                      onClick={() => onTestSimilar(item)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#141413]/14 bg-[#faf9f6] px-3 py-1 text-xs font-semibold text-[#141413] hover:bg-[#141413] hover:text-[#faf9f6] hover:border-[#141413] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Test Similar Link/Message</span>
                      <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Quiet Footer */}
        <div className="border-t border-[#141413]/10 bg-[#f2f0ea]/60 px-5 py-3 text-[11px] text-[#141413]/60 shrink-0">
          Public advisory links open directly on the official publisher’s site. Never share OTPs or UPI PINs with callers.
        </div>
      </aside>
    </div>
  );

  return createPortal(drawer, document.body);
};
