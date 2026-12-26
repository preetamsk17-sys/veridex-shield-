import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { flushSync } from 'react-dom';

export type MorphView = 'landing' | 'workspace';

export type MorphSource = 'gesture' | 'button' | 'handoff';

export interface MorphOptions {
  source?: MorphSource;
  onBeforeSwitch?: () => void;
  onAfterSwitch?: () => void;
}

export const MORPH_DURATION_MS = 650;
export const MORPH_COOLDOWN_MS = 700;
export const WHEEL_THRESHOLD_PX = 40;
export const WHEEL_IDLE_RESET_MS = 140;
export const WHEEL_BRAKE_MAX_MS = 950;
export const TOP_PAUSE_MS = 220;
export const SWIPE_THRESHOLD_PX = 52;
export const SWIPE_TOP_PAUSE_MS = 180;

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
    ready: Promise<void>;
  };
};

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
  } catch {
    // Ignore unsupported matchMedia errors
  }
  return Boolean((window.navigator as { standalone?: boolean }).standalone);
}

function hasShareTargetParams(): boolean {
  if (typeof window === 'undefined') return false;
  const sp = new URLSearchParams(window.location.search);
  return Boolean(
    sp.get('share_title') ||
      sp.get('title') ||
      sp.get('share_text') ||
      sp.get('text') ||
      sp.get('share_url') ||
      sp.get('url')
  );
}

function hasScanHash(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  return hash === '#scan' || hash.startsWith('#scan?');
}

function normalizeWheelDeltaY(e: WheelEvent): number {
  if (e.deltaMode === 1) {
    return e.deltaY * 16;
  }
  if (e.deltaMode === 2) {
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    return e.deltaY * (vh || 800);
  }
  return e.deltaY;
}

function snapWindowToTop(): void {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } catch {
    window.scrollTo(0, 0);
  }
}

function canInnerScrollInDirection(target: EventTarget | null, dir: 1 | -1): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.closest(
      '[role="dialog"], [aria-modal="true"], [data-testid="ai-helper-drawer"], input, textarea, select, [contenteditable="true"]'
    )
  ) {
    return true;
  }
  let el: HTMLElement | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.scrollHeight > el.clientHeight + 1) {
      const overflowY = window.getComputedStyle(el).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        if (dir < 0 && el.scrollTop > 0) {
          return true;
        }
        if (dir > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) {
          return true;
        }
      }
    }
    el = el.parentElement;
  }
  return false;
}

function shouldIgnoreGestureTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.closest(
      '[role="dialog"], [aria-modal="true"], [data-testid="ai-helper-drawer"], input, textarea, select, [contenteditable="true"]'
    )
  ) {
    return true;
  }
  let el: HTMLElement | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight + 1) {
      const overflowY = window.getComputedStyle(el).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

export interface UseViewMorphConfig {
  forceWorkspaceOnInit?: boolean;
  disabled?: boolean;
  landingRef?: RefObject<HTMLElement | null>;
  onEnterWorkspace?: () => void;
  onReturnLanding?: () => void;
}

export function useViewMorph({
  forceWorkspaceOnInit = false,
  disabled = false,
  landingRef,
  onEnterWorkspace,
  onReturnLanding,
}: UseViewMorphConfig = {}) {
  const [view, setView] = useState<MorphView>(() => {
    if (forceWorkspaceOnInit) return 'workspace';
    if (isStandalonePwa() || hasShareTargetParams() || hasScanHash()) {
      return 'workspace';
    }
    return 'landing';
  });

  const [revealKey, setRevealKey] = useState(0);
  const [isMorphing, setIsMorphing] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  const viewRef = useRef<MorphView>(view);
  const reducedRef = useRef(prefersReducedMotion);
  const isMorphingRef = useRef(false);
  const lastMorphAtRef = useRef(0);
  const morphTimerRef = useRef<number | null>(null);

  // Trackpad inertia & scroll-brake guard state
  const lastWheelAtRef = useRef(0);
  const lastWheelDirRef = useRef<1 | -1 | 0>(0);
  const wheelAccumDeltaRef = useRef(0);
  const wheelGestureConsumedRef = useRef(false);
  const brakeUntilRef = useRef(0);
  const brakeDirRef = useRef<1 | -1 | 0>(0);
  const wasAboveTopRef = useRef(false);
  const reachedTopAtRef = useRef(0);
  const topReachedBySameGestureRef = useRef(false);

  // Touch swipe state (passive listeners only)
  const touchStartRef = useRef<{
    x: number;
    y: number;
    scrollY: number;
    reachedTopAt: number;
    ignore: boolean;
  } | null>(null);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    reducedRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => {
      setPrefersReducedMotion(mq.matches);
    };
    handleChange();
    mq.addEventListener?.('change', handleChange);
    return () => {
      mq.removeEventListener?.('change', handleChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (morphTimerRef.current !== null) {
        window.clearTimeout(morphTimerRef.current);
      }
      if (typeof document !== 'undefined') {
        delete document.documentElement.dataset.scrollBrake;
      }
    };
  }, []);

  const morphTo = useCallback(
    (nextView: MorphView, options: MorphOptions = {}) => {
      const source: MorphSource = options.source ?? 'button';
      if (viewRef.current === nextView) {
        options.onAfterSwitch?.();
        return;
      }

      const now = Date.now();
      if (source !== 'handoff') {
        if (isMorphingRef.current) return;
        if (!reducedRef.current && now - lastMorphAtRef.current < MORPH_COOLDOWN_MS) {
          return;
        }
      }

      options.onBeforeSwitch?.();
      lastMorphAtRef.current = now;
      viewRef.current = nextView;

      const applyState = () => {
        setView(nextView);
        if (nextView === 'landing') {
          setRevealKey((prev) => prev + 1);
          onReturnLanding?.();
        } else {
          onEnterWorkspace?.();
        }
        wasAboveTopRef.current = false;
        reachedTopAtRef.current = Date.now();
        snapWindowToTop();
      };

      if (reducedRef.current || typeof document === 'undefined') {
        flushSync(applyState);
        isMorphingRef.current = false;
        setIsMorphing(false);
        options.onAfterSwitch?.();
        return;
      }

      isMorphingRef.current = true;
      setIsMorphing(true);
      document.documentElement.dataset.scrollBrake = 'true';
      if (morphTimerRef.current !== null) {
        window.clearTimeout(morphTimerRef.current);
      }

      const vtDoc = document as ViewTransitionDocument;
      const navBrand = document.querySelector<HTMLElement>('.vx-nav-wordmark');
      const heroWordmark = document.querySelector<HTMLElement>('.vx-hero-wordmark');
      const canShrinkWordmark =
        typeof vtDoc.startViewTransition === 'function' &&
        source !== 'handoff' &&
        Boolean(navBrand && heroWordmark && window.innerWidth >= 768);

      let startedVT = false;
      if (canShrinkWordmark && vtDoc.startViewTransition) {
        document.documentElement.dataset.vtActive = 'true';
        try {
          const transition = vtDoc.startViewTransition(() => {
            flushSync(applyState);
          });
          startedVT = true;
          transition.finished.finally(() => {
            delete document.documentElement.dataset.vtActive;
            options.onAfterSwitch?.();
          });
        } catch {
          delete document.documentElement.dataset.vtActive;
          startedVT = false;
        }
      }

      if (!startedVT) {
        applyState();
        window.requestAnimationFrame(() => {
          snapWindowToTop();
          options.onAfterSwitch?.();
        });
      }

      morphTimerRef.current = window.setTimeout(() => {
        morphTimerRef.current = null;
        isMorphingRef.current = false;
        setIsMorphing(false);
        delete document.documentElement.dataset.scrollBrake;
      }, MORPH_DURATION_MS);
    },
    [onEnterWorkspace, onReturnLanding]
  );

  const openWorkspace = useCallback(
    (options?: MorphOptions) => morphTo('workspace', options),
    [morphTo]
  );

  const returnToLanding = useCallback(
    (options?: MorphOptions) => morphTo('landing', options),
    [morphTo]
  );

  // Sync #scan hash changes while open
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => {
      if (hasScanHash() && viewRef.current !== 'workspace') {
        morphTo('workspace', { source: 'handoff' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [morphTo]);

  // Scroll-brake & threshold-snap gesture listeners (disabled under prefers-reduced-motion)
  useEffect(() => {
    if (disabled || prefersReducedMotion || typeof window === 'undefined') return;

    wasAboveTopRef.current = window.scrollY > 0;
    if (window.scrollY <= 0 && reachedTopAtRef.current === 0) {
      reachedTopAtRef.current = Date.now();
    }

    const onScroll = () => {
      const y = window.scrollY;
      if (y > 0) {
        wasAboveTopRef.current = true;
      } else if (wasAboveTopRef.current) {
        wasAboveTopRef.current = false;
        reachedTopAtRef.current = Date.now();
        // If an upward scroll gesture just arrived at the top of the workspace,
        // consume the tail of that inertia burst so it pauses cleanly at top first.
        if (viewRef.current === 'workspace' && lastWheelDirRef.current === -1) {
          topReachedBySameGestureRef.current = true;
          wheelGestureConsumedRef.current = true;
          wheelAccumDeltaRef.current = 0;
          brakeDirRef.current = -1;
          brakeUntilRef.current = Date.now() + WHEEL_IDLE_RESET_MS * 2;
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      // Never intercept pinch-to-zoom gestures
      if (e.ctrlKey || e.metaKey) return;

      const deltaY = normalizeWheelDeltaY(e);
      if (Math.abs(deltaY) < 2) return;

      const now = Date.now();
      const dir: 1 | -1 = deltaY > 0 ? 1 : -1;
      const gap = now - lastWheelAtRef.current;
      const isFreshGesture =
        gap >= WHEEL_IDLE_RESET_MS || dir !== lastWheelDirRef.current;

      lastWheelAtRef.current = now;
      lastWheelDirRef.current = dir;

      if (isFreshGesture) {
        wheelAccumDeltaRef.current = 0;
        wheelGestureConsumedRef.current = false;
        topReachedBySameGestureRef.current = false;
        if (dir !== brakeDirRef.current || now >= brakeUntilRef.current) {
          brakeUntilRef.current = 0;
          brakeDirRef.current = 0;
        }
      } else if (dir === 1) {
        topReachedBySameGestureRef.current = false;
      }

      // Allow inner scrollable containers, dialogs, and inputs to scroll freely
      if (canInnerScrollInDirection(e.target, dir)) {
        wheelAccumDeltaRef.current = 0;
        return;
      }

      // Smoothly absorb residual inertia from the gesture that just triggered a snap
      // (strictly time-bounded by WHEEL_BRAKE_MAX_MS so scrolling can never get trapped)
      if (
        wheelGestureConsumedRef.current &&
        dir === brakeDirRef.current &&
        now < brakeUntilRef.current
      ) {
        if (e.cancelable) e.preventDefault();
        return;
      }

      // During an active morph transition, gently brake further wheel overshoot
      if (isMorphingRef.current) {
        if (e.cancelable && now < brakeUntilRef.current) {
          e.preventDefault();
        }
        return;
      }

      if (now - lastMorphAtRef.current < MORPH_COOLDOWN_MS) {
        return;
      }

      // Landing Hero -> Workspace threshold snap (stops cleanly at top of AnalyzerWorkbench)
      if (viewRef.current === 'landing') {
        if (dir === 1) {
          wheelAccumDeltaRef.current += deltaY;
          if (wheelAccumDeltaRef.current >= WHEEL_THRESHOLD_PX) {
            wheelAccumDeltaRef.current = 0;
            wheelGestureConsumedRef.current = true;
            brakeDirRef.current = 1;
            brakeUntilRef.current = now + WHEEL_BRAKE_MAX_MS;
            if (e.cancelable) e.preventDefault();
            morphTo('workspace', { source: 'gesture' });
          }
        }
        return;
      }

      // Workspace -> Landing Hero threshold snap (only after resting cleanly at top)
      if (viewRef.current === 'workspace' && window.scrollY <= 0 && dir === -1) {
        if (topReachedBySameGestureRef.current) {
          wheelAccumDeltaRef.current = 0;
          return;
        }
        if (wasAboveTopRef.current || now - reachedTopAtRef.current < TOP_PAUSE_MS) {
          topReachedBySameGestureRef.current = true;
          wheelAccumDeltaRef.current = 0;
          wheelGestureConsumedRef.current = true;
          brakeDirRef.current = -1;
          brakeUntilRef.current = now + TOP_PAUSE_MS;
          if (e.cancelable) e.preventDefault();
          return;
        }
        wheelAccumDeltaRef.current += Math.abs(deltaY);
        if (wheelAccumDeltaRef.current >= WHEEL_THRESHOLD_PX) {
          wheelAccumDeltaRef.current = 0;
          wheelGestureConsumedRef.current = true;
          brakeDirRef.current = -1;
          brakeUntilRef.current = now + WHEEL_BRAKE_MAX_MS;
          if (e.cancelable) e.preventDefault();
          morphTo('landing', { source: 'gesture' });
        }
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        scrollY: window.scrollY,
        reachedTopAt: reachedTopAtRef.current,
        ignore:
          viewRef.current === 'workspace'
            ? shouldIgnoreGestureTarget(e.target)
            : Boolean(
                e.target instanceof HTMLElement &&
                  e.target.closest(
                    '[role="dialog"], [aria-modal="true"], input, textarea, select, [contenteditable="true"]'
                  )
              ),
      };
    };

    const onTouchEnd = (e: TouchEvent) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || start.ignore) return;
      const touch = e.changedTouches[0];
      if (!touch) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dy) < Math.abs(dx) * 1.25) return;

      const now = Date.now();
      if (isMorphingRef.current || now - lastMorphAtRef.current < MORPH_COOLDOWN_MS) {
        return;
      }

      if (viewRef.current === 'landing' && dy <= -SWIPE_THRESHOLD_PX) {
        brakeDirRef.current = 1;
        brakeUntilRef.current = now + MORPH_DURATION_MS;
        morphTo('workspace', { source: 'gesture' });
        return;
      }

      if (
        viewRef.current === 'workspace' &&
        start.scrollY <= 0 &&
        window.scrollY <= 0 &&
        now - start.reachedTopAt >= SWIPE_TOP_PAUSE_MS &&
        dy >= SWIPE_THRESHOLD_PX
      ) {
        brakeDirRef.current = -1;
        brakeUntilRef.current = now + MORPH_DURATION_MS;
        morphTo('landing', { source: 'gesture' });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' || viewRef.current !== 'landing') return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const activeEl = document.activeElement;
      const stageEl = landingRef?.current;
      const stageFocused =
        !activeEl ||
        activeEl === document.body ||
        activeEl === document.documentElement ||
        (stageEl ? stageEl === activeEl || stageEl.contains(activeEl) : false);
      if (!stageFocused) return;
      if (
        activeEl instanceof HTMLElement &&
        activeEl.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      morphTo('workspace', { source: 'gesture' });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [disabled, prefersReducedMotion, landingRef, morphTo]);

  return {
    view,
    workspaceOpen: view === 'workspace',
    revealKey,
    isMorphing,
    prefersReducedMotion,
    morphTo,
    openWorkspace,
    returnToLanding,
  };
}
