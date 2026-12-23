import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUp, Download, Lock, PhoneCall, Smartphone, X } from 'lucide-react';
import { MagneticButton } from './MagneticButton';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getInstallInstructions } from '../utils/pwa';
import { useLanguage } from '../contexts/LanguageContext';

gsap.registerPlugin(ScrollTrigger);

interface CinematicFooterProps {
  onOpenRecovery: () => void;
  onOpenPrivacy: () => void;
}

const MARQUEE_COPY =
  'Zero-Retention RAM Scan ✦ Ed25519 Signed Proof ✦ 1930 Rapid Response ✦ On-Device PII Scrub ✦ 7 Indian Languages';

export const CinematicFooter: React.FC<CinematicFooterProps> = ({
  onOpenRecovery,
  onOpenPrivacy,
}) => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement | null>(null);
  const wordRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const wordEl = wordRef.current;
    const actionsEl = actionsRef.current;
    if (!section || !wordEl || !actionsEl || typeof window === 'undefined') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      gsap.set(wordEl, { yPercent: 0, opacity: 1, scale: 1 });
      gsap.set(actionsEl, { y: 0, opacity: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        wordEl,
        { yPercent: 28, opacity: 0.15, scale: 0.96 },
        {
          yPercent: 0,
          opacity: 1,
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom bottom',
            scrub: 0.7,
          },
        }
      );

      gsap.fromTo(
        actionsEl,
        { y: 20, opacity: 0.6 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 85%',
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => {
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    if (!showInstallGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInstallGuide(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showInstallGuide]);

  const handleInstallAction = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome !== 'unavailable') return;
    }
    setShowInstallGuide(true);
  };

  const handleBackToTop = () => {
    if (typeof window === 'undefined') return;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  const guide = getInstallInstructions(platform);

  const installModal =
    showInstallGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cinematic-install-guide-title"
            data-testid="cinematic-install-modal"
            onClick={() => setShowInstallGuide(false)}
            className="fixed inset-0 z-[75] flex items-center justify-center bg-[#141413]/45 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-[#141413]/15 bg-[#faf9f6] p-6 shadow-2xl text-[#141413]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1D5FBF]/30 bg-white">
                    <Smartphone className="h-4 w-4 text-[#1D5FBF]" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 id="cinematic-install-guide-title" className="text-base font-bold text-[#141413]">
                      {guide.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#141413]/65">{guide.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInstallGuide(false)}
                  aria-label="Close install instructions"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#141413]/60 hover:bg-[#f2f0ea] hover:text-[#141413] transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5">
                {guide.steps.map((step, index) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 rounded-xl border border-[#141413]/12 bg-white px-3 py-2.5"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1D5FBF]/12 text-xs font-bold text-[#1D5FBF] tabular-nums">
                      {index + 1}
                    </span>
                    <span className="text-xs leading-relaxed text-[#141413]">{step}</span>
                  </li>
                ))}
              </ol>

              <p className="mt-3 text-xs leading-relaxed text-[#141413]/65">{guide.note}</p>

              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#141413] py-2.5 text-sm font-bold text-[#faf9f6] hover:bg-[#2a2a28] transition-colors"
              >
                {t('pwa.gotIt')}
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <section
        ref={sectionRef}
        data-testid="cinematic-footer"
        aria-label="Veridex Curtain Footer"
        className="no-print relative overflow-hidden border-t border-[#141413]/12 bg-[#faf9f6] text-[#141413] min-h-[80vh] flex flex-col justify-between"
      >
        {/* Faint Grid Mask + Soft Glow */}
        <div
          aria-hidden="true"
          className="vx-grid-mask pointer-events-none absolute inset-0 opacity-85"
        />
        <div
          aria-hidden="true"
          className="vx-aurora-glow pointer-events-none absolute left-1/2 top-[22%] h-[340px] w-[min(92vw,760px)] -translate-x-1/2 rounded-full"
        />

        {/* Subtle Top Marquee Strip */}
        <div
          data-testid="cinematic-marquee"
          className="vx-marquee-container relative z-10 w-full overflow-hidden border-b border-[#141413]/12 bg-[#f2f0ea]/80 py-3"
        >
          <div className="vx-marquee-track font-mono text-[11px] sm:text-xs font-medium tracking-[0.12em] text-[#141413]/65 uppercase">
            <span className="shrink-0 px-6">{MARQUEE_COPY}</span>
            <span className="shrink-0 px-6" aria-hidden="true">
              {MARQUEE_COPY}
            </span>
            <span className="shrink-0 px-6" aria-hidden="true">
              {MARQUEE_COPY}
            </span>
            <span className="shrink-0 px-6" aria-hidden="true">
              {MARQUEE_COPY}
            </span>
          </div>
        </div>

        {/* Center Action Stage: Magnetic Frosted Glass Pills */}
        <div
          ref={actionsRef}
          className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center justify-center px-4 sm:px-6 py-12 sm:py-16 text-center space-y-6"
        >
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1D5FBF]">
            Verification Without Exposure · Zero-Retention Citizen Defense
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 w-full max-w-3xl">
            <MagneticButton>
              <button
                type="button"
                data-testid="cinematic-install-app"
                onClick={handleInstallAction}
                className="vx-glass-pill vx-glass-pill-dark inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF]"
              >
                <Download className="h-4 w-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                <span>{isInstalled ? 'Install App (Guide)' : 'Install App'}</span>
              </button>
            </MagneticButton>

            <MagneticButton>
              <button
                type="button"
                data-testid="cinematic-emergency-recovery"
                onClick={onOpenRecovery}
                className="vx-glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#B3122F] hover:bg-[#961028] border-[#B3122F] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B3122F]"
              >
                <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Emergency 1930 Recovery</span>
              </button>
            </MagneticButton>

            <MagneticButton>
              <button
                type="button"
                data-testid="cinematic-privacy-zero"
                onClick={onOpenPrivacy}
                className="vx-glass-pill vx-glass-pill-dark inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF]"
              >
                <Lock className="h-4 w-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                <span>Privacy &amp; Zero-Retention</span>
              </button>
            </MagneticButton>

            <MagneticButton>
              <button
                type="button"
                data-testid="cinematic-back-to-top"
                onClick={handleBackToTop}
                className="vx-glass-pill vx-glass-pill-dark inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF]"
              >
                <ArrowUp className="h-4 w-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                <span>Back to Top</span>
              </button>
            </MagneticButton>
          </div>
        </div>

        {/* Giant Parallax Curtain Wordmark */}
        <div className="relative z-10 w-full overflow-hidden px-2 pt-4 pb-6 sm:pb-8 select-none pointer-events-none">
          <div
            ref={wordRef}
            data-testid="cinematic-parallax-word"
            aria-hidden="true"
            className="mx-auto text-center font-display font-semibold tracking-[-0.04em] leading-[0.84] text-[19.5vw] sm:text-[17.5vw] lg:text-[15.5vw] bg-gradient-to-b from-[#141413]/14 via-[#141413]/6 to-transparent bg-clip-text text-transparent"
          >
            VERIDEX
          </div>
        </div>
      </section>

      {installModal}
    </>
  );
};
