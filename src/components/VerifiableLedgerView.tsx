import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  KeyRound,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  fetchVerifiedLedger,
  generateQrDataUrl,
  getVerifyUrl,
  isValidLedgerId,
  normalizeLedgerId,
  type VerifiedLedgerResponse,
} from '../utils/verdictVerification';
import { formatIstTimestamp } from '../utils/forensics';

interface VerifiableLedgerViewProps {
  initialLedgerId: string | null;
  onNavigateLedger: (ledgerId: string) => void;
  onBackToScanner: () => void;
}

export const VerifiableLedgerView: React.FC<VerifiableLedgerViewProps> = ({
  initialLedgerId,
  onNavigateLedger,
  onBackToScanner,
}) => {
  const { t, tVerdict } = useLanguage();
  const [queryId, setQueryId] = useState(initialLedgerId || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifiedLedgerResponse | null>(null);
  const [qrUrl, setQrUrl] = useState('');
  const [copiedSig, setCopiedSig] = useState(false);

  useEffect(() => {
    if (!initialLedgerId) return;
    setQueryId(initialLedgerId);
    let active = true;
    setLoading(true);
    Promise.all([
      fetchVerifiedLedger(initialLedgerId),
      generateQrDataUrl(getVerifyUrl(initialLedgerId)),
    ]).then(([data, qr]) => {
      if (!active) return;
      setResult(data);
      setQrUrl(qr);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [initialLedgerId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeLedgerId(queryId);
    if (!isValidLedgerId(normalized)) {
      setResult({
        found: false,
        cryptographicallyValid: false,
        error: 'Enter a valid Veridex Case Ledger ID formatted like VRX-2026-XXXXXX.',
      });
      return;
    }
    onNavigateLedger(normalized);
  };

  const rec = result?.record;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToScanner}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#141413]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t('verify.backToScanner')}</span>
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1D5FBF]/25 bg-[#1D5FBF]/8 px-3 py-1 font-mono text-[11px] font-bold text-[#1D5FBF]">
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ed25519 CRYPTOGRAPHIC VERIFIER</span>
        </span>
      </div>

      {/* Header + Lookup Form */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 sm:p-7 space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#141413]">{t('verify.pageTitle')}</h1>
          <p className="text-xs sm:text-sm text-[#141413]/70">{t('verify.pageSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={queryId}
            onChange={(e) => setQueryId(e.target.value)}
            placeholder={t('verify.lookupPlaceholder')}
            aria-label={t('verify.lookupPlaceholder')}
            className="flex-1 rounded-xl border border-[#141413]/18 bg-[#faf9f6] px-4 py-3 font-mono text-xs sm:text-sm uppercase text-[#141413] placeholder:text-[#141413]/45 focus:border-[#1D5FBF] focus:outline-none focus:ring-2 focus:ring-[#1D5FBF]/20"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#faf9f6] hover:bg-[#1D5FBF] transition-colors whitespace-nowrap"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{t('verify.lookupBtn')}</span>
          </button>
        </form>
      </section>

      {loading && (
        <div className="rounded-2xl border border-[#141413]/12 bg-white p-6 text-center text-sm text-[#141413]/75">
          Verifying Ed25519 signature and payload digest...
        </div>
      )}

      {!loading && result && (
        <section
          className={`rounded-2xl border p-5 sm:p-7 space-y-5 shadow-sm ${
            result.found && result.cryptographicallyValid
              ? 'border-[#0F6B45]/30 bg-white'
              : 'border-[#B3122F]/35 bg-white'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {result.found && result.cryptographicallyValid ? (
                <CheckCircle2 className="w-7 h-7 text-[#0F6B45] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-7 h-7 text-[#B3122F] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <h2
                  className={`text-base sm:text-lg font-extrabold ${
                    result.found && result.cryptographicallyValid ? 'text-[#0F6B45]' : 'text-[#B3122F]'
                  }`}
                >
                  {result.found && result.cryptographicallyValid
                    ? t('verify.validTitle')
                    : t('verify.invalidTitle')}
                </h2>
                <p className="text-xs text-[#141413]/75 mt-1">
                  {result.error ||
                    'Verified against Veridex Shield Ed25519 signing authority. Zero personal message text or media is exposed publicly.'}
                </p>
              </div>
            </div>

            {qrUrl && rec && (
              <div className="rounded-xl border border-[#141413]/12 bg-white p-2 shrink-0 self-start sm:self-center">
                <img
                  src={qrUrl}
                  alt={`QR verification code for ${rec.ledgerId}`}
                  className="w-24 h-24 block"
                />
              </div>
            )}
          </div>

          {rec && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#141413]/55">
                    Case Ledger ID
                  </div>
                  <div className="font-mono text-sm font-bold text-[#1D5FBF] mt-1">
                    {rec.ledgerId}
                  </div>
                </div>

                <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#141413]/55">
                    Official Verdict &amp; Score
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 font-bold text-[#141413]">
                    {rec.verdict === 'Safe' ? (
                      <ShieldCheck className="w-4 h-4 text-[#0F6B45]" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-[#B3122F]" aria-hidden="true" />
                    )}
                    <span>
                      {tVerdict(rec.verdict)} ({rec.riskScore}/100)
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#141413]/55">
                    Issued Timestamp (IST)
                  </div>
                  <div className="font-mono text-xs text-[#141413] mt-1">
                    {formatIstTimestamp(rec.issuedAtIso)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-2 text-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#141413]/55">
                  Cryptographic SHA-256 Evidence Digest
                </div>
                <div className="font-mono text-[#141413] break-all">{rec.sha256}</div>
                <div className="text-[#141413]/65 pt-1">
                  Threat Pattern: <span className="text-[#141413] font-semibold">{rec.scamLabel}</span> · Channel:{' '}
                  <span className="text-[#141413]">{rec.channel}</span>
                  {typeof rec.scamDnaCount === 'number' && rec.scamDnaCount > 0 && (
                    <span> · Scam DNA: {rec.scamDnaCount} checks logged</span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#141413]/55">
                    Ed25519 Signature (Key Fingerprint: {rec.keyFingerprint})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(rec.signatureB64u);
                      setCopiedSig(true);
                      setTimeout(() => setCopiedSig(false), 1600);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#141413]/15 bg-white px-2.5 py-1 text-[11px] font-medium text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF]"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>{copiedSig ? 'Copied' : 'Copy Signature'}</span>
                  </button>
                </div>
                <div className="font-mono text-[11px] text-[#1D5FBF] break-all">
                  {rec.signatureB64u}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
