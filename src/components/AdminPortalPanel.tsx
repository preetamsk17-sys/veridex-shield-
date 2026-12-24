import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  UserX,
  Users,
  Zap,
} from 'lucide-react';
import type {
  AdminUserReview,
  GroupedUserScans,
  TursoStorageStats,
} from '../utils/reviews';
import type { ServerAdminStatus } from './HistoryEvaluationResearchView';
import { useLanguage } from '../contexts/LanguageContext';
import { VeridexLogo } from './VeridexLogo';

interface AdminPortalPanelProps {
  serverAdminToken: string | null;
  serverAdminStatus: ServerAdminStatus;
  isGoogleAdmin?: boolean;
  googleEmail?: string | null;
  onAdminGoogleLogin?: () => Promise<{ ok: boolean; error?: string }>;
  onAdminBootstrap: (
    userId: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onAdminLogin: (
    userId: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onAdminLogout: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const AdminPortalPanel: React.FC<AdminPortalPanelProps> = ({
  serverAdminToken,
  serverAdminStatus,
  isGoogleAdmin,
  googleEmail,
  onAdminGoogleLogin,
  onAdminBootstrap,
  onAdminLogin,
  onAdminLogout,
}) => {
  const { tVerdict } = useLanguage();

  const [userIdInput, setUserIdInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [adminSection, setAdminSection] = useState<'users' | 'reviews' | 'storage'>('users');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const [groupedUsers, setGroupedUsers] = useState<GroupedUserScans[]>([]);
  const [totalUserScans, setTotalUserScans] = useState(0);
  const [expandedUids, setExpandedUids] = useState<Record<string, boolean>>({});
  const [adminReviews, setAdminReviews] = useState<AdminUserReview[]>([]);
  const [storageStats, setStorageStats] = useState<TursoStorageStats | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmCleanup, setConfirmCleanup] = useState<
    'clear_older_30_days' | 'purge_all_scans' | 'reset_reviews' | null
  >(null);

  const fetchAllAdminData = useCallback(async () => {
    if (!serverAdminToken) return;
    setLoadingData(true);
    setDataError('');
    try {
      const headers = { Authorization: `Bearer ${serverAdminToken}` };
      const [scansRes, reviewsRes, storageRes] = await Promise.all([
        fetch('/api/admin/user-scans', { headers }),
        fetch('/api/admin/reviews', { headers }),
        fetch('/api/admin/storage', { headers }),
      ]);

      if (scansRes.status === 401 || reviewsRes.status === 401 || storageRes.status === 401) {
        onAdminLogout();
        setAuthError('Admin session expired. Please sign in again.');
        return;
      }

      if (scansRes.ok) {
        const scansData = (await scansRes.json()) as {
          users?: GroupedUserScans[];
          totalScans?: number;
        };
        setGroupedUsers(scansData.users || []);
        setTotalUserScans(scansData.totalScans || 0);
      }

      if (reviewsRes.ok) {
        const revData = (await reviewsRes.json()) as { reviews?: AdminUserReview[] };
        setAdminReviews(revData.reviews || []);
      }

      if (storageRes.ok) {
        const stData = (await storageRes.json()) as TursoStorageStats;
        setStorageStats(stData);
      }
    } catch {
      setDataError('Failed to reach Admin APIs. Please retry.');
    } finally {
      setLoadingData(false);
    }
  }, [serverAdminToken, onAdminLogout]);

  useEffect(() => {
    if (serverAdminToken) {
      void fetchAllAdminData();
    } else {
      setGroupedUsers([]);
      setAdminReviews([]);
      setStorageStats(null);
    }
  }, [serverAdminToken, fetchAllAdminData]);

  const handleAuthSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError('');
    const uid = userIdInput.trim();
    const pass = passcodeInput;
    if (!uid || !pass) {
      setAuthError('Enter both Admin User ID and Admin Passcode.');
      return;
    }

    setAuthBusy(true);
    try {
      const result = serverAdminStatus.needsBootstrap
        ? await onAdminBootstrap(uid, pass)
        : await onAdminLogin(uid, pass);
      if (!result.ok) {
        setAuthError(result.error || 'Authentication failed.');
      } else {
        setPasscodeInput('');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDeleteSingleUserScan = async (scanId: string) => {
    if (!serverAdminToken) return;
    setBusyKey(`scan_${scanId}`);
    setDataError('');
    try {
      const resp = await fetch(`/api/admin/user-scans/${encodeURIComponent(scanId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${serverAdminToken}` },
      });
      if (!resp.ok) throw new Error('Delete failed');
      setActionNotice('Deleted scan log.');
      await fetchAllAdminData();
    } catch {
      setDataError('Unable to delete individual scan log.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteFullUserData = async (uid: string, label: string) => {
    if (!serverAdminToken) return;
    setBusyKey(`user_${uid}`);
    setDataError('');
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${serverAdminToken}` },
      });
      if (!resp.ok) throw new Error('User purge failed');
      setActionNotice(`Deleted all Turso scan history and reviews for ${label}.`);
      await fetchAllAdminData();
    } catch {
      setDataError('Unable to remove user history/account data.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleReviewHidden = async (review: AdminUserReview) => {
    if (!serverAdminToken) return;
    setBusyKey(`rev_vis_${review.id}`);
    setDataError('');
    try {
      const resp = await fetch(`/api/admin/reviews/${encodeURIComponent(review.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverAdminToken}`,
        },
        body: JSON.stringify({ hidden: !review.hidden }),
      });
      if (!resp.ok) throw new Error('Visibility update failed');
      setActionNotice(
        !review.hidden
          ? `Review by ${review.authorName} is now hidden from public view.`
          : `Review by ${review.authorName} is visible again.`
      );
      await fetchAllAdminData();
    } catch {
      setDataError('Unable to update review visibility.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!serverAdminToken) return;
    setBusyKey(`rev_del_${reviewId}`);
    setDataError('');
    try {
      const resp = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${serverAdminToken}` },
      });
      if (!resp.ok) throw new Error('Delete review failed');
      setActionNotice('Review permanently deleted from Turso.');
      await fetchAllAdminData();
    } catch {
      setDataError('Unable to delete review.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRunCleanup = async (
    action: 'clear_older_30_days' | 'purge_all_scans' | 'reset_reviews'
  ) => {
    if (!serverAdminToken) return;
    setBusyKey(`cleanup_${action}`);
    setDataError('');
    try {
      const resp = await fetch('/api/admin/storage/cleanup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverAdminToken}`,
        },
        body: JSON.stringify({ action }),
      });
      if (!resp.ok) throw new Error('Cleanup failed');
      const data = (await resp.json()) as { stats?: TursoStorageStats };
      if (data.stats) setStorageStats(data.stats);
      setConfirmCleanup(null);
      setActionNotice(
        action === 'clear_older_30_days'
          ? 'Cleared scan logs older than 30 days.'
          : action === 'purge_all_scans'
            ? 'Purged all Turso user scan logs.'
            : 'Reset all reviews in Turso.'
      );
      await fetchAllAdminData();
    } catch {
      setDataError('Database cleanup failed. Please retry.');
    } finally {
      setBusyKey(null);
    }
  };

  if (!serverAdminToken) {
    return (
      <section className="max-w-lg mx-auto rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1D5FBF]/10 border border-[#1D5FBF]/25 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-[#1D5FBF]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#141413]">Admin Control Portal</h2>
            <p className="text-xs text-[#141413]/65">
              {serverAdminStatus.needsBootstrap
                ? 'First-time setup: claim Admin User ID & Passcode to manage Turso data.'
                : 'Sign in with ADMIN_USER_ID and ADMIN_PASSCODE to manage user scans, reviews, and storage.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-3.5">
          <label className="block text-xs text-[#141413]/80 font-medium space-y-1">
            <span>Admin User ID</span>
            <input
              type="text"
              autoComplete="username"
              value={userIdInput}
              onChange={(e) => setUserIdInput(e.target.value)}
              placeholder="ADMIN_USER_ID"
              className="w-full min-h-[44px] rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#141413]/45 focus:outline-none focus:border-[#1D5FBF] focus:bg-white"
            />
          </label>

          <label className="block text-xs text-[#141413]/80 font-medium space-y-1">
            <span>Admin Passcode</span>
            <input
              type="password"
              autoComplete="current-password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="ADMIN_PASSCODE"
              className="w-full min-h-[44px] rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#141413]/45 focus:outline-none focus:border-[#1D5FBF] focus:bg-white"
            />
          </label>

          {authError && (
            <p role="alert" className="text-xs font-medium text-[#B3122F]">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-2.5 text-sm font-bold text-[#faf9f6] hover:bg-[#1D5FBF] disabled:opacity-60 transition-colors"
          >
            {authBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>
              {serverAdminStatus.needsBootstrap ? 'Configure & Unlock Admin' : 'Unlock Admin Portal'}
            </span>
          </button>

          {isGoogleAdmin && onAdminGoogleLogin && (
            <button
              type="button"
              disabled={authBusy}
              onClick={async () => {
                setAuthError('');
                setAuthBusy(true);
                try {
                  const res = await onAdminGoogleLogin();
                  if (!res.ok) {
                    setAuthError(res.error || 'Could not unlock using Google admin account.');
                  }
                } finally {
                  setAuthBusy(false);
                }
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F6B45]/30 bg-[#0F6B45]/10 px-4 py-2.5 text-xs font-bold text-[#0F6B45] hover:bg-[#0F6B45]/15 disabled:opacity-60 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Unlock with Verified Google Admin ({googleEmail})</span>
            </button>
          )}
        </form>
      </section>
    );
  }

  const quotaPct = storageStats
    ? Math.min(100, Math.round((storageStats.estimatedTotalBytes / storageStats.freeTierQuotaBytes) * 1000) / 10)
    : 0;

  return (
    <div className="space-y-5">
      {/* Admin Top Bar */}
      <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <VeridexLogo variant="mark" size={24} />
          <div className="text-xs">
            <span className="font-bold text-[#141413]">Admin Session Active</span>
            {serverAdminStatus.adminUserId && (
              <span className="text-[#141413]/65 ml-1.5">({serverAdminStatus.adminUserId})</span>
            )}
            <span className="text-[#141413]/60 ml-2">
              · {groupedUsers.length} users · {totalUserScans} scans · {adminReviews.length} reviews
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchAllAdminData()}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#141413]/15 bg-[#faf9f6] px-3 py-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-[#141413] hover:border-[#1D5FBF]/50 hover:text-[#1D5FBF]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#B3122F]/35 bg-[#B3122F]/8 px-3 py-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-bold text-[#B3122F] hover:bg-[#B3122F] hover:text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock Admin</span>
          </button>
        </div>
      </div>

      {/* Live Traffic & Protection Metrics */}
      <section aria-label="Live Traffic and Protection Metrics" className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs text-[#141413]/65">
            <span>Total Scans</span>
            <Activity className="w-3.5 h-3.5 text-[#1D5FBF]" aria-hidden="true" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#1D5FBF] tabular-nums">
            {storageStats?.trafficStats?.totalScans ?? 0}
          </div>
          <div className="text-[11px] text-[#141413]/55">
            Cumulative triage executions
          </div>
        </div>

        <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs text-[#141413]/65">
            <span>Threats Blocked</span>
            <ShieldAlert className="w-3.5 h-3.5 text-[#B3122F]" aria-hidden="true" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#B3122F] tabular-nums">
            {storageStats?.trafficStats?.threatsBlocked ?? 0}
          </div>
          <div className="text-[11px] text-[#141413]/55">
            Suspicious &amp; Fraudulent intercepts
          </div>
        </div>

        <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs text-[#141413]/65">
            <span>Deterministic Cache Hits</span>
            <Zap className="w-3.5 h-3.5 text-[#0F6B45]" aria-hidden="true" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#0F6B45] tabular-nums">
            {storageStats?.trafficStats?.cacheHits ?? 0}
          </div>
          <div className="text-[11px] text-[#141413]/55">
            Instant cross-device verdict parity
            {storageStats?.trafficStats?.updatedAt
              ? ` · ${new Date(storageStats.trafficStats.updatedAt).toLocaleTimeString()}`
              : ''}
          </div>
        </div>
      </section>

      {/* Sub-Section Switcher */}
      <div className="flex items-center gap-1.5 rounded-xl border border-[#141413]/12 bg-[#f2f0ea] p-1 w-full sm:w-fit overflow-x-auto whitespace-nowrap no-scrollbar">
        {[
          { id: 'users' as const, label: `User Scan Logs (${groupedUsers.length})`, icon: Users },
          { id: 'reviews' as const, label: `Review Moderation (${adminReviews.length})`, icon: MessageSquare },
          { id: 'storage' as const, label: 'Turso Storage & Cleanup', icon: HardDrive },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setAdminSection(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              adminSection === id
                ? 'bg-[#1D5FBF] text-white shadow-sm'
                : 'text-[#141413]/70 hover:text-[#141413] hover:bg-white/60'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {dataError && (
        <div role="alert" className="rounded-xl border border-[#B3122F]/35 bg-[#B3122F]/8 px-4 py-2.5 text-xs text-[#B3122F] font-medium">
          {dataError}
        </div>
      )}

      {actionNotice && (
        <div role="status" className="rounded-xl border border-[#0F6B45]/30 bg-[#0F6B45]/8 px-4 py-2.5 text-xs text-[#0F6B45] font-medium flex items-center justify-between gap-2">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice('')}
            className="text-[#0F6B45] hover:underline text-[11px] font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Section 1: User Scan Logs (Grouped by Display Name & Email) */}
      {adminSection === 'users' && (
        <section className="space-y-3">
          {loadingData && groupedUsers.length === 0 ? (
            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 text-xs text-[#141413]/65 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#1D5FBF]" aria-hidden="true" />
              <span>Loading signed-in user scan logs...</span>
            </div>
          ) : groupedUsers.length === 0 ? (
            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#141413]">No signed-in user scan logs yet</p>
              <p className="text-xs text-[#141413]/65">
                Anonymous scans never touch Turso. Compact scan summaries appear here once Google users run checks.
              </p>
            </div>
          ) : (
            groupedUsers.map((group) => {
              const isOpen = Boolean(expandedUids[group.userUid]);
              return (
                <article key={group.userUid} className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm overflow-hidden">
                  <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedUids((prev) => ({
                          ...prev,
                          [group.userUid]: !prev[group.userUid],
                        }))
                      }
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#141413]/55 shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#141413] truncate">
                          {group.userName || 'Signed-In User'}
                          {group.userEmail ? (
                            <span className="ml-2 text-xs font-normal text-[#1D5FBF]">
                              {group.userEmail}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-[#141413]/60 font-mono truncate">
                          UID: {group.userUid} · {group.totalScans}{' '}
                          {group.totalScans === 1 ? 'scan' : 'scans'} · Last:{' '}
                          {new Date(group.latestScanAt).toLocaleString()}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={busyKey === `user_${group.userUid}`}
                      onClick={() =>
                        void handleDeleteFullUserData(
                          group.userUid,
                          group.userEmail || group.userName || group.userUid
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#B3122F]/35 bg-[#B3122F]/8 px-3 py-1.5 text-xs font-bold text-[#B3122F] hover:bg-[#B3122F] hover:text-white transition-colors shrink-0"
                    >
                      <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete User Data</span>
                    </button>
                  </div>

                  {isOpen && (
                    <div className="border-t border-[#141413]/10 bg-[#faf9f6] divide-y divide-[#141413]/10">
                      {group.scans.map((scan) => (
                        <div
                          key={scan.id}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-bold ${
                                  scan.verdict === 'Potentially Fraudulent'
                                    ? 'text-[#B3122F]'
                                    : scan.verdict === 'Suspicious'
                                      ? 'text-[#8A5A00]'
                                      : 'text-[#0F6B45]'
                                }`}
                              >
                                {tVerdict(scan.verdict)} ({scan.riskScore}/100)
                              </span>
                              <span className="font-mono text-[#141413]/65">{scan.scanType}</span>
                              <span className="text-[#141413]/55">
                                {new Date(scan.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-[#141413]/85 break-words">{scan.querySummary}</p>
                          </div>

                          <button
                            type="button"
                            aria-label={`Delete scan ${scan.id}`}
                            disabled={busyKey === `scan_${scan.id}`}
                            onClick={() => void handleDeleteSingleUserScan(scan.id)}
                            className="rounded-lg border border-[#141413]/15 bg-white p-2 text-[#141413]/60 hover:border-[#B3122F]/50 hover:text-[#B3122F] shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Section 2: Review Moderation */}
      {adminSection === 'reviews' && (
        <section className="space-y-3">
          {adminReviews.length === 0 ? (
            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-8 text-center text-xs text-[#141413]/65">
              No reviews stored in Turso.
            </div>
          ) : (
            adminReviews.map((rev) => (
              <article
                key={rev.id}
                className={`rounded-2xl border bg-white shadow-sm p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  rev.hidden ? 'opacity-75 border-[#8A5A00]/35' : 'border-[#141413]/12'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#141413]">{rev.authorName}</span>
                    {rev.userEmail && (
                      <span className="font-mono text-[11px] text-[#1D5FBF]">{rev.userEmail}</span>
                    )}
                    <span className="inline-flex items-center gap-0.5 text-amber-600 font-mono font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                      {rev.rating}/5
                    </span>
                    <span className="text-[#141413]/65">· {rev.category}</span>
                    {rev.hidden && (
                      <span className="rounded bg-[#8A5A00]/12 border border-[#8A5A00]/30 px-1.5 py-0.5 text-[10px] font-bold text-[#8A5A00] uppercase">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#141413]/85 break-words">{rev.comment}</p>
                  <div className="text-[11px] font-mono text-[#141413]/55">
                    UID: {rev.userUid || '—'} · {new Date(rev.updatedAt || rev.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyKey === `rev_vis_${rev.id}`}
                    onClick={() => void handleToggleReviewHidden(rev)}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#141413]/15 bg-[#faf9f6] px-3 py-1.5 text-xs font-medium text-[#141413] hover:border-[#1D5FBF]/50 hover:text-[#1D5FBF]"
                  >
                    {rev.hidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Unhide</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hide</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busyKey === `rev_del_${rev.id}`}
                    onClick={() => void handleDeleteReview(rev.id)}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#B3122F]/35 bg-[#B3122F]/8 px-3 py-1.5 text-xs font-bold text-[#B3122F] hover:bg-[#B3122F] hover:text-white transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Section 3: Turso Database Storage Monitor & Cleanup */}
      {adminSection === 'storage' && (
        <section className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
              <div className="text-xs text-[#141413]/65">User Scan Rows</div>
              <div className="font-mono text-2xl font-bold text-[#1D5FBF] tabular-nums">
                {storageStats?.scansCount ?? 0}
              </div>
              <div className="text-[11px] text-[#141413]/55">
                {formatBytes(storageStats?.estimatedScansBytes ?? 0)} · &gt;30d:{' '}
                {storageStats?.olderThan30DaysScansCount ?? 0}
              </div>
            </div>

            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
              <div className="text-xs text-[#141413]/65">Community Reviews</div>
              <div className="font-mono text-2xl font-bold text-[#141413] tabular-nums">
                {storageStats?.reviewsCount ?? 0}
              </div>
              <div className="text-[11px] text-[#141413]/55">
                Visible: {storageStats?.visibleReviewsCount ?? 0} · Hidden:{' '}
                {storageStats?.hiddenReviewsCount ?? 0}
              </div>
            </div>

            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
              <div className="text-xs text-[#141413]/65">Estimated Total Storage</div>
              <div className="font-mono text-2xl font-bold text-[#0F6B45] tabular-nums">
                {formatBytes(storageStats?.estimatedTotalBytes ?? 0)}
              </div>
              <div className="text-[11px] text-[#141413]/55">
                Backend: {storageStats?.storageBackend === 'turso' ? 'Turso Cloud' : 'Local libSQL'}
              </div>
            </div>

            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-1">
              <div className="text-xs text-[#141413]/65">Free-Tier Usage</div>
              <div className="font-mono text-2xl font-bold text-[#141413] tabular-nums">
                {quotaPct}%
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#f2f0ea] overflow-hidden mt-1.5">
                <div
                  className="h-full bg-[#1D5FBF] rounded-full"
                  style={{ width: `${Math.max(2, Math.min(100, quotaPct))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#1D5FBF]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#141413]">One-Click Storage Cleanup Controls</h3>
            </div>
            <p className="text-xs text-[#141413]/65">
              Keep Turso free-tier storage lean by pruning old user scans or resetting moderation tables cleanly.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={Boolean(busyKey)}
                onClick={() => setConfirmCleanup('clear_older_30_days')}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-[#1D5FBF]/35 bg-[#1D5FBF]/8 px-4 py-2 text-xs font-bold text-[#1D5FBF] hover:bg-[#1D5FBF]/15 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Scans Older Than 30 Days</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyKey)}
                onClick={() => setConfirmCleanup('purge_all_scans')}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-[#B3122F]/35 bg-[#B3122F]/8 px-4 py-2 text-xs font-bold text-[#B3122F] hover:bg-[#B3122F] hover:text-white transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Purge All Scan Logs</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyKey)}
                onClick={() => setConfirmCleanup('reset_reviews')}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-[#8A5A00]/35 bg-[#8A5A00]/10 px-4 py-2 text-xs font-bold text-[#8A5A00] hover:bg-[#8A5A00]/20 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Reviews</span>
              </button>
            </div>

            {confirmCleanup && (
              <div className="rounded-xl border border-[#B3122F]/35 bg-[#B3122F]/8 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-[#141413] font-medium">
                  Confirm cleanup:{' '}
                  <strong>
                    {confirmCleanup === 'clear_older_30_days'
                      ? 'Clear all user scans older than 30 days'
                      : confirmCleanup === 'purge_all_scans'
                        ? 'Permanently delete ALL user_scans rows'
                        : 'Permanently delete ALL reviews rows'}
                  </strong>
                  ?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCleanup(null)}
                    className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#141413]/15 bg-white px-3 py-1.5 font-semibold text-[#141413]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyKey)}
                    onClick={() => void handleRunCleanup(confirmCleanup)}
                    className="min-h-[44px] sm:min-h-[36px] rounded-lg bg-[#B3122F] px-3 py-1.5 font-bold text-white hover:bg-[#961028]"
                  >
                    {busyKey ? 'Running...' : 'Confirm Cleanup'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
