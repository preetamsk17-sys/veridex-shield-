import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Cloud,
  Copy,
  Cpu,
  Fingerprint,
  Laptop,
  Lock,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type { HistoryRecordItem } from './HistoryEvaluationResearchView';
import { formatCaseLedgerId, formatIstTimestamp } from '../utils/forensics';
import { sanitizeSafeHref } from '../utils/urlSanitizer';
import { useLanguage } from '../contexts/LanguageContext';

interface ProfileViewProps {
  isGoogleSignedIn: boolean;
  isGoogleAdmin: boolean;
  displayName: string | null;
  googleEmail: string | null;
  photoUrl: string | null;
  pairedDevices: Array<{ id: string; platform: string; deviceName: string; appVersion: string }>;
  userRecords: HistoryRecordItem[];
  onOpenSignIn: () => void;
  onGoogleSignOut: () => void;
  onDeleteRecord: (record: HistoryRecordItem) => Promise<void>;
  onRequestDeleteAccount: () => void;
  onOpenPrivacyPolicy: () => void;
  onBackToScanner: () => void;
}

function truncateHash(sha256: string): string {
  if (!sha256) return '—';
  if (sha256.length <= 24) return sha256;
  return `${sha256.slice(0, 16)}…${sha256.slice(-8)}`;
}

