import React, { useEffect } from 'react';
import { Download, Printer, X } from 'lucide-react';
import {
  generateForensicPdf,
  sanitizeSubsystemText,
  type SubsystemConfidenceItem,
} from '../utils/forensics';
import type { DeterministicAnalysisResult } from '../utils/scamEngine';
import type { ApkInspectionResult, MediaMetadataSummary, ParsedUpiUri } from '../utils/binaryForensics';
import { useLanguage } from '../contexts/LanguageContext';
import { VeridexLogo } from './VeridexLogo';

export interface ForensicDossierPrintData {
  reportId: string;
  ledgerId: string;
  timestampIso: string;
  istTimestamp: string;
  sha256: string;
  rawFileSha256?: string;
  inputPreview: string;
  fileName?: string;
  fileSizeBytes?: number;
  channel: string;
  analysis: DeterministicAnalysisResult;
  aiSummary?: string;
  subsystems: SubsystemConfidenceItem[];
  reasons: string[];
  diagnostics?: {
    whoisDomain?: string | null;
    whoisDomainAgeDays?: number | null;
    whoisCreatedDate?: string | null;
    whoisRegistrarName?: string | null;
    whoisAbuseEmail?: string | null;
    safeBrowsingStatus?: string;
    virusTotalStatus?: string;
  };
  apkInspection?: ApkInspectionResult | null;
  upiParsed?: ParsedUpiUri | null;
  mediaMetadata?: MediaMetadataSummary | null;
  signatureB64u?: string;
  keyFingerprint?: string;
  verifyUrl?: string;
  qrDataUrl?: string;
}

interface ForensicPrintModalProps {
  open: boolean;
  data: ForensicDossierPrintData | null;
  onClose: () => void;
}

