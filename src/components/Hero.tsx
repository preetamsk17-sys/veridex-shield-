"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, ShieldAlert } from "lucide-react";
import {
  DecodeSubtitle,
  DotGridCanvas,
  EngineOrbit,
  useLowPowerTier,
} from "./LandingFx";
import { triggerHaptic } from "../utils/haptics";

interface HeroProps {
  active?: boolean;
  revealKey?: number;
  prefersReducedMotion?: boolean;
  stageRef?: React.RefObject<HTMLElement | null>;
  onLaunchWorkspace?: () => void;
  onSkipToScanner?: () => void;
  onOpenPanicMode?: () => void;
  onOpenThreatIntel?: () => void;
  hasUnreadThreatIntel?: boolean;
  onPasteOnLanding?: (payload: { text?: string; file?: File }) => void;
  onDropFileOnLanding?: (file: File) => void;
}

interface TapRipple {
  id: number;
  x: number;
  y: number;
  size: number;
}

const BRAND_LETTERS = ["V", "E", "R", "I", "D", "E", "X"];
const SUBTITLE_TEXT = "Digital Forensics & AI Cyber-Defense Hub";
const MAX_MAGNET_PX = 6;
const MAX_LETTER_PUSH_PX = 8;
const MAX_LETTER_TILT_DEG = 3;
const LETTER_RADIUS_PX = 180;
const SCAN_LINE_DELAY_MS = 900;

