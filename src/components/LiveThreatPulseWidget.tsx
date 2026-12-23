import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Database,
  Globe,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Zap,
} from 'lucide-react';

export interface ThreatPulseData {
  totalActiveIndicators: number;
  liveFeedIndicators: number;
  communityIndicators: number;
  cacheHitsLast12h: number;
  activeFeedSources: Array<{
    name: string;
    count: number;
    status: 'active' | 'pending';
  }>;
  trendingScamCategories: Array<{
    scamId: string;
    label: string;
    hitCount: number;
  }>;
  recentAnonymizedThreats: Array<{
    indicatorType: string;
    maskedArtifact: string;
    threatTag: string;
    sourceFeed: string;
    hitCount: number;
    lastSeen: string;
  }>;
  lastFeedSyncAt: string | null;
}

interface LiveThreatPulseWidgetProps {
  refreshTrigger?: number;
}

export const LiveThreatPulseWidget: React.FC<LiveThreatPulseWidgetProps> = ({
  refreshTrigger = 0,
}) => {
  const [pulse, setPulse] = useState<ThreatPulseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadPulse = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const resp = await fetch('/api/threat-pulse', {
        signal: AbortSignal.timeout(6000),
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as ThreatPulseData;
      if (data && typeof data.totalActiveIndicators === 'number') {
        setPulse(data);
      }
    } catch {
      // Non-blocking widget
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPulse(false);
  }, [loadPulse, refreshTrigger]);

  return (
    <section
      aria-label="Live Threat Intelligence Pulse"
      className="max-w-5xl mx-auto rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold tracking-wider text-[#0F6B45]">
            <span className="h-2 w-2 rounded-full bg-[#0F6B45] animate-pulse" />
            <span>LIVE THREAT INTELLIGENCE PULSE</span>
            <span className="text-[#141413]/30">·</span>
            <span className="text-[#141413]/70 tabular-nums">
              {pulse ? `${pulse.totalActiveIndicators.toLocaleString()} INDICATORS` : 'SYNCING FEEDS'}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[#141413]">
            Continuous Global Feed &amp; Zero-PII Community Defense
          </h2>
          <p className="text-xs text-[#141413]/65 leading-relaxed max-w-2xl">
            Real-time phishing &amp; malware feeds plus anonymized community pattern extraction. Personal phone numbers, Aadhaar, emails, and raw messages are stripped before storage.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          {pulse && pulse.cacheHitsLast12h > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D5FBF]/30 bg-[#1D5FBF]/8 px-2.5 py-1.5 font-mono text-[11px] text-[#1D5FBF] tabular-nums">
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{pulse.cacheHitsLast12h} 12h Cache Hits</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => void loadPulse(true)}
            disabled={refreshing}
            aria-label="Refresh live threat pulse"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#141413]/15 bg-[#faf9f6] px-3 py-1.5 font-mono text-[11px] text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#1D5FBF]' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Feed Source Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(pulse?.activeFeedSources || [
          { name: 'OpenPhish', count: 0, status: 'pending' as const },
          { name: 'URLhaus', count: 0, status: 'pending' as const },
          { name: 'Phishing.Database', count: 0, status: 'pending' as const },
          { name: 'Community Patterns', count: 0, status: 'active' as const },
        ]).map((src) => (
          <div
            key={src.name}
            className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#141413]/75 truncate">
                {src.name === 'Community Patterns' ? (
                  <Database className="w-3.5 h-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-[#0F6B45] shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{src.name}</span>
              </span>
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  src.count > 0 ? 'bg-[#0F6B45]' : 'bg-[#8A5A00]/65'
                }`}
              />
            </div>
            <div className="font-mono text-lg font-bold text-[#141413] tabular-nums">
              {loading && !pulse ? '—' : src.count.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      {/* Trending Categories & Recent Anonymized Artifacts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#141413]/75">
            <TrendingUp className="w-3.5 h-3.5 text-[#1D5FBF]" aria-hidden="true" />
            <span>Top Trending Threat Categories</span>
          </div>
          {pulse && pulse.trendingScamCategories.length > 0 ? (
            <ul className="space-y-1.5">
              {pulse.trendingScamCategories.map((cat) => (
                <li
                  key={cat.scamId}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white border border-[#141413]/10 px-3 py-1.5 text-xs"
                >
                  <span className="text-[#141413] truncate">{cat.label}</span>
                  <span className="font-mono text-[11px] text-[#1D5FBF] font-semibold tabular-nums shrink-0">
                    {cat.hitCount.toLocaleString()} hits
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#141413]/55 py-2">
              {loading ? 'Loading telemetry...' : 'Waiting for community threat telemetry...'}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#141413]/75">
            <ShieldAlert className="w-3.5 h-3.5 text-[#B3122F]" aria-hidden="true" />
            <span>Recent Anonymized Indicators (Zero PII)</span>
          </div>
          {pulse && pulse.recentAnonymizedThreats.length > 0 ? (
            <ul className="space-y-1.5">
              {pulse.recentAnonymizedThreats.slice(0, 5).map((item, idx) => (
                <li
                  key={`${item.maskedArtifact}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#141413]/10 px-3 py-1.5 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <Activity className="w-3 h-3 text-[#B3122F] shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[11px] text-[#141413] truncate">
                      {item.maskedArtifact}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded bg-[#f2f0ea] px-1.5 py-0.5 font-mono text-[10px] text-[#141413]/75">
                      {item.sourceFeed}
                    </span>
                    <span className="font-mono text-[10px] text-[#8A5A00] font-semibold tabular-nums">
                      ×{item.hitCount}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#141413]/55 py-2">
              {loading ? 'Syncing indicators...' : 'Feed indicators populating in background.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