export const ForensicPrintModal: React.FC<ForensicPrintModalProps> = ({ open, data, onClose }) => {
  const { t, tVerdict } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !data) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('dossier.formalTitle')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto print:static print:bg-white print:p-0"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-[#141413]/15 bg-white shadow-2xl overflow-hidden my-auto print:border-none print:shadow-none print:bg-white print:max-w-none">
        {/* Modal Action Toolbar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#141413]/12 bg-[#faf9f6] px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1D5FBF]">
            <VeridexLogo variant="mark" size={20} />
            <span>{data.ledgerId}</span>
            <span className="text-[#141413]/35">·</span>
            <span className="text-[#141413]/65 font-normal">v0.2 Case Dossier</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                generateForensicPdf({
                  reportId: data.reportId,
                  ledgerId: data.ledgerId,
                  timestampIso: data.timestampIso,
                  istTimestamp: data.istTimestamp,
                  inputPreview: data.inputPreview,
                  sha256: data.sha256,
                  rawFileSha256: data.rawFileSha256,
                  fileName: data.fileName,
                  fileSizeBytes: data.fileSizeBytes,
                  analysis: data.analysis,
                  aiSummary: data.aiSummary,
                  subsystems: data.subsystems,
                  diagnostics: data.diagnostics,
                  apkInspection: data.apkInspection,
                  upiParsed: data.upiParsed,
                  mediaMetadata: data.mediaMetadata,
                  signatureB64u: data.signatureB64u,
                  keyFingerprint: data.keyFingerprint,
                  verifyUrl: data.verifyUrl,
                  qrDataUrl: data.qrDataUrl,
                })
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-bold text-[#faf9f6] hover:bg-[#1D5FBF] transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('dossier.savePdf')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#141413]/18 bg-white px-3.5 py-2 text-xs font-bold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('dossier.printReport')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('dossier.closePreview')}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#141413]/15 bg-white px-3 py-2 text-xs font-semibold text-[#141413]/75 hover:text-[#141413] transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t('dossier.closePreview')}</span>
            </button>
          </div>
        </div>

        {/* Printable Light-Paper Official Case Sheet */}
        <div className="max-h-[82vh] overflow-y-auto p-4 sm:p-7 bg-[#f2f0ea] text-[#141413] print:max-h-none print:overflow-visible print:p-0">
          <article className="print-only-sheet rounded-xl border border-[#141413]/15 bg-white p-6 sm:p-8 shadow-sm space-y-6">
            {/* Document Masthead */}
            <header className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <VeridexLogo variant="mark" size={34} className="mt-0.5 shrink-0" />
                <div>
                  <div className="font-mono text-[11px] font-bold tracking-wider text-slate-600">
                    {t('dossier.formalTitle')}
                  </div>
                  <h2 className="text-xl font-extrabold text-slate-900 mt-1">
                    {tVerdict(data.analysis.verdict)} — {data.analysis.scamLabel}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{t('dossier.formalSub')}</p>
                </div>
              </div>
              <div className="rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-right shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t('dossier.ledgerId')}
                </div>
                <div className="font-mono text-sm font-bold text-slate-900">{data.ledgerId}</div>
                <div className="font-mono text-xs font-bold text-rose-700 mt-0.5 tabular-nums">
                  Risk Score: {data.analysis.breakdown.totalScore} / 100
                </div>
              </div>
            </header>

            {/* Cryptographic Metadata Grid */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t('dossier.timestampIst')}
                </div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{data.istTimestamp}</div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t('dossier.timestampIso')}
                </div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{data.timestampIso}</div>
              </div>
              <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t('dossier.sha256')}
                </div>
                <div className="font-mono text-xs text-slate-900 break-all mt-0.5">{data.sha256}</div>
                {data.rawFileSha256 && data.rawFileSha256 !== data.sha256 && (
                  <div className="font-mono text-[11px] text-slate-700 break-all mt-1">
                    Raw File SHA-256: {data.rawFileSha256}
                  </div>
                )}
                <div className="text-[11px] text-slate-600 mt-1">
                  Channel: {data.channel}
                  {data.fileName ? ` · Volatile File Inspected: ${data.fileName}` : ''}
                  {data.fileSizeBytes ? ` (${Math.round(data.fileSizeBytes / 1024)} KB)` : ''}
                </div>
              </div>
              {data.qrDataUrl && (
                <div className="sm:col-span-2 rounded-lg border border-slate-300 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Cryptographic Ed25519 Attestation (Police 1930 / Bank / Court Verification)
                    </div>
                    {data.verifyUrl && (
                      <div className="font-mono text-[11px] font-semibold text-slate-900 break-all">
                        Verify URL: {data.verifyUrl}
                      </div>
                    )}
                    {data.signatureB64u && (
                      <div className="font-mono text-[10px] text-slate-700 break-all">
                        Ed25519 Sig ({data.keyFingerprint || 'VRX'}): {data.signatureB64u}
                      </div>
                    )}
                  </div>
                  <div className="rounded-lg border border-slate-300 bg-white p-1.5 shrink-0 self-start sm:self-center">
                    <img
                      src={data.qrDataUrl}
                      alt={`Verification QR code for ${data.ledgerId}`}
                      className="w-20 h-20 block"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Deep Binary / UPI / EXIF Evidence Findings */}
            {(data.upiParsed || data.apkInspection || (data.mediaMetadata && data.mediaMetadata.notes.length > 0)) && (
              <section className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Deep Payload, URI &amp; Media Metadata Inspection
                </h3>
                {data.upiParsed && (
                  <div className="space-y-1 text-slate-700">
                    <div className="font-semibold text-slate-900">
                      Decoded UPI Deep-Link (`upi://{data.upiParsed.actionType}`)
                    </div>
                    <div className="font-mono text-[11px] break-all">
                      Payee VPA: {data.upiParsed.payeeVpa || 'N/A'} · Name: {data.upiParsed.payeeName || 'N/A'} · Amount:{' '}
                      {data.upiParsed.amountInr ? `INR ${data.upiParsed.amountInr}` : 'Unspecified'} · MC:{' '}
                      {data.upiParsed.merchantCode || 'None'}
                    </div>
                  </div>
                )}
                {data.apkInspection && (
                  <div className="space-y-1 text-slate-700">
                    <div className="font-semibold text-slate-900">Local .APK AndroidManifest Scan</div>
                    <p>{data.apkInspection.summary}</p>
                    {data.apkInspection.dangerousPermissions.length > 0 && (
                      <ul className="list-disc pl-4 text-rose-700">
                        {data.apkInspection.dangerousPermissions.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {data.mediaMetadata && data.mediaMetadata.notes.length > 0 && (
                  <div className="space-y-1 text-slate-700">
                    <div className="font-semibold text-slate-900">
                      EXIF &amp; C2PA Provenance ({data.mediaMetadata.format})
                    </div>
                    <ul className="list-disc pl-4">
                      {data.mediaMetadata.notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {(data.analysis.urlIndicators.length > 0 || data.diagnostics?.whoisDomain) && (
              <section className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Domain, Registrable Root &amp; Live WHOIS Intelligence
                </h3>
                {data.diagnostics && (data.diagnostics.whoisDomain || typeof data.diagnostics.whoisDomainAgeDays === 'number' || data.diagnostics.whoisRegistrarName) && (
                  <div className="font-mono text-[11px] text-slate-800">
                    WHOIS Root: {data.diagnostics.whoisDomain || 'N/A'} · Age:{' '}
                    {typeof data.diagnostics.whoisDomainAgeDays === 'number'
                      ? `${data.diagnostics.whoisDomainAgeDays} day(s)`
                      : 'Unavailable'}{' '}
                    · Created: {data.diagnostics.whoisCreatedDate ? data.diagnostics.whoisCreatedDate.slice(0, 10) : 'Unavailable'} · Registrar:{' '}
                    {data.diagnostics.whoisRegistrarName || 'Unavailable'} · Abuse: {data.diagnostics.whoisAbuseEmail || 'Unavailable'}
                  </div>
                )}
                {data.analysis.urlIndicators.length > 0 && (
                  <ul className="list-disc pl-4 space-y-1 font-mono text-[11px]">
                    {data.analysis.urlIndicators.map((u, idx) => (
                      <li key={idx}>
                        Root: <strong>{u.registrableDomain || u.domain}</strong> (Host: {u.domain} · Suffix: .
                        {u.publicSuffix || u.tld || '—'})
                        {u.decodedDomain && u.decodedDomain !== u.domain ? ` · Decoded IDN: ${u.decodedDomain}` : ''}
                        {u.isCriticalSpoof ? ' [CRITICAL BRAND SPOOF]' : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Subsystem Confidence Matrix */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                {t('dossier.matrixTitle')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.subsystems.map((sub) => (
                  <div key={sub.id} className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">{sub.name}</span>
                      <span className="font-mono font-bold text-slate-800 tabular-nums">
                        {sub.confidence}% · {sub.state}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          sub.confidence >= 70
                            ? 'bg-rose-600'
                            : sub.confidence >= 35
                              ? 'bg-amber-500'
                              : 'bg-teal-600'
                        }`}
                        style={{ width: `${sub.confidence}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      {sanitizeSubsystemText(sub.summary)}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Payload Excerpt & Signals */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Inspected Evidence Snippet
                </h3>
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800 whitespace-pre-wrap break-words">
                  {data.inputPreview}
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Flagged Threat Signals
                </h3>
                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {data.reasons.map((r, i) => (
                    <li key={i}>{sanitizeSubsystemText(r)}</li>
                  ))}
                </ul>
              </div>
            </section>

            {/* BSA 2023 Section 63(4) Certificate & Escalation */}
            <section className="rounded-lg border border-slate-300 bg-slate-50 p-4 space-y-2.5 text-xs text-slate-700">
              <div className="font-bold text-slate-900">
                Bharatiya Sakshya Adhiniyam (BSA), 2023 — Section 63(4) Electronic Record Certificate Draft
              </div>
              <p className="leading-relaxed">
                Hash Algorithm: <strong>SHA-256 (WebCrypto FIPS 180-4)</strong> computed locally in volatile memory.
                Keep the original device, raw unedited screenshot, call recording, or .apk binary intact without cropping,
                re-saving, or renaming. Under RBI Zero-Liability guidelines (3-day reporting window) and BSA Section 63(4),
                submit Case Ledger ID (<strong>{data.ledgerId}</strong>) and SHA-256 digest above to 1930 / cybercrime.gov.in.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 font-mono text-[11px] text-slate-700">
                <div className="border-t border-slate-300 pt-1.5">Declarant Name &amp; Date:</div>
                <div className="border-t border-slate-300 pt-1.5">Declarant Signature / Terminal ID:</div>
              </div>
              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                Veridex Shield v0.2 · Ephemeral Memory Pipeline (Zero media payload retained server-side)
              </div>
            </section>
          </article>
        </div>
      </div>
    </div>
  );
};
