import React, { useCallback, useRef, useState } from 'react';

export interface RippleItem {
  id: number;
  x: number;
  y: number;
  size: number;
}

export type RippleTone = 'gold' | 'ink' | 'crimson';

/**
 * Tracks expanding tap ripples radiating outward from the exact pointer/touch point.
 * Triggers on both touch and click for crisp, visible tactile feedback.
 */
export function useTapRipples() {
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const nextIdRef = useRef(0);

  const spawnRipple = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const id = ++nextIdRef.current;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
  }, []);

  const clearRipple = useCallback((id: number) => {
    setRipples((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return { ripples, spawnRipple, clearRipple };
}

interface TouchRippleLayerProps {
  ripples: RippleItem[];
  onDone: (id: number) => void;
  tone?: RippleTone;
}

const TONE_CLASSES: Record<RippleTone, { fill: string; ring: string }> = {
  gold: {
    fill: 'bg-[#DFBE6F]/30',
    ring: 'border-[#DFBE6F]',
  },
  ink: {
    fill: 'bg-[#141413]/14',
    ring: 'border-[#9E7728]',
  },
  crimson: {
    fill: 'bg-white/30',
    ring: 'border-[#F3E7C6]',
  },
};

/**
 * Renders both a clipped inner tap flash and an unclipped outward ink/gold ripple ring
 * so the reaction stays clearly visible *outside* the user's thumb on mobile screens.
 */
export const TouchRippleLayer: React.FC<TouchRippleLayerProps> = ({
  ripples,
  onDone,
  tone = 'gold',
}) => {
  if (ripples.length === 0) return null;
  const styles = TONE_CLASSES[tone];

  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        {ripples.map((r) => (
          <span
            key={`fill-${r.id}`}
            onAnimationEnd={() => onDone(r.id)}
            className={`vx-tap-ripple absolute rounded-full ${styles.fill}`}
            style={{
              left: r.x - r.size / 2,
              top: r.y - r.size / 2,
              width: r.size,
              height: r.size,
            }}
          />
        ))}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-visible rounded-[inherit]"
      >
        {ripples.map((r) => {
          const ringSize = Math.max(44, Math.min(72, Math.round(r.size * 0.65)));
          return (
            <span
              key={`ring-${r.id}`}
              className={`vx-ripple-ring absolute rounded-full border-2 ${styles.ring}`}
              style={{
                left: r.x - ringSize / 2,
                top: r.y - ringSize / 2,
                width: ringSize,
                height: ringSize,
              }}
            />
          );
        })}
      </span>
    </>
  );
};
