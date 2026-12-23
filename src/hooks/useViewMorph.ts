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
export const MORPH_COOLDOWN_MS = 450;
export const WHEEL_THRESHOLD_PX = 40;
export const WHEEL_IDLE_RESET_MS = 120;
export const SWIPE_THRESHOLD_PX = 60;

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
  while (el && el !== document.body) {
    if (el.scrollTop > 0) {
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

  // Trackpad inertia guard state
  const lastWheelAtRef = useRef(0);
  const lastWheelDirRef = useRef<1 | -1 | 0>(0);
  const wheelGestureConsumedRef = useRef(false);

  // Touch swipe state (passive listeners only)
  const touchStartRef = useRef<{
    x: number;
    y: number;
    scrollY: number;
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
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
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
          options.onAfterSwitch?.();
        });
      }

      morphTimerRef.current = window.setTimeout(() => {
        morphTimerRef.current = null;
        isMorphingRef.current = false;
        setIsMorphing(false);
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

  // Passive gesture listeners (disabled completely under prefers-reduced-motion)
  useEffect(() => {
    if (disabled || prefersReducedMotion || typeof window === 'undefined') return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      const now = Date.now();
      const dir: 1 | -1 = e.deltaY > 0 ? 1 : -1;
      const gap = now - lastWheelAtRef.current;
      const isFreshGesture =
        gap >= WHEEL_IDLE_RESET_MS || dir !== lastWheelDirRef.current;

      lastWheelAtRef.current = now;
      lastWheelDirRef.current = dir;

      if (isFreshGesture) {
        wheelGestureConsumedRef.current = false;
      }

      if (
        wheelGestureConsumedRef.current ||
        isMorphingRef.current ||
        now - lastMorphAtRef.current < MORPH_COOLDOWN_MS
      ) {
        return;
      }

      if (viewRef.current === 'landing') {
        if (e.deltaY > WHEEL_THRESHOLD_PX) {
          wheelGestureConsumedRef.current = true;
          morphTo('workspace', { source: 'gesture' });
        }
        return;
      }

      if (
        viewRef.current === 'workspace' &&
        window.scrollY <= 0 &&
        e.deltaY < -WHEEL_THRESHOLD_PX &&
        !shouldIgnoreGestureTarget(e.target)
      ) {
        wheelGestureConsumedRef.current = true;
        morphTo('landing', { source: 'gesture' });
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        scrollY: window.scrollY,
        ignore:
          viewRef.current === 'workspace'
            ? shouldIgnoreGestureTarget(e.target)
            : false,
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
        morphTo('workspace', { source: 'gesture' });
        return;
      }

      if (
        viewRef.current === 'workspace' &&
        start.scrollY <= 0 &&
        window.scrollY <= 0 &&
        dy >= SWIPE_THRESHOLD_PX
      ) {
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

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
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
