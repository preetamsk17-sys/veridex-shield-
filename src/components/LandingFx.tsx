import React, { useEffect, useMemo, useRef, useState } from "react";

interface NetworkInformationLike {
  saveData?: boolean;
}

interface NavigatorWithCapabilities extends Navigator {
  connection?: NetworkInformationLike;
  deviceMemory?: number;
}

export interface PowerCapabilities {
  lowPower: boolean;
  weakDevice: boolean;
}

/**
 * Evaluates whether heavy visual landing effects (2D dot canvas, orbit ring,
 * per-letter cursor physics) should be skipped for accessibility or battery/CPU.
 */
export function useLowPowerTier(prefersReducedMotion: boolean): PowerCapabilities {
  const [caps, setCaps] = useState<PowerCapabilities>(() => detectPowerCapabilities(prefersReducedMotion));

  useEffect(() => {
    setCaps(detectPowerCapabilities(prefersReducedMotion));
  }, [prefersReducedMotion]);

  return caps;
}

function detectPowerCapabilities(prefersReducedMotion: boolean): PowerCapabilities {
  if (prefersReducedMotion) {
    return { lowPower: true, weakDevice: true };
  }
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { lowPower: false, weakDevice: false };
  }
  const nav = navigator as NavigatorWithCapabilities;
  const saveData = Boolean(nav.connection?.saveData);
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 8;
  const memory = typeof nav.deviceMemory === "number" ? nav.deviceMemory : 8;
  const lowPower = saveData || cores <= 4 || memory <= 4;
  const weakDevice = lowPower || cores <= 6 || memory <= 6;
  return { lowPower, weakDevice };
}

interface DotGridCanvasProps {
  active: boolean;
  weakDevice: boolean;
  pointerRef: React.RefObject<{ x: number; y: number; inside: boolean }>;
}

const DOT_SPACING = 28;
const DOT_INFLUENCE_RADIUS = 140;
const DOT_INFLUENCE_SQ = DOT_INFLUENCE_RADIUS * DOT_INFLUENCE_RADIUS;
const BASE_DOT_RADIUS = 0.9;
const MAX_DOT_RADIUS = 2.05;

/**
 * Lightweight 2D canvas dot grid (28px spacing). Dots within 140px of the cursor
 * smoothly grow and darken. Pauses automatically when hidden or off-screen.
 */
