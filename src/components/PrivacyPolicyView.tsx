import React from 'react';
import {
  ArrowLeft,
  Database,
  Lock,
  Mail,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { buildDataDeletionMailto, PRIVACY_CONTACT_EMAIL } from '../utils/privacy';
import { useLanguage } from '../contexts/LanguageContext';
import { VeridexLogo } from './VeridexLogo';

interface PrivacyPolicyViewProps {
  isSignedIn: boolean;
  userEmail: string | null;
  onBackToScanner: () => void;
  onOpenProfile: () => void;
  onRequestDeleteAccount: () => void;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  isSignedIn,
  userEmail,
  onBackToScanner,
  onOpenProfile,
  onRequestDeleteAccount,
}) => {
  const { t } = useLanguage();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1D5FBF]">
            <VeridexLogo variant="mono" size={14} className="text-[#1D5FBF]" />
            <span>{t('priv.badge')}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#141413] mt-1">
            {t('priv.title')}
          </h1>
          <p className="text-xs text-[#141413]/65 mt-1">{t('priv.effective')}</p>
        </div>

        <button
          type="button"
          onClick={onBackToScanner}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#141413]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('prof.backScanner')}</span>
        </button>
      </div>

      {/* Plain-Language Summary Card */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 space-y-3">
        <h2 className="text-base font-bold text-[#141413]">{t('priv.summaryTitle')}</h2>
        <p className="text-sm text-[#141413]/80 leading-relaxed">
          Veridex Shield is built to help everyday people and families check suspicious messages,
          links, payment screenshots, voice notes, and APK files calmly and safely. We collect the
          minimum information needed to provide optional cloud sync and community reviews—we{' '}
          <strong className="text-[#141413]">never sell, rent, or trade your personal data</strong>, and
          we do not show third-party targeted advertising.
        </p>
      </section>

      {/* Section 1: Data Collected */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-4 h-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#141413]">{t('priv.s1Title')}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <article className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1D5FBF]">
              <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Google Sign-In &amp; Synced Scan History</span>
            </div>
            <p className="text-xs text-[#141413]/80 leading-relaxed">
              When you sign in with Google, Firebase Authentication receives your email, display
              name, and photo URL. Compact scan summaries (scan type, 120-character query summary,
              verdict, timestamp) are saved privately to your Cloud Firestore &amp; Turso{' '}
              <code className="font-mono text-[#1D5FBF]">user_scans</code> history. Anonymous guest
              scans stay strictly in local browser memory and are never written to Turso.
            </p>
          </article>

          <article className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1D5FBF]">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Community Reviews in Turso</span>
            </div>
            <p className="text-xs text-[#141413]/80 leading-relaxed">
              If you submit feedback in History → Community Reviews, your display name, star rating
              (1–5), scam category tag, comment (up to 250 characters), and timestamp are stored in{' '}
              <strong className="text-[#141413]">Turso (libSQL)</strong> (one review per user/visitor).
              Your email is never shown publicly on reviews.
            </p>
          </article>
        </div>
      </section>

      {/* Section 2: How Scan Inputs Are Processed */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 space-y-3">
        <h2 className="text-base font-bold text-[#141413]">
          2. How Scan Inputs Are Processed (Zero Data Selling)
        </h2>
        <ul className="space-y-2.5 text-xs sm:text-sm text-[#141413]/80 leading-relaxed list-disc pl-5">
          <li>
            <strong className="text-[#141413]">In-memory &amp; real-time analysis:</strong> Messages,
            links, screenshots, voice notes, video clips, and <code className="font-mono text-[#1D5FBF]">.APK</code>{' '}
            files submitted to the scanner are analyzed locally in your browser and, when online
            checks run, transmitted over encrypted HTTPS through our backend strictly to compute
            a scam or phishing verdict.
          </li>
          <li>
            <strong className="text-[#141413]">No storage of uploaded media files:</strong> Raw uploaded
            images, audio recordings, videos, or APK binaries are processed ephemerally in memory
            and are not stored permanently on Veridex Shield servers.
          </li>
          <li>
            <strong className="text-[#141413]">No sale or advertising sharing:</strong> Veridex Shield
            does <strong className="text-[#141413]">not</strong> sell your personal data, scan inputs,
            or reviews to any third party, data broker, or ad network, and does not track you across
            external websites or apps.
          </li>
          <li>
            <strong className="text-[#141413]">Service providers:</strong> Authentication and optional
            cloud history use Google Firebase (Authentication &amp; Cloud Firestore). Public
            community reviews use Turso (libSQL). Live threat lookups use security verification APIs
            solely to evaluate suspicious URLs, domains, file hashes, or synthetic media.
          </li>
        </ul>
      </section>

      {/* Section 3: Data Retention & Security */}
      <section className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 space-y-3">
        <h2 className="text-base font-bold text-[#141413]">3. Data Security &amp; Retention</h2>
        <p className="text-xs sm:text-sm text-[#141413]/80 leading-relaxed">
          All network communication is protected with HTTPS/TLS encryption in transit. Cloud
          Firestore records are protected by strict owner-only security rules so only your verified
          Google account can read or delete your synced profile, paired devices, and personal scan
          history. Synced account data is kept only until you delete it. Intended for general
          audiences (13+), Veridex Shield does not knowingly collect personal data from children.
        </p>
      </section>

      {/* Section 4: Account & Data Removal (Google Play Store Requirement) */}
      <section className="rounded-2xl border border-[#1D5FBF]/25 bg-white shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Trash2 className="w-4 h-4 text-[#B3122F] shrink-0" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#141413]">{t('priv.s4Title')}</h2>
        </div>

        <p className="text-xs sm:text-sm text-[#141413]/80 leading-relaxed">
          In accordance with Google Play Store user data policies, you can permanently delete your
          synced Veridex Shield account and data at any time using either option below:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#141413]">
              Option A: Instant Self-Service Deletion (In-App)
            </h3>
            <p className="text-xs text-[#141413]/80 leading-relaxed">
              Sign in with Google, open <strong className="text-[#141413]">Your Profile</strong> (click
              the <strong className="text-[#141413]">Veridex Shield</strong> logo in the header) or{' '}
              <strong className="text-[#141413]">History → Device Sync</strong>, and select{' '}
              <strong className="text-[#141413]">Delete Account &amp; Data</strong>. Confirming wipes
              your synced profile, connected devices, Turso scan summaries/reviews, and signs you
              out immediately.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={onRequestDeleteAccount}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#B3122F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#961028] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('priv.deleteNow')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#141413]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
                >
                  <span>{t('priv.goToProfile')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#141413]">
              Option B: Email Request (Account or Turso Reviews)
            </h3>
            <p className="text-xs text-[#141413]/80 leading-relaxed">
              If you do not have access to the app or want to remove a Community Review saved in
              Turso, email{' '}
              <strong className="text-[#1D5FBF]">{PRIVACY_CONTACT_EMAIL}</strong> with the subject{' '}
              <strong className="text-[#141413]">&ldquo;Veridex Shield Data Deletion Request&rdquo;</strong>.
              Include your Google account email or review author name/date. Verified requests are
              completed within 7 business days (and no later than 30 days).
            </p>
            <div className="pt-1">
              <a
                href={buildDataDeletionMailto(userEmail)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1D5FBF]/30 bg-[#1D5FBF]/8 px-3.5 py-2 text-xs font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/15 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('priv.emailRequest')}</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
