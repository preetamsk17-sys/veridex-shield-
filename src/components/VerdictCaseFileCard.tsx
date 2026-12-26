import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Dna,
  Download,
  ExternalLink,
  HelpCircle,
  ImageDown,
  KeyRound,
  MessageCircle,
  OctagonAlert,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { SupportedLanguage } from '../data/veridexData';
import type { AnalyzedScanEntry } from './AnalyzerWorkbench';
import {
  buildWhatsAppShareHref,
  formatUtcSealTimestamp,
  resolveCaseFilePresentation,
  selectTopPlainReasons,
} from './verdictCaseFileModel';
import { getRecoveryLocalePack } from '../v2/recoveryContent';

interface VerdictCaseFileCardProps {
  entry: AnalyzedScanEntry;
  language: SupportedLanguage;
  localizedVerdictLabel: string;
  localizedSummary: string;
  outOf100Label: string;
  isSpeaking: boolean;
  speakHint: string;
  speakLabel: string;
  stopSpeakLabel: string;
  warnWhatsappLabel: string;
  downloadWarningCardLabel: string;
  savePdfLabel: string;
  reportCybercrimeLabel: string;
  dnaLabel: string;
  dnaMatchLabel: string;
  dnaReportsLabel?: string;
  onReadAloud: () => void;
  onDownloadWhatsAppCard: () => void;
  onDownloadPdf: () => void;
  onNewCheck: () => void;
  onOpenVerifyLedger?: (ledgerId: string) => void;
  onOpenRecovery?: () => void;
  quickActionBar?: React.ReactNode;
  forensicAppendix?: React.ReactNode;
}

function CaseFileRiskMeter({
  caseKey,
  score,
  inkColor,
  outOf100Label,
  isHighRisk = false,
}: {
  caseKey: string;
  score: number;
  inkColor: string;
  outOf100Label: string;
  isHighRisk?: boolean;
}) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const [animatedValue, setAnimatedValue] = useState<number>(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return clamped;
    }
    return 0;
  });
  const [pulseActive, setPulseActive] = useState<boolean>(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setAnimatedValue(clamped);
      setPulseActive(false);
      return;
    }

    setPulseActive(false);
    setAnimatedValue(0);

    let rafId = 0;
    const durationMs = 600;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = clamped * eased;
      setAnimatedValue(current);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setAnimatedValue(clamped);
        setPulseActive(true);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [caseKey, clamped]);

  const displayScore = Math.round(animatedValue);
  const dashOffset = circumference - (animatedValue / 100) * circumference;
  const isCounting = displayScore < clamped;

  return (
    <div
      data-testid="casefile-risk-meter"
      data-pulse-active={pulseActive ? 'true' : 'false'}
      style={{ '--vx-pulse-ink': inkColor } as React.CSSProperties}
      className={`relative flex h-24 w-24 shrink-0 items-center justify-center rounded-sm border border-[rgba(16,24,40,0.12)] bg-white/70 transition-colors ${
        pulseActive ? (isHighRisk ? 'vx-meter-crimson-pulse' : 'vx-meter-pulse') : ''
      }`}
      data-high-risk={isHighRisk ? 'true' : 'false'}
      aria-label={`Risk score ${clamped} ${outOf100Label}`}
    >
      <svg className="h-20 w-20 -rotate-90 overflow-visible" viewBox="0 0 92 92" aria-hidden="true">
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke="rgba(16, 24, 40, 0.1)"
          strokeWidth="7"
        />
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke={inkColor}
          strokeWidth="7"
          strokeLinecap="butt"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={pulseActive && isHighRisk ? 'vx-arc-crimson-pulse' : undefined}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          data-testid="casefile-risk-score"
          style={
            {
              '--vx-pulse-ink': inkColor,
              color: isCounting ? inkColor : undefined,
            } as React.CSSProperties
          }
          className={`font-mono text-2xl font-bold leading-none tabular-nums transition-colors duration-200 ${
            pulseActive ? 'vx-score-pulse' : isCounting ? '' : 'text-[#101828]'
          }`}
        >
          {displayScore}
        </span>
        <span className="mt-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#475467]">
          / 100
        </span>
      </div>
    </div>
  );
}

