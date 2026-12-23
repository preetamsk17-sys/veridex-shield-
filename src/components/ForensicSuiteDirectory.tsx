import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Box, History, Link2Off, ScanSearch, Shield } from 'lucide-react';

interface ForensicSuiteDirectoryProps {
  onSelectScanner: () => void;
  onSelectSocialShield: () => void;
  onSelectLinkKiller: () => void;
  onSelectPipeline3D: () => void;
  onSelectHistory: () => void;
  onOpenSampleDossier?: () => void;
}

export const ForensicSuiteDirectory: React.FC<ForensicSuiteDirectoryProps> = ({
  onSelectScanner,
  onSelectSocialShield,
  onSelectLinkKiller,
  onSelectPipeline3D,
  onSelectHistory,
  onOpenSampleDossier,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  });

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || revealed || typeof window === 'undefined') return;

    if (typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [revealed]);

  const cards = [
    {
      index: '01',
      testId: 'suite-card-scanner',
      title: 'Forensic Scanner',
      subtitle: 'Deepfake & media verification',
      detail: 'Inspect SMS, WhatsApp forwards, voice clips, payment screenshots & .APK binaries.',
      Icon: ScanSearch,
      onClick: onSelectScanner,
    },
    {
      index: '02',
      testId: 'suite-card-social',
      title: 'Social Shield',
      subtitle: 'Social profile & impersonation defense',
      detail: 'Detect executive clone accounts, deepfake video traps & fake trading syndicates.',
      Icon: Shield,
      onClick: onSelectSocialShield,
    },
    {
      index: '03',
      testId: 'suite-card-link-killer',
      title: 'Link Killer',
      subtitle: 'Phishing & malicious URL neutralization',
      detail: 'Trace redirects, registrar abuse contacts & instant RBI Nodal Officer bank freeze notices.',
      Icon: Link2Off,
      onClick: onSelectLinkKiller,
    },
    {
      index: '04',
      testId: 'suite-card-pipeline-history',
      title: '3D Pipeline & History',
      subtitle: 'Deep inspection & saved case dossiers',
      detail: 'Explore live triage stages alongside signed SHA-256 Case Ledger audit logs.',
      Icon: Box,
      onClick: onSelectPipeline3D,
      secondaryAction: {
        label: 'Open Case History',
        onClick: onSelectHistory,
      },
    },
  ];

  return (
    <section
      id="forensic-suite"
      ref={sectionRef}
      data-testid="forensic-suite-section"
      aria-label="Forensic Suite Tools"
      className="w-full bg-[#faf9f6] text-[#141413] border-b border-[#141413]/12 scroll-mt-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-20 space-y-8">
        <div
          className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 transition-all duration-700 ease-out ${
            revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
          }`}
        >
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D5FBF]">
              Forensic Suite
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#141413]">
              Investigation Chambers
            </h2>
            <p className="text-sm text-[#141413]/70 leading-relaxed">
              Launch any citizen cyber-defense module below. PII redaction runs locally on-device before examination.
            </p>
          </div>

          {onOpenSampleDossier && (
            <button
              type="button"
              onClick={onOpenSampleDossier}
              className="group inline-flex min-h-[44px] items-center gap-2 self-start sm:self-auto rounded-xl border border-[#141413]/15 bg-white px-4 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF]/50 hover:text-[#1D5FBF] transition-all duration-200 hover:-translate-y-0.5 shrink-0 cursor-pointer"
            >
              <span>Inspect Sample Dossier</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {cards.map((card, idx) => {
            const Icon = card.Icon;
            return (
              <div
                key={card.index}
                style={{ transitionDelay: `${idx * 100}ms` }}
                className={`transition-all duration-700 ease-out flex ${
                  revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                }`}
              >
                <div className="vx-card-scan-sweep group relative overflow-hidden w-full rounded-2xl border border-[#141413]/12 bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-2xs transition-all duration-200 ease-out hover:-translate-y-1.5 hover:border-[#141413]/40 hover:shadow-md">
                  <button
                    type="button"
                    data-testid={card.testId}
                    onClick={card.onClick}
                    className="text-left space-y-4 w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] rounded-xl"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl border border-[#141413]/10 bg-[#faf9f6] flex items-center justify-center text-[#141413] group-hover:border-[#1D5FBF]/35 group-hover:text-[#1D5FBF] transition-all duration-200">
                        <Icon
                          className="w-4.5 h-4.5 transition-transform duration-200 group-hover:scale-105 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#141413]/45 group-hover:text-[#141413]/75 transition-colors">
                        {card.index}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base font-semibold text-[#141413] group-hover:text-[#1D5FBF] transition-colors">
                        {card.title}
                      </h3>
                      <p className="text-xs font-medium text-[#1D5FBF]">{card.subtitle}</p>
                      <p className="text-xs text-[#141413]/68 leading-relaxed pt-1">{card.detail}</p>
                    </div>

                    <div className="inline-flex items-center gap-1.5 pt-2 text-xs font-semibold text-[#141413] group-hover:text-[#1D5FBF] transition-colors">
                      <span>Launch chamber</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {card.secondaryAction && (
                    <div className="pt-3 border-t border-[#141413]/10">
                      <button
                        type="button"
                        data-testid="suite-card-history-link"
                        onClick={card.secondaryAction.onClick}
                        className="group/sec inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-[#141413]/75 hover:text-[#1D5FBF] transition-colors cursor-pointer"
                      >
                        <History
                          className="w-3.5 h-3.5 transition-transform duration-200 group-hover/sec:translate-x-0.5"
                          aria-hidden="true"
                        />
                        <span>{card.secondaryAction.label}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