export default function Hero({
  active = true,
  revealKey = 0,
  prefersReducedMotion = false,
  stageRef,
  onLaunchWorkspace,
  onSkipToScanner,
  onOpenPanicMode,
  onOpenThreatIntel,
  hasUnreadThreatIntel = false,
  onPasteOnLanding,
  onDropFileOnLanding,
}: HeroProps) {
  const localRef = useRef<HTMLElement | null>(null);
  const wordmarkRef = useRef<HTMLHeadingElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const letterOuterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const letterCentersRef = useRef<Array<{ cx: number; cy: number }>>([]);
  const pointerRef = useRef<{ x: number; y: number; inside: boolean }>({
    x: -9999,
    y: -9999,
    inside: false,
  });
  const rafRef = useRef<number | null>(null);
  const canHoverRef = useRef(false);
  const rippleIdRef = useRef(0);

  const { lowPower, weakDevice } = useLowPowerTier(prefersReducedMotion);
  const [spotlightVisible, setSpotlightVisible] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [revealInstant, setRevealInstant] = useState<boolean>(prefersReducedMotion);
  const [revealArmed, setRevealArmed] = useState<boolean>(prefersReducedMotion);
  const [ripples, setRipples] = useState<TapRipple[]>([]);
  const [wordmarkRipples, setWordmarkRipples] = useState<TapRipple[]>([]);
  const touchActiveRef = useRef(false);

  const setRefs = (el: HTMLElement | null) => {
    localRef.current = el;
    if (stageRef) {
      stageRef.current = el;
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      canHoverRef.current = !coarseQuery.matches && !reducedQuery.matches;
      if (!canHoverRef.current) {
        setSpotlightVisible(false);
        pointerRef.current.inside = false;
      }
    };
    update();
    coarseQuery.addEventListener?.("change", update);
    reducedQuery.addEventListener?.("change", update);
    return () => {
      coarseQuery.removeEventListener?.("change", update);
      reducedQuery.removeEventListener?.("change", update);
    };
  }, []);

  // Measure wordmark width for scan-line sweep and cache letter centers for zero-thrash physics
  useEffect(() => {
    if (!active || typeof window === "undefined") return;

    const measure = () => {
      const wm = wordmarkRef.current;
      if (wm) {
        const w = Math.max(180, Math.round(wm.getBoundingClientRect().width));
        wm.style.setProperty("--wordmark-w", `${w}px`);
      }
      if (!lowPower && !prefersReducedMotion) {
        letterCentersRef.current = letterOuterRefs.current.map((el) => {
          if (!el) return { cx: 0, cy: 0 };
          const r = el.getBoundingClientRect();
          return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
        });
      }
    };

    const raf = window.requestAnimationFrame(measure);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [active, revealKey, lowPower, prefersReducedMotion]);

  // Reset transforms whenever hero leaves or low-power mode turns on
  useEffect(() => {
    if (!active || lowPower) {
      letterOuterRefs.current.forEach((el) => {
        if (el) {
          el.style.transform = "translate3d(0px, 0px, 0) rotate(0deg)";
        }
      });
    }
  }, [active, lowPower]);

  // Re-run redaction reveal on each landing entry, armed cleanly after first paint via rAF
  useEffect(() => {
    if (!active) {
      setSpotlightVisible(false);
      setIsDragging(false);
      setRevealArmed(false);
      touchActiveRef.current = false;
      pointerRef.current.inside = false;
      if (buttonRef.current) {
        buttonRef.current.style.transform = "";
      }
      return;
    }

    if (prefersReducedMotion) {
      setRevealInstant(true);
      setRevealArmed(true);
      return;
    }

    setRevealInstant(false);
    setRevealArmed(false);

    let rafInner: number | null = null;
    const rafOuter = window.requestAnimationFrame(() => {
      rafInner = window.requestAnimationFrame(() => {
        setRevealArmed(true);
      });
    });

    const completeInstantly = (e: Event) => {
      if (
        e.target instanceof Element &&
        e.target.closest(".vx-hero-wordmark")
      ) {
        return;
      }
      setRevealArmed(true);
      setRevealInstant(true);
    };

    window.addEventListener("pointerdown", completeInstantly, { passive: true, once: true });
    window.addEventListener("keydown", completeInstantly, { passive: true, once: true });
    window.addEventListener("wheel", completeInstantly, { passive: true, once: true });
    window.addEventListener("touchstart", completeInstantly, { passive: true, once: true });

    return () => {
      window.cancelAnimationFrame(rafOuter);
      if (rafInner !== null) window.cancelAnimationFrame(rafInner);
      window.removeEventListener("pointerdown", completeInstantly);
      window.removeEventListener("keydown", completeInstantly);
      window.removeEventListener("wheel", completeInstantly);
      window.removeEventListener("touchstart", completeInstantly);
    };
  }, [active, revealKey, prefersReducedMotion]);

  // Listen for global paste events while on the landing stage
  useEffect(() => {
    if (!active || !onPasteOnLanding || typeof window === "undefined") return;

    const handleWindowPaste = (e: ClipboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')
      ) {
        return;
      }
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        e.preventDefault();
        onPasteOnLanding({ file: files[0] });
        return;
      }
      const text = e.clipboardData?.getData("text")?.trim();
      if (text) {
        e.preventDefault();
        onPasteOnLanding({ text });
      }
    };

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [active, onPasteOnLanding]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const resetLetterPhysics = () => {
    letterOuterRefs.current.forEach((el) => {
      if (!el) return;
      el.style.transition = "transform 460ms cubic-bezier(0.22, 1.4, 0.36, 1)";
      el.style.transform = "translate3d(0px, 0px, 0) rotate(0deg)";
    });
  };

  const measureLetterCenters = () => {
    letterCentersRef.current = letterOuterRefs.current.map((el) => {
      if (!el) return { cx: 0, cy: 0 };
      const r = el.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    });
  };

  const applyLetterPhysics = (clientX: number, clientY: number) => {
    const centers = letterCentersRef.current;
    letterOuterRefs.current.forEach((el, idx) => {
      if (!el || !centers[idx]) return;
      const dx = centers[idx].cx - clientX;
      const dy = centers[idx].cy - clientY;
      const dist = Math.hypot(dx, dy);
      if (dist >= LETTER_RADIUS_PX || dist < 0.001) {
        el.style.transition = "transform 460ms cubic-bezier(0.22, 1.4, 0.36, 1)";
        el.style.transform = "translate3d(0px, 0px, 0) rotate(0deg)";
        return;
      }
      const force = 1 - dist / LETTER_RADIUS_PX;
      const eased = force * force;
      const pushX = Math.max(
        -MAX_LETTER_PUSH_PX,
        Math.min(MAX_LETTER_PUSH_PX, (dx / dist) * MAX_LETTER_PUSH_PX * eased)
      );
      const pushY = Math.max(
        -MAX_LETTER_PUSH_PX,
        Math.min(MAX_LETTER_PUSH_PX, (dy / dist) * MAX_LETTER_PUSH_PX * eased)
      );
      const tilt = Math.max(
        -MAX_LETTER_TILT_DEG,
        Math.min(MAX_LETTER_TILT_DEG, (dx / LETTER_RADIUS_PX) * MAX_LETTER_TILT_DEG * 2 * eased)
      );
      el.style.transition = "transform 110ms linear";
      el.style.transform = `translate3d(${pushX.toFixed(2)}px, ${pushY.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    });
  };

  const scheduleInteractionFrame = (clientX: number, clientY: number) => {
    const section = localRef.current;
    if (!section) return;
    const rect = section.getBoundingClientRect();
    pointerRef.current = { x: clientX - rect.left, y: clientY - rect.top, inside: true };

    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const targetSection = localRef.current;
      if (!targetSection) return;

      targetSection.style.setProperty("--mouse-x", `${pointerRef.current.x.toFixed(1)}px`);
      targetSection.style.setProperty("--mouse-y", `${pointerRef.current.y.toFixed(1)}px`);

      if (!lowPower && !prefersReducedMotion) {
        const canvas = targetSection.querySelector<HTMLCanvasElement>(
          '[data-testid="hero-dot-canvas"]'
        );
        canvas?.dispatchEvent(new Event("vx-pointer-wake"));
        applyLetterPhysics(clientX, clientY);
      }
    });
  };

  const handleSectionPointerEnter = () => {
    if (!active || !canHoverRef.current || lowPower) return;
    measureLetterCenters();
  };

  const handleSectionMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!active || !canHoverRef.current || !localRef.current) return;
    if (!spotlightVisible) {
      setSpotlightVisible(true);
    }
    scheduleInteractionFrame(e.clientX, e.clientY);
  };

  const handleSectionMouseLeave = () => {
    setSpotlightVisible(false);
    pointerRef.current.inside = false;
    if (!lowPower) {
      const canvas = localRef.current?.querySelector<HTMLCanvasElement>('[data-testid="hero-dot-canvas"]');
      canvas?.dispatchEvent(new Event("vx-pointer-wake"));
      resetLetterPhysics();
    }
  };

  const handleWordmarkTouchStart = (e: React.TouchEvent<HTMLHeadingElement>) => {
    if (!active || prefersReducedMotion) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchActiveRef.current = true;
    measureLetterCenters();
    setSpotlightVisible(true);
    scheduleInteractionFrame(touch.clientX, touch.clientY);

    const wm = wordmarkRef.current;
    if (wm) {
      const rect = wm.getBoundingClientRect();
      const size = Math.max(88, Math.min(140, Math.round(rect.height * 1.15)));
      const id = ++rippleIdRef.current;
      setWordmarkRipples((prev) => [
        ...prev.slice(-2),
        {
          id,
          x: touch.clientX - rect.left - size / 2,
          y: touch.clientY - rect.top - size / 2,
          size,
        },
      ]);
    }
  };

  const handleWordmarkTouchMove = (e: React.TouchEvent<HTMLHeadingElement>) => {
    if (!active || prefersReducedMotion || !touchActiveRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    scheduleInteractionFrame(touch.clientX, touch.clientY);
  };

  const handleWordmarkTouchEnd = () => {
    touchActiveRef.current = false;
    setSpotlightVisible(false);
    pointerRef.current.inside = false;
    if (!lowPower && !prefersReducedMotion) {
      const canvas = localRef.current?.querySelector<HTMLCanvasElement>('[data-testid="hero-dot-canvas"]');
      canvas?.dispatchEvent(new Event("vx-pointer-wake"));
    }
    resetLetterPhysics();
  };

  const handleButtonMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!canHoverRef.current || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const rawX = (e.clientX - (rect.left + rect.width / 2)) * 0.22;
    const rawY = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
    const dx = Math.max(-MAX_MAGNET_PX, Math.min(MAX_MAGNET_PX, rawX));
    const dy = Math.max(-MAX_MAGNET_PX, Math.min(MAX_MAGNET_PX, rawY));
    buttonRef.current.style.transition =
      "transform 90ms linear, background-color 200ms ease, box-shadow 200ms ease";
    buttonRef.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  };

  const handleButtonMouseLeave = () => {
    if (!buttonRef.current) return;
    buttonRef.current.style.transition =
      "transform 420ms cubic-bezier(0.22, 1.4, 0.36, 1), background-color 200ms ease, box-shadow 200ms ease";
    buttonRef.current.style.transform = "";
  };

  const handleButtonPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "touch" && buttonRef.current) {
      buttonRef.current.style.transform = "";
    }
    if (prefersReducedMotion || e.pointerType !== "touch" || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const id = ++rippleIdRef.current;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!active) return;
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    if (!active) return;
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && onDropFileOnLanding) {
      onDropFileOnLanding(file);
      return;
    }
    const text = e.dataTransfer?.getData("text")?.trim();
    if (text && onPasteOnLanding) {
      onPasteOnLanding({ text });
    }
  };

  const handleSkipClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    (onSkipToScanner || onLaunchWorkspace)?.();
  };

  return (
    <section
      ref={setRefs}
      tabIndex={active ? -1 : undefined}
      data-testid="veridex-launch-hero"
      data-low-power={lowPower ? "true" : "false"}
      aria-label="Veridex Launch Stage"
      aria-hidden={!active}
      onMouseEnter={handleSectionPointerEnter}
      onMouseMove={handleSectionMouseMove}
      onMouseLeave={handleSectionMouseLeave}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`vx-morph-stage fixed inset-0 z-30 w-full min-h-screen flex flex-col items-center justify-between overflow-hidden bg-[#faf9f6] text-[#141413] px-4 sm:px-8 py-5 sm:py-8 touch-pan-y transition-all duration-[650ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform outline-none ${
        active
          ? "opacity-100 scale-100 pointer-events-auto"
          : "opacity-0 scale-[0.96] pointer-events-none"
      } ${revealInstant ? "vx-reveal-instant" : !revealArmed ? "vx-reveal-pending" : ""} ${
        isDragging ? "ring-2 ring-inset ring-[#1D5FBF] bg-[#f2f0ea]" : ""
      }`}
    >
      {/* Dot grid: interactive 2D canvas on capable devices, lightweight static CSS grid on low-power */}
      {lowPower ? (
        <div
          aria-hidden="true"
          data-testid="hero-dot-static"
          className="pointer-events-none absolute inset-0 opacity-[0.24]"
          style={{
            backgroundImage: "radial-gradient(#141413 0.75px, transparent 0.75px)",
            backgroundSize: "28px 28px",
          }}
        />
      ) : (
        <DotGridCanvas
          active={active}
          weakDevice={weakDevice}
          pointerRef={pointerRef}
        />
      )}

      {/* Cursor-following soft warm radial spotlight (600px circle) */}
      <div
        aria-hidden="true"
        data-testid="hero-cursor-spotlight"
        className={`pointer-events-none absolute inset-0 vx-hero-spotlight ${
          spotlightVisible ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        key={revealKey}
        className="relative z-10 flex w-full max-w-6xl flex-1 flex-col items-center justify-between"
      >
        {/* Top Bar: Skip to scanner | Status pill | Panic CTA */}
        <div className="w-full flex items-center justify-between gap-3">
          <a
            href="#scan"
            data-testid="skip-to-scanner-link"
            onClick={handleSkipClick}
            className="inline-flex min-h-[40px] items-center rounded-full px-3 text-xs font-medium text-[#141413]/70 hover:text-[#141413] hover:bg-[#f2f0ea] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF]"
          >
            Skip to scanner
          </a>

          <div
            className="vx-line-rise hidden sm:inline-flex items-center gap-2.5 rounded-full border border-[#141413]/12 bg-white px-4 py-1.5 shadow-2xs"
            style={{ animationDelay: "740ms" }}
          >
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0F6B45]" />
            </span>
            <span className="font-mono text-[11px] font-semibold tracking-[0.14em] uppercase text-[#141413]/75">
              Zero-Retention Forensic Engine • India
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenThreatIntel && (
              <button
                type="button"
                data-testid="landing-threat-bell"
                onClick={onOpenThreatIntel}
                aria-label="Open live cyber and scam advisories"
                title="Live Cyber & Scam Advisories"
                className="relative inline-flex h-[40px] w-[40px] items-center justify-center rounded-[8px] border border-[#141413]/14 bg-white text-[#141413]/80 hover:text-[#141413] hover:border-[#141413]/35 transition-[transform,color,background-color,border-color] duration-150 active:scale-[0.97] shrink-0 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF]"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                {hasUnreadThreatIntel && (
                  <span
                    aria-hidden="true"
                    data-testid="threat-bell-dot"
                    className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#B3122F] ring-2 ring-white"
                  />
                )}
              </button>
            )}

            {onOpenPanicMode && (
              <button
                type="button"
                data-testid="landing-panic-btn"
                onClick={() => {
                  triggerHaptic(12);
                  onOpenPanicMode();
                }}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[8px] border border-[#B3122F] bg-[#B3122F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#990F28] transition-[transform,color,background-color,border-color] duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B3122F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf9f6]"
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Panic Mode</span>
              </button>
            )}
          </div>
        </div>

        {/* Centerpiece Editorial Brand Typography */}
        <div className="relative my-auto flex flex-col items-center text-center max-w-3xl space-y-6">
          {/* Decorative 8-dot ring behind the wordmark (skipped on low-power tier) */}
          {!lowPower && <EngineOrbit />}

          <div
            className="relative z-10 vx-line-rise sm:hidden inline-flex items-center gap-2 rounded-full border border-[#141413]/12 bg-white px-3.5 py-1.5 shadow-2xs"
            style={{ animationDelay: "740ms" }}
          >
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0F6B45]" aria-hidden="true" />
            <span className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase text-[#141413]/75">
              Zero-Retention Forensic Engine
            </span>
          </div>

          <h1
            ref={wordmarkRef}
            aria-label="Veridex"
            onTouchStart={handleWordmarkTouchStart}
            onTouchMove={handleWordmarkTouchMove}
            onTouchEnd={handleWordmarkTouchEnd}
            onTouchCancel={handleWordmarkTouchEnd}
            className="vx-hero-wordmark relative z-10 font-display text-6xl sm:text-8xl lg:text-[116px] font-bold tracking-[-0.04em] leading-[0.98] text-[#141413] select-none touch-none flex items-baseline justify-center"
          >
            {wordmarkRipples.map((r) => (
              <span
                key={`wm-rip-${r.id}`}
                aria-hidden="true"
                onAnimationEnd={() =>
                  setWordmarkRipples((prev) => prev.filter((item) => item.id !== r.id))
                }
                className="vx-wordmark-ripple pointer-events-none absolute z-0 rounded-full bg-[#141413]/12"
                style={{
                  left: r.x,
                  top: r.y,
                  width: r.size,
                  height: r.size,
                }}
              />
            ))}
            {BRAND_LETTERS.map((char, idx) => (
              <span
                key={`${char}-${idx}`}
                ref={(el) => {
                  letterOuterRefs.current[idx] = el;
                }}
                aria-hidden="true"
                className="inline-block will-change-transform"
              >
                <span className="relative inline-block overflow-hidden align-bottom py-[0.06em] -my-[0.06em]">
                  <span
                    className="vx-letter-reveal inline-block"
                    style={{ animationDelay: `${idx * 45 + 80}ms` }}
                  >
                    {char}
                  </span>
                  <span
                    aria-hidden="true"
                    className="vx-redaction-bar"
                    style={{ animationDelay: `${idx * 45 + 60}ms` }}
                  />
                </span>
              </span>
            ))}

            {/* Clip-path invert overlay & sweeping 2px ink scan line */}
            {!prefersReducedMotion && (
              <>
                <span
                  aria-hidden="true"
                  data-testid="hero-scan-invert"
                  className="vx-scan-invert flex items-baseline justify-center"
                  style={{ animationDelay: `${SCAN_LINE_DELAY_MS}ms` }}
                >
                  {BRAND_LETTERS.map((char, idx) => (
                    <span
                      key={`inv-${char}-${idx}`}
                      className="inline-block overflow-hidden align-bottom py-[0.06em] -my-[0.06em]"
                    >
                      <span className="inline-block">{char}</span>
                    </span>
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  data-testid="hero-scan-line"
                  className="vx-scan-line"
                  style={{ animationDelay: `${SCAN_LINE_DELAY_MS}ms` }}
                />
              </>
            )}
          </h1>

          <DecodeSubtitle
            text={SUBTITLE_TEXT}
            revealKey={revealKey}
            active={active}
            instant={revealInstant || lowPower}
            delayMs={820}
            className="relative z-10 vx-line-rise text-base sm:text-xl font-normal tracking-tight text-[#141413]/70 max-w-lg leading-relaxed"
          />

          <div
            className="relative z-10 vx-line-rise pt-2 flex flex-col items-center gap-3"
            style={{ animationDelay: "900ms" }}
          >
            <button
              ref={buttonRef}
              type="button"
              data-testid="hero-launch-workspace"
              onClick={() => {
                triggerHaptic(12);
                onLaunchWorkspace?.();
              }}
              onMouseMove={handleButtonMouseMove}
              onMouseLeave={handleButtonMouseLeave}
              onPointerDown={handleButtonPointerDown}
              className="group relative overflow-hidden inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-full bg-[#141413] px-8 py-3.5 text-sm font-semibold tracking-tight text-[#faf9f6] shadow-md shadow-[#141413]/12 hover:bg-[#1D5FBF] hover:shadow-lg hover:shadow-[#1D5FBF]/20 transition-transform duration-150 active:scale-[0.97] cursor-pointer will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf9f6]"
            >
              {ripples.map((r) => (
                <span
                  key={r.id}
                  aria-hidden="true"
                  onAnimationEnd={() =>
                    setRipples((prev) => prev.filter((item) => item.id !== r.id))
                  }
                  className="vx-tap-ripple pointer-events-none absolute rounded-full bg-white/40"
                  style={{
                    left: r.x,
                    top: r.y,
                    width: r.size,
                    height: r.size,
                  }}
                />
              ))}
              <span className="relative z-10">Launch Workspace</span>
              <ArrowRight
                className="relative z-10 w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Subtle Scroll / Paste Hint Footer */}
        <div
          className="vx-line-rise font-mono text-[11px] uppercase tracking-[0.14em] text-[#141413]/45 text-center"
          style={{ animationDelay: "960ms" }}
        >
          {isDragging
            ? "Release file to open & scan"
            : "Scroll, paste a message, or drop a file to scan"}
        </div>
      </div>
    </section>
  );
}



