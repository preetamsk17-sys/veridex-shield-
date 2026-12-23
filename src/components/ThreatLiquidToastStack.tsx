import React, { useEffect } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { isHighSeverityIndiaScam, type ThreatIntelItem } from '../utils/threatIntel';
import { VeridexLogo } from './VeridexLogo';

export interface ThreatToastEntry {
  toastId: string;
  item: ThreatIntelItem;
  createdAt: number;
  label?: string;
}

interface ThreatLiquidToastStackProps {
  toasts: ThreatToastEntry[];
  onDismiss: (toastId: string) => void;
  onSelect: (item: ThreatIntelItem, toastId: string) => void;
}

const AUTO_DISMISS_MS = 9000;

const ThreatLiquidToastItem: React.FC<{
  entry: ThreatToastEntry;
  onDismiss: (toastId: string) => void;
  onSelect: (item: ThreatIntelItem, toastId: string) => void;
}> = ({ entry, onDismiss, onSelect }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss(entry.toastId);
    }, AUTO_DISMISS_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [entry.toastId, onDismiss]);

  const { item } = entry;
  const highSeverityIndia = isHighSeverityIndiaScam(item);
  const badgeColorClass = highSeverityIndia
    ? 'bg-[#B3122F] shadow-[0_6px_18px_-4px_rgba(179,18,47,0.6)]'
    : 'bg-[#1D5FBF] shadow-[0_6px_18px_-4px_rgba(29,95,191,0.58)]';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="threat-liquid-toast"
      className="vx-liquid-toast pointer-events-auto relative flex w-full items-start gap-3 rounded-[26px] border border-white/25 bg-[#141413]/78 px-3.5 py-3 text-[#faf9f6] backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_18px_40px_-12px_rgba(20,20,19,0.35)] transition-all duration-300"
    >
      {/* Left Veridex Seam Tile Badge */}
      <div
        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-white/25 ${badgeColorClass}`}
        aria-hidden="true"
      >
        <VeridexLogo variant="mark" size={28} />
      </div>

      {/* Main Clickable Content */}
      <button
        type="button"
        onClick={() => onSelect(item, entry.toastId)}
        className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-xl cursor-pointer"
        aria-label={`Open ${item.region} advisory: ${item.title}`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold tracking-[0.09em] uppercase text-[#faf9f6]/72">
          <span className="truncate font-mono">
            VERIDEX INTEL • {item.region}
          </span>
          <span className="shrink-0 font-normal normal-case tracking-normal text-[#faf9f6]/58">
            {entry.label || 'Just now'}
          </span>
        </div>
        <div className="mt-0.5 text-[13px] font-semibold leading-snug text-[#faf9f6] line-clamp-2">
          {item.title}
        </div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-[#faf9f6]/76 truncate">
          {item.summary}
        </p>
      </button>

      {/* Right Chevron & Dismiss Controls */}
      <div className="flex shrink-0 items-center gap-0.5 self-center pl-0.5">
        <button
          type="button"
          onClick={() => onSelect(item, entry.toastId)}
          aria-label="Inspect advisory"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#faf9f6]/70 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="threat-liquid-toast-dismiss"
          onClick={() => onDismiss(entry.toastId)}
          aria-label="Dismiss notification"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#faf9f6]/65 hover:bg-white/14 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export const ThreatLiquidToastStack: React.FC<ThreatLiquidToastStackProps> = ({
  toasts,
  onDismiss,
  onSelect,
}) => {
  if (toasts.length === 0) return null;

  const visible = toasts.slice(0, 3);

  return (
    <div
      data-testid="threat-liquid-toast-stack"
      className="no-print pointer-events-none fixed inset-x-3 top-3 sm:inset-x-auto sm:top-4 sm:right-4 z-[80] flex w-auto sm:w-[min(410px,calc(100vw-2rem))] flex-col gap-[10px]"
      aria-label="Cyber threat notifications"
    >
      {visible.map((entry) => (
        <ThreatLiquidToastItem
          key={entry.toastId}
          entry={entry}
          onDismiss={onDismiss}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};