export const DotGridCanvas: React.FC<DotGridCanvasProps> = ({
  active,
  weakDevice,
  pointerRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active || typeof window === "undefined") return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = 0;
    let height = 0;
    let rafId: number | null = null;
    let lastDrawTime = 0;
    const minFrameMs = weakDevice ? 1000 / 30 : 0;
    let destroyed = false;
    let smoothX = -9999;
    let smoothY = -9999;
    let lastActiveState = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStatic();
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(20, 20, 19, 0.16)";
      ctx.beginPath();
      for (let y = DOT_SPACING / 2; y < height; y += DOT_SPACING) {
        for (let x = DOT_SPACING / 2; x < width; x += DOT_SPACING) {
          ctx.moveTo(x + BASE_DOT_RADIUS, y);
          ctx.arc(x, y, BASE_DOT_RADIUS, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    };

    const renderFrame = (timestamp: number) => {
      if (destroyed || document.hidden) {
        rafId = null;
        return;
      }

      if (minFrameMs > 0 && timestamp - lastDrawTime < minFrameMs) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }
      lastDrawTime = timestamp;

      const ptr = pointerRef.current;
      const targetX = ptr.inside ? ptr.x : -9999;
      const targetY = ptr.inside ? ptr.y : -9999;

      if (ptr.inside) {
        if (!lastActiveState) {
          smoothX = targetX;
          smoothY = targetY;
        } else {
          smoothX += (targetX - smoothX) * 0.25;
          smoothY += (targetY - smoothY) * 0.25;
        }
        lastActiveState = true;
      } else {
        lastActiveState = false;
        smoothX = -9999;
        smoothY = -9999;
        drawStatic();
        rafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Draw calm base grid in one batched path
      ctx.fillStyle = "rgba(20, 20, 19, 0.16)";
      ctx.beginPath();
      const startCol = Math.max(0, Math.floor((smoothX - DOT_INFLUENCE_RADIUS) / DOT_SPACING));
      const endCol = Math.ceil((smoothX + DOT_INFLUENCE_RADIUS) / DOT_SPACING);
      const startRow = Math.max(0, Math.floor((smoothY - DOT_INFLUENCE_RADIUS) / DOT_SPACING));
      const endRow = Math.ceil((smoothY + DOT_INFLUENCE_RADIUS) / DOT_SPACING);

      for (let row = 0, y = DOT_SPACING / 2; y < height; row++, y += DOT_SPACING) {
        for (let col = 0, x = DOT_SPACING / 2; x < width; col++, x += DOT_SPACING) {
          if (row >= startRow && row <= endRow && col >= startCol && col <= endCol) {
            const dx = x - smoothX;
            const dy = y - smoothY;
            if (dx * dx + dy * dy < DOT_INFLUENCE_SQ) {
              continue;
            }
          }
          ctx.moveTo(x + BASE_DOT_RADIUS, y);
          ctx.arc(x, y, BASE_DOT_RADIUS, 0, Math.PI * 2);
        }
      }
      ctx.fill();

      // Draw only dots within 140px radius with smooth growth & darkening
      for (let row = startRow; row <= endRow; row++) {
        const y = DOT_SPACING / 2 + row * DOT_SPACING;
        if (y < 0 || y >= height) continue;
        for (let col = startCol; col <= endCol; col++) {
          const x = DOT_SPACING / 2 + col * DOT_SPACING;
          if (x < 0 || x >= width) continue;
          const dx = x - smoothX;
          const dy = y - smoothY;
          const distSq = dx * dx + dy * dy;
          if (distSq >= DOT_INFLUENCE_SQ) continue;

          const t = 1 - Math.sqrt(distSq) / DOT_INFLUENCE_RADIUS;
          const eased = t * t * (3 - 2 * t);
          const radius = BASE_DOT_RADIUS + (MAX_DOT_RADIUS - BASE_DOT_RADIUS) * eased;
          const alpha = 0.16 + 0.48 * eased;
          ctx.fillStyle = `rgba(20, 20, 19, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const settled = Math.abs(targetX - smoothX) < 0.4 && Math.abs(targetY - smoothY) < 0.4;
      if (ptr.inside && !settled) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const wakeLoop = () => {
      if (destroyed || document.hidden || rafId !== null) return;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        drawStatic();
        if (pointerRef.current.inside) {
          wakeLoop();
        }
      }
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    // Custom lightweight wake event dispatched from Hero rAF pointer move
    canvas.addEventListener("vx-pointer-wake", wakeLoop);

    resize();

    return () => {
      destroyed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("vx-pointer-wake", wakeLoop);
    };
  }, [active, weakDevice, pointerRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="hero-dot-canvas"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
};

const ORBIT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * Purely decorative 8-dot ring orbiting behind the wordmark (24s period).
 * Uses GPU-composited transform only. Zero labels or claims.
 */
export const EngineOrbit: React.FC = () => (
  <div
    aria-hidden="true"
    data-testid="hero-engine-orbit"
    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] sm:w-[440px] sm:h-[440px] lg:w-[540px] lg:h-[540px]"
  >
    <div className="relative h-full w-full rounded-full border border-[#141413]/[0.07] vx-orbit-spin">
      {ORBIT_ANGLES.map((deg) => (
        <span
          key={deg}
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -ml-[3px] -mt-[3px] rounded-full bg-[#141413]/25"
          style={{
            transform: `rotate(${deg}deg) translateY(calc(-50% - var(--orbit-r, 150px)))`,
          }}
        />
      ))}
    </div>
  </div>
);

interface DecodeSubtitleProps {
  text: string;
  revealKey: number;
  active: boolean;
  instant: boolean;
  delayMs?: number;
  className?: string;
}

const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function isLatinText(value: string): boolean {
  return !/[^\u0000-\u024F\u2000-\u206F]/.test(value);
}

/**
 * Subtitle decode effect: Latin text scrambles to its final form over 450ms;
 * non-Latin languages fade/rise cleanly as a whole line.
 */
export const DecodeSubtitle: React.FC<DecodeSubtitleProps> = ({
  text,
  revealKey,
  active,
  instant,
  delayMs = 820,
  className = "",
}) => {
  const canDecode = useMemo(() => isLatinText(text), [text]);
  const [displayText, setDisplayText] = useState(text);

  useEffect(() => {
    if (!active || instant || !canDecode) {
      setDisplayText(text);
      return;
    }

    let rafId: number | null = null;
    let startTime = 0;
    const decodeDurationMs = 450;

    const startTimer = window.setTimeout(() => {
      const step = (now: number) => {
        if (!startTime) startTime = now;
        const progress = Math.min(1, (now - startTime) / decodeDurationMs);
        if (progress >= 1) {
          setDisplayText(text);
          return;
        }
        const lockedCount = Math.floor(progress * text.length);
        let out = "";
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (i < lockedCount || ch === " " || ch === "&" || ch === "-") {
            out += ch;
          } else {
            out += SCRAMBLE_GLYPHS[(i * 7 + Math.floor(now / 28)) % SCRAMBLE_GLYPHS.length];
          }
        }
        setDisplayText(out);
        rafId = window.requestAnimationFrame(step);
      };
      rafId = window.requestAnimationFrame(step);
    }, delayMs);

    return () => {
      window.clearTimeout(startTimer);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      setDisplayText(text);
    };
  }, [text, revealKey, active, instant, canDecode, delayMs]);

  return (
    <p
      aria-label={text}
      className={className}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <span aria-hidden="true">{instant || !canDecode ? text : displayText}</span>
    </p>
  );
};