function VerdictStatusIcon({
  kind,
  color,
}: {
  kind: 'check' | 'question' | 'warning' | 'octagon';
  color: string;
}) {
  const props = {
    className: 'h-6 w-6 shrink-0',
    style: { color },
    'aria-hidden': true as const,
  };
  if (kind === 'check') return <CheckCircle2 {...props} />;
  if (kind === 'question') return <HelpCircle {...props} />;
  if (kind === 'octagon') return <OctagonAlert {...props} />;
  return <AlertTriangle {...props} />;
}

export const VerdictCaseFileCard: React.FC<VerdictCaseFileCardProps> = ({
  entry,
  language,
  localizedVerdictLabel,
  localizedSummary,
  outOf100Label,
  isSpeaking,
  speakHint,
  speakLabel,
  stopSpeakLabel,
  warnWhatsappLabel,
  downloadWarningCardLabel,
  savePdfLabel,
  reportCybercrimeLabel,
  dnaLabel,
  dnaMatchLabel,
  dnaReportsLabel,
  onReadAloud,
  onDownloadWhatsAppCard,
  onDownloadPdf,
  onNewCheck,
  onOpenVerifyLedger,
  onOpenRecovery,
  quickActionBar,
  forensicAppendix,
}) => {
  const presentation = resolveCaseFilePresentation(
    entry.verdict,
    entry.analysis.resolutionBlueprint.urgency_level,
    localizedVerdictLabel,
    language
  );
  const recoveryPack = getRecoveryLocalePack(language);
  const showRecoveryEntry =
    Boolean(onOpenRecovery) &&
    (presentation.statusKey === 'fraudulent' || presentation.statusKey === 'critical');
  const topReasons = selectTopPlainReasons(entry.reasons, 4);
  const verifyPath = entry.verifyUrl || `/verify/${entry.ledgerId}`;
  const liveFeeds = entry.threatFeedMatches?.filter((m) => m.isLiveGlobalFeed) ?? [];
  const hasLiveFeedVeto = liveFeeds.length > 0;
  const whatsAppHref = buildWhatsAppShareHref(entry, presentation.displayVerdict, localizedSummary);

  return (
    <section
      aria-label="Case File Verdict"
      data-testid="verdict-casefile-sheet"
      data-status-key={presentation.statusKey}
      className="vx-casefile-sheet p-4 sm:p-6 space-y-5"
    >
      {/* Document Header: VRX Ledger ID + IST/UTC Timestamp + Ed25519 Cryptographic Seal */}
      <header className="flex flex-col gap-2.5 border-b border-[rgba(16,24,40,0.14)] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#475467]">
            CASE FILE
          </span>
          <span className="text-[#98A2B3]" aria-hidden="true">
            ·
          </span>
          {onOpenVerifyLedger ? (
            <button
              type="button"
              onClick={() => onOpenVerifyLedger(entry.ledgerId)}
              title={`Open cryptographic verification record ${verifyPath}`}
              className="font-mono text-xs font-semibold text-[#1D5FBF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] rounded-sm tabular-nums"
            >
              {entry.ledgerId}
            </button>
          ) : (
            <span className="font-mono text-xs font-semibold text-[#101828] tabular-nums">
              {entry.ledgerId}
            </span>
          )}
          <span className="text-[#98A2B3]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] text-[#344054] tabular-nums">
            {entry.istTimestamp}
          </span>
          <span className="hidden md:inline font-mono text-[11px] text-[#475467] tabular-nums">
            ({formatUtcSealTimestamp(entry.createdAt)})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#344054] shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[rgba(16,24,40,0.16)] bg-white/75 px-2.5 py-1 text-[#101828]">
            <KeyRound className="h-3.5 w-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
            <span>
              {entry.signatureB64u
                ? `Ed25519 Sealed · ${entry.keyFingerprint?.slice(0, 10) || 'Verified'}`
                : 'SHA-256 Case Record'}
            </span>
          </span>
        </div>
      </header>

      {/* Plain Answer First + Risk Gauge */}
      <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center sm:items-start gap-x-4 sm:gap-x-5 gap-y-3">
        <div className="sm:row-span-2 shrink-0">
          <CaseFileRiskMeter
            caseKey={entry.id}
            score={entry.riskScore}
            inkColor={presentation.inkColor}
            outOf100Label={outOf100Label}
            isHighRisk={
              presentation.statusKey === 'critical' || presentation.statusKey === 'fraudulent'
            }
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <div className="flex items-start sm:items-center gap-2">
            <VerdictStatusIcon kind={presentation.iconKind} color={presentation.inkColor} />
            <h2
              data-testid="casefile-verdict-heading"
              style={{ color: presentation.inkColor }}
              className="text-lg sm:text-2xl font-bold tracking-[-0.01em] leading-tight"
            >
              {presentation.displayVerdict}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#344054]">
            <span className="text-[#101828] font-semibold">{entry.analysis.scamLabel}</span>
            {entry.detectedLanguage && (
              <>
                <span className="text-[#98A2B3]" aria-hidden="true">
                  ·
                </span>
                <span>{entry.detectedLanguage}</span>
              </>
            )}
            <span className="text-[#98A2B3]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#344054]">
              Risk {entry.riskScore} {outOf100Label}
            </span>
          </div>
        </div>

        <p className="col-span-2 sm:col-span-1 sm:col-start-2 text-[15px] leading-relaxed text-[#101828] max-w-2xl">
          {localizedSummary}
        </p>
      </div>

      {quickActionBar}

      {/* Top Plain-English Reasons + Community Intel & Scam DNA */}
      {(topReasons.length > 0 ||
        (typeof entry.scanCount === 'number' && entry.scanCount > 1) ||
        hasLiveFeedVeto ||
        entry.verdict !== 'Safe' ||
        (entry.scamDnaCount && entry.scamDnaCount > 0)) && (
        <div className="space-y-3 border-t border-[rgba(16,24,40,0.12)] pt-3.5">
          {topReasons.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
                Key Findings
              </div>
              <ul className="space-y-1 text-sm text-[#101828] list-disc pl-5">
                {topReasons.map((reason, idx) => (
                  <li key={`${idx}-${reason.slice(0, 24)}`} className="leading-snug">
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {typeof entry.scanCount === 'number' && entry.scanCount > 1 && (
              <span
                data-testid="community-intel-badge"
                style={{
                  color: entry.verdict !== 'Safe' ? '#8A5A00' : '#0F6B45',
                  borderColor:
                    entry.verdict !== 'Safe'
                      ? 'rgba(138, 90, 0, 0.3)'
                      : 'rgba(15, 107, 69, 0.3)',
                  backgroundColor:
                    entry.verdict !== 'Safe'
                      ? 'rgba(138, 90, 0, 0.08)'
                      : 'rgba(15, 107, 69, 0.08)',
                }}
                className="inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums"
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {entry.verdict !== 'Safe'
                    ? `Community Intel: Flagged ${entry.scanCount} times recently`
                    : `Community Intel: Verified clean ${entry.scanCount} times recently`}
                </span>
              </span>
            )}

            {(entry.verdict !== 'Safe' || (entry.scamDnaCount && entry.scamDnaCount > 0)) && (
              <span className="inline-flex flex-wrap items-center gap-1.5 rounded-sm border border-[rgba(16,24,40,0.14)] bg-white/65 px-2.5 py-1 text-xs text-[#101828]">
                <Dna className="h-3.5 w-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                <span className="font-semibold text-[#1D5FBF]">{dnaLabel}:</span>
                <span>{dnaMatchLabel}</span>
                {dnaReportsLabel && (
                  <>
                    <span className="text-[#98A2B3]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[11px] text-[#344054] tabular-nums">
                      {dnaReportsLabel}
                    </span>
                  </>
                )}
              </span>
            )}

            {hasLiveFeedVeto && (
              <span
                data-testid="live-feed-veto-badge"
                className="inline-flex items-center gap-1.5 rounded-sm border border-[rgba(179,18,47,0.3)] bg-[rgba(179,18,47,0.08)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#B3122F]"
              >
                <OctagonAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Global Feed Hard Veto:{' '}
                  {Array.from(new Set(liveFeeds.map((m) => m.sourceFeed))).join(' · ')}
                </span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Calm Emergency Action Block inside Case File whenever verdict !== 'Safe' */}
      {entry.verdict !== 'Safe' && (
        <div
          data-testid="casefile-emergency-block"
          style={{
            borderColor: 'rgba(179, 18, 47, 0.25)',
            backgroundColor: 'rgba(179, 18, 47, 0.06)',
          }}
          className="flex flex-col gap-3 rounded-sm border p-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-[#B3122F]">
              Immediate Helpline &amp; Official Reporting
            </div>
            <p className="text-xs sm:text-sm text-[#101828]">
              If money was requested or transferred, dial <strong>1930</strong> immediately or file a
              complaint on <strong>cybercrime.gov.in</strong> with this Case File PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="tel:1930"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm bg-[#B3122F] px-4 py-2 text-xs font-bold text-white hover:bg-[#991028] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#E9EDF3] transition-colors whitespace-nowrap"
            >
              <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Call 1930</span>
            </a>
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[rgba(16,24,40,0.22)] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] hover:border-[#1D5FBF] hover:text-[#1D5FBF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] transition-colors whitespace-nowrap"
            >
              <span>{reportCybercrimeLabel}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
            {showRecoveryEntry && onOpenRecovery && (
              <button
                type="button"
                data-testid="casefile-recovery-entry"
                onClick={onOpenRecovery}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[#1D5FBF] bg-[#1D5FBF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#174E9E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] transition-colors whitespace-nowrap"
              >
                <span>{recoveryPack.entryLabel}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* One-Tap Citizen Actions Strip */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[rgba(16,24,40,0.14)] pt-3.5">
        <button
          type="button"
          onClick={onReadAloud}
          title={speakHint}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm px-3.5 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#E9EDF3] transition-colors whitespace-nowrap ${
            isSpeaking
              ? 'bg-[#B3122F] text-white hover:bg-[#991028]'
              : 'bg-[#1D5FBF] text-white hover:bg-[#174E9E]'
          }`}
        >
          {isSpeaking ? (
            <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isSpeaking ? stopSpeakLabel : speakLabel}</span>
        </button>

        {entry.verdict !== 'Safe' && (
          <>
            <a
              href={whatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm bg-[#0F6B45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B5536] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{warnWhatsappLabel}</span>
            </a>

            <button
              type="button"
              onClick={onDownloadWhatsAppCard}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[rgba(16,24,40,0.2)] bg-white/80 px-3 py-2 text-xs font-semibold text-[#101828] hover:border-[#1D5FBF] hover:text-[#1D5FBF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] transition-colors whitespace-nowrap"
            >
              <ImageDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{downloadWarningCardLabel}</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onDownloadPdf}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[rgba(16,24,40,0.2)] bg-white/80 px-3 py-2 text-xs font-semibold text-[#101828] hover:border-[#1D5FBF] hover:text-[#1D5FBF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{savePdfLabel}</span>
        </button>

        <button
          type="button"
          onClick={onNewCheck}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[rgba(16,24,40,0.2)] bg-transparent px-3 py-2 text-xs font-semibold text-[#101828] hover:border-[#1D5FBF] hover:text-[#1D5FBF] hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] transition-colors whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>New Check</span>
        </button>
      </div>

      {forensicAppendix}
    </section>
  );
};
