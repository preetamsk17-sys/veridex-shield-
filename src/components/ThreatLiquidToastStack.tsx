import React, { useEffect, useRef, useState } from 'react';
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
  index: number;
  onDismiss: (toastId: string) => void;
  onSelect: (item: ThreatIntelItem, toastId: string) => void;
}> = ({ entry, index, onDismiss, onSelect }) => {
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const touchRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    axis: 'none' | 'x' | 'y';
  }>({ startX: 0, startY: 0, startTime: 0, axis: 'none' });
  const didSwipeRef = useRef(false);
  const dismissTimerRef = useRef<number | null>(null);

  const triggerDismiss = (targetX = 0, targetY = -72) => {
    if (dismissing) return;
    setDismissing(true);
    setDragging(false);
    setOffset({ x: targetX, y: targetY });
    dismissTimerRef.current = window.setTimeout(() => {
      onDismiss(entry.toastId);
    }, 220);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      triggerDismiss(0, -48);
    }, AUTO_DISMISS_MS);
    return () => {
      window.clearTimeout(timer);
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.toastId]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dismissing) return;
    const touch = e.touches[0];
    if (!touch) return;
    didSwipeRef.current = false;
    touchRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
      axis: 'none',
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dismissing) return;
    const touch = e.touches[0];
    if (!touch) return;
    const state = touchRef.current;
    const dx = touch.clientX - state.startX;
    const dy = touch.clientY - state.startY;

    if (state.axis === 'none') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      state.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      setDragging(true);
      setHasInteracted(true);
      didSwipeRef.current = true;
    }

    if (state.axis === 'x') {
      setOffset({ x: dx, y: 0 });
    } else {
      // Allow upward swipe-away freely; lightly resist downward drag
      setOffset({ x: 0, y: dy < 0 ? dy : dy * 0.25 });
    }
  };

  const handleTouchEnd = () => {
    if (dismissing) return;
    const state = touchRef.current;
    const elapsed = Math.max(1, performance.now() - state.startTime);
    const vx = Math.abs(offset.x) / elapsed;
    const vy = Math.abs(Math.min(0, offset.y)) / elapsed;
    setDragging(false);

    if (state.axis === 'x' && (Math.abs(offset.x) > 72 || (vx > 0.4 && Math.abs(offset.x) > 36))) {
      triggerDismiss(offset.x >= 0 ? 360 : -360, 0);
      return;
    }
    if (state.axis === 'y' && (offset.y < -48 || (vy > 0.35 && offset.y < -26))) {
      triggerDismiss(0, -120);
      return;
    }
    state.axis = 'none';
    setOffset({ x: 0, y: 0 });
  };

  const dragDistance = Math.hypot(offset.x, offset.y);
  const dynamicOpacity = dismissing
    ? 0
    : dragDistance > 0
      ? Math.max(0.25, 1 - dragDistance / 220)
      : 1;
  const hasDynamicTransform = dragging || dismissing || offset.x !== 0 || offset.y !== 0;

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
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      style={
        hasDynamicTransform || hasInteracted
          ? {
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${(offset.x * 0.025).toFixed(2)}deg)`,
              opacity: dynamicOpacity,
              animation: 'none',
              transition: dragging
                ? 'none'
                : dismissing
                  ? 'transform 220ms cubic-bezier(0.32, 0, 0.67, 0), opacity 200ms ease'
                  : 'transform 320ms cubic-bezier(0.22, 1.4, 0.36, 1), opacity 200ms ease',
            }
          : {
              animationDelay: `${index * 65}ms`,
            }
      }
      className="vx-liquid-toast pointer-events-auto relative flex w-full items-start gap-3 rounded-[26px] border border-white/25 bg-[#141413]/78 px-3.5 py-3 text-[#faf9f6] backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_18px_40px_-12px_rgba(20,20,19,0.35)] touch-none"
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
        onClick={() => {
          if (didSwipeRef.current) return;
          onSelect(item, entry.toastId);
        }}
        className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-xl cursor-pointer transition-transform duration-150 active:scale-[0.98]"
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
          onClick={() => {
            if (didSwipeRef.current) return;
            onSelect(item, entry.toastId);
          }}
          aria-label="Inspect advisory"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#faf9f6]/70 hover:bg-white/12 hover:text-white transition-[transform,color,background-color] duration-150 active:scale-[0.95] cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="threat-liquid-toast-dismiss"
          onClick={() => triggerDismiss(0, -64)}
          aria-label="Dismiss notification"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#faf9f6]/65 hover:bg-white/14 hover:text-white transition-[transform,color,background-color] duration-150 active:scale-[0.95] cursor-pointer"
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
      {visible.map((entry, idx) => (
        <ThreatLiquidToastItem
          key={entry.toastId}
          entry={entry}
          index={idx}
          onDismiss={onDismiss}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};
