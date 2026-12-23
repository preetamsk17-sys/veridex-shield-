import React from 'react';
import { ArrowRight, CheckCircle2, Eye, ShieldAlert, Skull } from 'lucide-react';
import type { ParsedUrlIndicator } from '../utils/scamEngine';
import type { ParsedUpiUri } from '../utils/binaryForensics';
import { useLanguage } from '../contexts/LanguageContext';

interface LinkXRayCardProps {
  urlIndicators: ParsedUrlIndicator[];
  upiParsed?: ParsedUpiUri | null;
  tone?: 'dark' | 'casefile';
}

export const LinkXRayCard: React.FC<LinkXRayCardProps> = ({
  urlIndicators,
  upiParsed,
  tone = 'casefile',
}) => {
  const { t } = useLanguage();
  const isLight = tone === 'casefile' || tone === 'dark';

  if (urlIndicators.length === 0 && !upiParsed) return null;

  const primary = urlIndicators[0];

  const getVisualClaimAndDestination = (ind: ParsedUrlIndicator) => {
    const destRoot = ind.registrableDomain || ind.domain;
    const hasIdnDecode = Boolean(ind.decodedDomain && ind.decodedDomain !== ind.domain);

    if (ind.hasCredentialSpoofing) {
      return {
        youSee: ind.credentialUserHint ? `${ind.credentialUserHint}@` : 'sbi.co.in@',
        youGoTo: destRoot,
        fullHost: ind.domain,
        decodedHost: hasIdnDecode ? ind.decodedDomain : null,
        badge: 'CREDENTIAL TRAP',
        reason: t('xray.spoofAlert'),
        danger: true,
        verified: false,
      };
    }
    if (ind.hasOpenRedirect && ind.redirectTargetHost) {
      return {
        youSee: ind.domain,
        youGoTo: ind.redirectTargetHost,
        fullHost: ind.domain,
        decodedHost: hasIdnDecode ? ind.decodedDomain : null,
        badge: 'OPEN REDIRECT',
        reason: t('xray.redirectAlert'),
        danger: true,
        verified: false,
      };
    }
    if (ind.isHyphenatedOfficialTldSpoof || ind.isEmbeddedOfficialSubdomainSpoof) {
      return {
        youSee: ind.isEmbeddedOfficialSubdomainSpoof && ind.subdomain ? `${ind.subdomain}.*` : ind.domain,
        youGoTo: destRoot,
        fullHost: ind.domain,
        decodedHost: hasIdnDecode ? ind.decodedDomain : null,
        badge: 'CRITICAL BRAND SPOOF',
        reason: ind.flags[0] || t('xray.cloneAlert'),
        danger: true,
        verified: false,
      };
    }
    if (ind.hasPunycodeOrHomoglyph) {
      return {
        youSee: ind.decodedDomain || ind.domain,
        youGoTo: destRoot,
        fullHost: ind.domain,
        decodedHost: hasIdnDecode ? ind.decodedDomain : null,
        badge: 'HOMOGRAPH / IDN SPOOF',
        reason: ind.flags[0] || t('xray.cloneAlert'),
        danger: true,
        verified: false,
      };
    }
    if (ind.brandSimilarityMatch || ind.brandImpersonation || ind.isCriticalSpoof || ind.isIpHost || ind.suspiciousTld || ind.isShortener) {
      const lookalikeLabel = ind.brandImpersonation || ind.brandSimilarityMatch;
      return {
        youSee: lookalikeLabel ? `${lookalikeLabel} (Lookalike)` : ind.url.slice(0, 42),
        youGoTo: destRoot,
        fullHost: ind.domain,
        decodedHost: hasIdnDecode ? ind.decodedDomain : null,
        badge: ind.isCriticalSpoof ? 'CRITICAL BRAND SPOOF' : ind.isShortener ? 'MASKED SHORTENER' : 'SUSPICIOUS DESTINATION',
        reason: ind.flags[0] || t('xray.cloneAlert'),
        danger: true,
        verified: false,
      };
    }
    if (ind.flags.some((f) => f.includes('Allowlist'))) {
      return {
        youSee: ind.domain,
        youGoTo: destRoot,
        fullHost: ind.domain,
        decodedHost: null,
        badge: 'VERIFIED OFFICIAL ROOT',
        reason: t('xray.officialSafe'),
        danger: false,
        verified: true,
      };
    }
    return {
      youSee: ind.domain,
      youGoTo: destRoot,
      fullHost: ind.domain,
      decodedHost: hasIdnDecode ? ind.decodedDomain : null,
      badge: null,
      reason: ind.flags[0] || t('xray.officialSafe'),
      danger: false,
      verified: false,
    };
  };

  const xray = primary ? getVisualClaimAndDestination(primary) : null;

  return (
    <div
      data-tone={isLight ? 'light' : 'light'}
      className="rounded-xl border border-[#141413]/14 bg-white p-3.5 sm:p-4 space-y-3 overflow-hidden text-[#141413]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1D5FBF]">
          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('xray.title')}</span>
        </span>
        <div className="flex items-center gap-2">
          {xray?.badge && (
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider border ${
                xray.danger
                  ? 'border-[#B3122F]/35 bg-[#B3122F]/8 text-[#B3122F]'
                  : xray.verified
                    ? 'border-[#0F6B45]/35 bg-[#0F6B45]/8 text-[#0F6B45]'
                    : 'border-[#141413]/15 bg-[#faf9f6] text-[#141413]/80'
              }`}
            >
              {xray.badge}
            </span>
          )}
          {urlIndicators.length > 1 && (
            <span className="font-mono text-[11px] tabular-nums text-[#141413]/60">
              +{urlIndicators.length - 1} more URL(s)
            </span>
          )}
        </div>
      </div>

      {xray && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2.5">
            {/* What you see */}
            <div className="rounded-lg border border-[#141413]/12 bg-[#faf9f6] p-3 min-w-0">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#141413]/60">
                {t('xray.youSee')}
              </div>
              <div className="font-mono text-xs sm:text-sm font-bold break-all mt-1 text-[#141413]">
                {xray.youSee}
              </div>
              {xray.fullHost && xray.fullHost !== xray.youSee && (
                <div className="font-mono text-[10px] break-all mt-1 text-[#141413]/60">
                  Host: {xray.fullHost}
                </div>
              )}
            </div>

            {/* X-Ray Direction Indicator */}
            <div className="flex sm:flex-col items-center justify-center gap-1 px-1">
              <div className="relative h-1.5 w-16 sm:w-20 rounded-full overflow-hidden bg-[#f2f0ea]">
                <div
                  className={`h-full w-1/2 rounded-full animate-scan-sweep ${
                    xray.danger
                      ? 'bg-[#B3122F]'
                      : xray.verified
                        ? 'bg-[#0F6B45]'
                        : 'bg-[#1D5FBF]'
                  }`}
                />
              </div>
              <ArrowRight
                className={`w-4 h-4 ${
                  xray.danger
                    ? 'text-[#B3122F]'
                    : xray.verified
                      ? 'text-[#0F6B45]'
                      : 'text-[#1D5FBF]'
                }`}
                aria-hidden="true"
              />
            </div>

            {/* Where you actually go */}
            <div
              className={`rounded-lg border p-3 min-w-0 ${
                xray.danger
                  ? 'border-[#B3122F]/35 bg-[#B3122F]/6'
                  : xray.verified
                    ? 'border-[#0F6B45]/35 bg-[#0F6B45]/6'
                    : 'border-[#1D5FBF]/30 bg-[#1D5FBF]/6'
              }`}
            >
              <div
                className={`font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                  xray.danger
                    ? 'text-[#B3122F]'
                    : xray.verified
                      ? 'text-[#0F6B45]'
                      : 'text-[#1D5FBF]'
                }`}
              >
                {xray.danger ? (
                  <Skull className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
                <span>{t('xray.youGoTo')} (Registrable Root)</span>
              </div>
              <div className="font-mono text-xs sm:text-sm font-bold break-all mt-1 text-[#141413]">
                {xray.youGoTo}
              </div>
              {xray.decodedHost && (
                <div className="font-mono text-[10px] break-all mt-1 text-[#8A5A00]">
                  Decoded Punycode Host: {xray.decodedHost}
                </div>
              )}
            </div>
          </div>

          <div
            className={`text-xs flex items-start gap-1.5 ${
              xray.danger
                ? 'text-[#B3122F]'
                : xray.verified
                  ? 'text-[#0F6B45]'
                  : 'text-[#141413]/75'
            }`}
          >
            {xray.danger ? (
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{xray.reason}</span>
          </div>
        </div>
      )}

      {upiParsed && (
        <div className="rounded-lg border border-[#8A5A00]/30 bg-[#8A5A00]/8 px-3 py-2 text-xs text-[#8A5A00] font-mono break-all">
          {t('xray.upiPay', {
            vpa: upiParsed.payeeVpa || 'Unknown VPA',
          })}{' '}
          {upiParsed.amountInr ? `(INR ${upiParsed.amountInr})` : ''}
        </div>
      )}
    </div>
  );
};