function formatScamCategoryLabel(raw: string): string {
  if (!raw) return 'General Triage';
  if (raw.includes('_') && !raw.includes(' ')) {
    return raw
      .split('_')
      .filter(Boolean)
      .map((part) => (part.toLowerCase() === 'upi' || part.toLowerCase() === 'apk' ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
      .join(' ');
  }
  return raw;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  isGoogleSignedIn,
  isGoogleAdmin,
  displayName,
  googleEmail,
  photoUrl,
  pairedDevices,
  userRecords,
  onOpenSignIn,
  onGoogleSignOut,
  onDeleteRecord,
  onRequestDeleteAccount,
  onOpenPrivacyPolicy,
  onBackToScanner,
}) => {
  const { t, tVerdict } = useLanguage();
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const isSignedIn = isGoogleSignedIn;

  const personalHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    const uniqueMap = new Map<string, HistoryRecordItem>();
    for (const r of userRecords) {
      if (!uniqueMap.has(r.id)) uniqueMap.set(r.id, r);
    }
    const deduped = Array.from(uniqueMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const nonSeed = deduped.filter((r) => !r.id.startsWith('seed_'));
    const sourceList = nonSeed.length > 0 || isSignedIn ? nonSeed : deduped;
    if (!q) return sourceList;
    return sourceList.filter((r) => {
      const caseId = formatCaseLedgerId(r.id, r.sha256, r.createdAt).toLowerCase();
      return (
        caseId.includes(q) ||
        r.inputPreview.toLowerCase().includes(q) ||
        r.scamCategory.toLowerCase().includes(q) ||
        r.verdict.toLowerCase().includes(q) ||
        r.sha256.toLowerCase().includes(q)
      );
    });
  }, [userRecords, search, isSignedIn]);

  const highRiskCount = useMemo(
    () => personalHistory.filter((r) => r.verdict === 'Potentially Fraudulent').length,
    [personalHistory]
  );

  const initials = (displayName || googleEmail || 'VS')
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleCopySha256 = async (rec: HistoryRecordItem) => {
    if (!rec.sha256) return;
    try {
      await navigator.clipboard.writeText(rec.sha256);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = rec.sha256;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(rec.id);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === rec.id ? null : curr));
    }, 1800);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Header & Back Action */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#141413]/12 pb-5">
        <div className="space-y-1">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D5FBF]">
            IDENTITY &amp; DEVICE SECURITY
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#141413]">
            {t('prof.title')}
          </h1>
          <p className="text-xs sm:text-sm text-[#141413]/65">{t('prof.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={onBackToScanner}
          className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-[#141413]/15 bg-white px-4 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#1D5FBF]" aria-hidden="true" />
          <span>{t('prof.backScanner')}</span>
        </button>
      </div>

      {/* Main Profile Identity & Sign-In/Sign-Out Card */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {photoUrl && sanitizeSafeHref(photoUrl) !== '#' ? (
            <img
              src={sanitizeSafeHref(photoUrl)}
              alt={displayName || 'Profile avatar'}
              className="w-14 h-14 rounded-xl border border-[#1D5FBF]/25 object-cover shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#f2f0ea] border border-[#1D5FBF]/25 flex items-center justify-center text-base font-bold text-[#1D5FBF] shrink-0">
              {isSignedIn ? initials || <UserIcon className="w-6 h-6" /> : <UserIcon className="w-6 h-6" />}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#141413] truncate">
                {isGoogleSignedIn
                  ? displayName || googleEmail || 'Signed-In User'
                  : t('prof.guestSession')}
              </h2>
              {isGoogleAdmin && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#1D5FBF]/30 bg-[#1D5FBF]/10 px-2 py-0.5 text-[11px] font-semibold text-[#1D5FBF]">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  <span>{t('prof.verifiedAdmin')}</span>
                </span>
              )}
              {isGoogleSignedIn && !isGoogleAdmin && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#0F6B45]/30 bg-[#0F6B45]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0F6B45]">
                  <Cloud className="w-3 h-3" aria-hidden="true" />
                  <span>{t('prof.cloudSyncActive')}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#141413]/65 truncate">
              {isGoogleSignedIn ? googleEmail : t('prof.guestDesc')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isSignedIn ? (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex items-center gap-2 min-h-[44px] rounded-xl bg-[#1D5FBF] px-4 py-2 text-xs font-bold text-white hover:bg-[#174E9E] transition-colors"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{t('prof.signInGoogle')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoogleSignOut}
              className="inline-flex items-center gap-2 min-h-[44px] rounded-xl bg-[#B3122F] px-4 py-2 text-xs font-bold text-white hover:bg-[#961028] transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{t('prof.logOut')}</span>
            </button>
          )}
        </div>
      </section>

      {/* Zero-Retention Privacy Posture Strip */}
      <section aria-label="Zero-retention privacy safeguards" className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1D5FBF]">
            ZERO-RETENTION PRIVACY STATUS
          </div>
          <span className="font-mono text-[11px] font-semibold text-[#0F6B45]">
            DPDP-Aligned Ephemeral Bench
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#141413]">
              <Cpu className="w-4 h-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
              <span>Volatile RAM Processing</span>
            </div>
            <p className="text-[11px] text-[#141413]/65 leading-relaxed">
              Uploaded files, APKs, and screenshots are triaged in ephemeral memory only.
            </p>
          </div>
          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#141413]">
              <Fingerprint className="w-4 h-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
              <span>Local SHA-256 Digest</span>
            </div>
            <p className="text-[11px] text-[#141413]/65 leading-relaxed">
              Cryptographic case hashes are computed client-side before ledger storage.
            </p>
          </div>
          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#141413]">
              <Lock className="w-4 h-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
              <span>Zero Raw File Archival</span>
            </div>
            <p className="text-[11px] text-[#141413]/65 leading-relaxed">
              Raw media and binaries are never persisted on Veridex servers or databases.
            </p>
          </div>
        </div>
      </section>

      {/* Personal Counters */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-[#141413]/60">
            {t('prof.myScans')}
          </div>
          <div className="text-2xl font-extrabold font-mono text-[#141413] tabular-nums">
            {personalHistory.length}
          </div>
        </div>
        <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-[#141413]/60">
            {t('prof.threatsFlagged')}
          </div>
          <div className="text-2xl font-extrabold font-mono text-[#B3122F] tabular-nums">
            {highRiskCount}
          </div>
        </div>
        <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-[#141413]/60">
            {t('prof.syncedDevices')}
          </div>
          <div className="text-2xl font-extrabold font-mono text-[#1D5FBF] tabular-nums">
            {isSignedIn ? Math.max(pairedDevices.length, 1) : 1}
          </div>
        </div>
      </section>

      {/* Registered / Paired Devices */}
      {isGoogleSignedIn && pairedDevices.length > 0 && (
        <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#141413]/65">
            {t('prof.connectedDevices')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {pairedDevices.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#141413]/12 bg-[#faf9f6] px-3.5 py-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {d.platform === 'android' ? (
                    <Smartphone className="w-4 h-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                  ) : (
                    <Laptop className="w-4 h-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-semibold text-[#141413] truncate">{d.deviceName}</span>
                </div>
                <span className="text-[11px] font-mono text-[#141413]/65 shrink-0">
                  {d.platform.toUpperCase()} · v{d.appVersion}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Personal Scan History Ledger */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#141413]">
              {t('prof.myHistoryTitle', { count: personalHistory.length })}
            </h3>
            <p className="text-xs text-[#141413]/65">
              {isGoogleSignedIn ? t('prof.myHistorySigned') : t('prof.myHistoryGuest')}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#141413]/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('prof.searchScans')}
              className="w-full min-h-[44px] rounded-xl border border-[#141413]/18 bg-[#faf9f6] pl-10 pr-3.5 py-2 text-xs text-[#141413] placeholder:text-[#141413]/45 focus:outline-none focus:border-[#1D5FBF] focus:ring-1 focus:ring-[#1D5FBF]/30"
            />
          </div>
        </div>

        {personalHistory.length === 0 ? (
          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-8 text-center space-y-3">
            <p className="text-xs text-[#141413]/65">{t('prof.noScans')}</p>
            <button
              type="button"
              onClick={onBackToScanner}
              className="inline-flex items-center justify-center min-h-[44px] rounded-xl bg-[#1D5FBF] px-4 py-2 text-xs font-bold text-white hover:bg-[#174E9E] transition-colors"
            >
              {t('prof.runFirst')}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {personalHistory.map((rec) => {
              const ledgerId = formatCaseLedgerId(rec.id, rec.sha256, rec.createdAt);
              const istTime = formatIstTimestamp(rec.createdAt);
              const verdictColor =
                rec.verdict === 'Potentially Fraudulent'
                  ? 'border-[#B3122F]/35 bg-[#B3122F]/10 text-[#B3122F]'
                  : rec.verdict === 'Suspicious'
                    ? 'border-[#8A5A00]/30 bg-[#8A5A00]/10 text-[#8A5A00]'
                    : 'border-[#0F6B45]/30 bg-[#0F6B45]/10 text-[#0F6B45]';

              return (
                <article
                  key={rec.id}
                  className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono font-bold text-[#1D5FBF] tabular-nums">
                        {ledgerId}
                      </span>
                      <span className={`rounded-md border px-2 py-0.5 font-semibold ${verdictColor}`}>
                        {tVerdict(rec.verdict)} · {rec.riskScore}/100
                      </span>
                      <span className="text-[#141413]/65">{formatScamCategoryLabel(rec.scamCategory)}</span>
                      <span className="font-mono text-[#141413]/65">{rec.channel}</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[#141413]/65">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>{istTime}</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#141413] line-clamp-2 break-words">
                      {rec.inputPreview}
                    </p>
                    {rec.sha256 && (
                      <div
                        title={rec.sha256}
                        className="text-[11px] font-mono text-[#141413]/65 break-all"
                      >
                        SHA-256: <span className="text-[#141413]/85">{truncateHash(rec.sha256)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {rec.sha256 && (
                      <button
                        type="button"
                        onClick={() => handleCopySha256(rec)}
                        className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-[#141413]/15 bg-white px-3 py-2 text-xs font-medium text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
                      >
                        {copiedId === rec.id ? (
                          <Check className="w-3.5 h-3.5 text-[#0F6B45]" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#141413]/65" aria-hidden="true" />
                        )}
                        <span>{copiedId === rec.id ? 'Copied' : 'Copy Hash'}</span>
                      </button>
                    )}

                    {(rec.source === 'session' ||
                      rec.source === 'firestore' ||
                      rec.source === 'turso_user' ||
                      isGoogleAdmin) && (
                      <button
                        type="button"
                        aria-label={`Delete scan ${ledgerId}`}
                        disabled={deletingId === rec.id}
                        onClick={async () => {
                          setDeletingId(rec.id);
                          try {
                            await onDeleteRecord(rec);
                          } finally {
                            setDeletingId(null);
                          }
                        }}
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-[#141413]/15 bg-white p-2.5 text-[#141413]/65 hover:border-[#B3122F] hover:text-[#B3122F] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Account & Data Removal Section */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#141413]">{t('prof.privacyControl')}</h3>
          <p className="text-xs text-[#141413]/65 leading-relaxed max-w-xl">
            {isSignedIn ? t('prof.privacySigned') : t('prof.privacyGuest')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPrivacyPolicy}
            className="inline-flex items-center justify-center min-h-[44px] rounded-xl border border-[#141413]/18 bg-[#faf9f6] px-4 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
          >
            {t('footer.privacyPolicy')}
          </button>
          {isSignedIn && (
            <button
              type="button"
              onClick={onRequestDeleteAccount}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-[#B3122F]/35 bg-[#B3122F]/10 px-4 py-2 text-xs font-bold text-[#B3122F] hover:bg-[#B3122F] hover:text-white transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('hist.deleteAccount')}</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
