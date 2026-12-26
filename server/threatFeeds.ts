import crypto from 'node:crypto';
import type { Client as LibsqlClient } from '@libsql/client';
import {
  extractUrlsFromText,
  isAllowlistedHost,
  parseDomainParts,
  RESOLUTION_BLUEPRINTS,
  type ScamTaxonomyId,
} from '../src/utils/scamEngine.ts';
import { parseUpiPaymentUri } from '../src/utils/binaryForensics.ts';

export type ThreatFeedSource = 'OpenPhish' | 'URLhaus' | 'PhishingDatabase' | 'VeridexCommunity';
export type ThreatIndicatorType = 'url' | 'domain' | 'apk_package' | 'file_sha256' | 'upi_vpa';

export interface ThreatIntelMatch {
  indicatorHash: string;
  indicatorType: ThreatIndicatorType;
  domainOrUrl: string;
  sourceFeed: ThreatFeedSource;
  threatTag: string;
  hitCount: number;
  isLiveGlobalFeed: boolean;
}

export interface ParsedFeedIndicator {
  indicatorHash: string;
  indicatorType: 'url' | 'domain';
  domainOrUrl: string;
  registrableDomain: string;
  sourceFeed: Exclude<ThreatFeedSource, 'VeridexCommunity'>;
  threatTag: string;
}

export interface AnonymizedThreatArtifact {
  indicatorHash: string;
  indicatorType: ThreatIndicatorType;
  domainOrUrl: string;
  sourceFeed: 'VeridexCommunity';
  threatTag: string;
}

export interface ThreatPulseSnapshot {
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
    indicatorType: ThreatIndicatorType;
    maskedArtifact: string;
    threatTag: string;
    sourceFeed: ThreatFeedSource;
    hitCount: number;
    lastSeen: string;
  }>;
  lastFeedSyncAt: string | null;
}

const MULTI_TENANT_PLATFORM_HOSTS = new Set([
  'google.com',
  'sites.google.com',
  'drive.google.com',
  'docs.google.com',
  'forms.gle',
  'github.com',
  'githubusercontent.com',
  'github.io',
  'gitlab.io',
  'blogspot.com',
  'wordpress.com',
  'wixsite.com',
  'weebly.com',
  'firebaseapp.com',
  'web.app',
  'pages.dev',
  'workers.dev',
  'vercel.app',
  'netlify.app',
  'herokuapp.com',
  'replit.app',
  'cloudfront.net',
  'amazonaws.com',
  'azurewebsites.net',
  'bit.ly',
  'tinyurl.com',
  't.co',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  't.me',
  'wa.me',
  'telegram.me',
  'whatsapp.com',
  'facebook.com',
  'instagram.com',
  'youtube.com',
  'youtu.be',
  '000webhostapp.com',
  'weeblysite.com',
  'square.site',
  'myshopify.com',
  'godaddysites.com',
  'notion.site',
  'carrd.co',
  'glitch.me',
]);

const PERSONAL_EMAIL_HOSTS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'me.com',
  'protonmail.com',
  'proton.me',
  'rediffmail.com',
  'aol.com',
  'zoho.com',
]);

const UPI_PSP_SUFFIXES = new Set([
  'okaxis',
  'okicici',
  'okhdfcbank',
  'oksbi',
  'ybl',
  'ibl',
  'axl',
  'paytm',
  'ptyes',
  'ptaxis',
  'ptsbi',
  'pthdfc',
  'apl',
  'upi',
  'barodampay',
  'fbl',
  'ikwik',
  'indus',
  'kotak',
  'pingpay',
  'postbank',
  'rbl',
  'sbi',
  'sib',
  'uboi',
  'unionbank',
  'yesbank',
  'icici',
  'hdfcbank',
  'axisbank',
  'federal',
  'airtel',
  'jio',
  'freecharge',
]);

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'msclkid',
  's',
  'ref',
  'phone',
  'mobile',
  'email',
  'name',
  'user',
  'token',
]);

export function hashThreatIndicator(indicatorType: ThreatIndicatorType, normalizedValue: string): string {
  return crypto
    .createHash('sha256')
    .update(`${indicatorType}:${normalizedValue.trim().toLowerCase()}`)
    .digest('hex');
}

export function isMultiTenantPlatformHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^www\./, '');
  if (!host) return false;
  for (const platform of MULTI_TENANT_PLATFORM_HOSTS) {
    if (host === platform || host.endsWith(`.${platform}`)) {
      return true;
    }
  }
  return false;
}

export function stripPiiFromArtifact(raw: string): string {
  return raw
    .replace(/(?:\+?91[\s-]?)?\b[6-9]\d{9}\b/g, '[redacted-phone]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[redacted-id]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[redacted-taxid]')
    .replace(
      /\b[A-Za-z0-9._%+-]+@(?:gmail|googlemail|yahoo|outlook|hotmail|live|icloud|protonmail|proton|rediffmail|aol)\.[a-z.]{2,}\b/gi,
      '[redacted-email]'
    )
    .trim();
}

function isPrivateOrLocalHost(host: string): boolean {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

export function canonicalizeThreatUrl(rawUrl: string): {
  canonicalUrl: string;
  host: string;
  registrableDomain: string;
} | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1800) return null;
  if (/^\s*(javascript|data|vbscript|file):/i.test(trimmed)) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || !host.includes('.') || isPrivateOrLocalHost(host)) return null;
    if (isAllowlistedHost(host)) return null;

    const parts = parseDomainParts(host);
    const registrableDomain = (parts.registrableDomain || host).toLowerCase();
    if (!registrableDomain || isAllowlistedHost(registrableDomain)) return null;

    for (const key of Array.from(parsed.searchParams.keys())) {
      const lowerKey = key.toLowerCase();
      const val = parsed.searchParams.get(key) || '';
      if (
        TRACKING_QUERY_PARAMS.has(lowerKey) ||
        /\b[6-9]\d{9}\b/.test(val) ||
        /@(?:gmail|yahoo|outlook|hotmail|icloud)/i.test(val)
      ) {
        parsed.searchParams.delete(key);
      }
    }

    const portPart =
      parsed.port &&
      !((parsed.protocol === 'http:' && parsed.port === '80') || (parsed.protocol === 'https:' && parsed.port === '443'))
        ? `:${parsed.port}`
        : '';
    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
    const cleanQuery = parsed.search || '';
    const canonicalUrl = `${parsed.protocol}//${host}${portPart}${cleanPath}${cleanQuery}`.slice(0, 260);
    return { canonicalUrl, host, registrableDomain };
  } catch {
    return null;
  }
}

export function parseFeedLines(
  rawText: string,
  sourceFeed: Exclude<ThreatFeedSource, 'VeridexCommunity'>,
  defaultTag: string,
  maxItems = 3500
): ParsedFeedIndicator[] {
  const results: ParsedFeedIndicator[] = [];
  const seenHashes = new Set<string>();
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    if (results.length >= maxItems) break;
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;

    // Handle CSV format (e.g. PhishStats CSV: date,score,url,ip,...)
    let token = line;
    if (line.includes(',') && line.includes('http')) {
      const csvParts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
      const urlCol = csvParts.find((c) => /^https?:\/\//i.test(c));
      if (!urlCol) continue;
      token = urlCol;
    }

    const isDomainOnly = !token.includes('/') && !token.includes(':');
    if (isDomainOnly) {
      const cleanHost = token.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleanHost)) continue;
      if (isPrivateOrLocalHost(cleanHost) || isAllowlistedHost(cleanHost) || isMultiTenantPlatformHost(cleanHost)) {
        continue;
      }
      const parts = parseDomainParts(cleanHost);
      const domain = parts.registrableDomain || cleanHost;
      if (isAllowlistedHost(domain) || isMultiTenantPlatformHost(domain)) continue;
      const hash = hashThreatIndicator('domain', domain);
      if (seenHashes.has(hash)) continue;
      seenHashes.add(hash);
      results.push({
        indicatorHash: hash,
        indicatorType: 'domain',
        domainOrUrl: domain,
        registrableDomain: domain,
        sourceFeed,
        threatTag: defaultTag,
      });
      continue;
    }

    const canonical = canonicalizeThreatUrl(token);
    if (!canonical) continue;
    const urlHash = hashThreatIndicator('url', canonical.canonicalUrl);
    if (!seenHashes.has(urlHash)) {
      seenHashes.add(urlHash);
      results.push({
        indicatorHash: urlHash,
        indicatorType: 'url',
        domainOrUrl: canonical.canonicalUrl,
        registrableDomain: canonical.registrableDomain,
        sourceFeed,
        threatTag: defaultTag,
      });
    }
  }

  return results;
}

export function extractAnonymizedThreatArtifacts(params: {
  riskScore: number;
  scamId: string;
  text: string;
  urls: string[];
  fileName?: string;
  fileSha256?: string;
  apkPackageName?: string;
  apkCertSha256?: string;
}): AnonymizedThreatArtifact[] {
  if (params.riskScore < 65) return [];

  const artifacts: AnonymizedThreatArtifact[] = [];
  const seen = new Set<string>();
  const cleanTag = (params.scamId || 'suspected_scam').replace(/[^a-z0-9_-]/gi, '_').slice(0, 64);

  const pushArtifact = (indicatorType: ThreatIndicatorType, rawValue: string, threatTag = cleanTag) => {
    const cleanVal = stripPiiFromArtifact(rawValue).slice(0, 240);
    if (!cleanVal || cleanVal.includes('[redacted-')) return;
    const hash = hashThreatIndicator(indicatorType, cleanVal);
    if (seen.has(hash)) return;
    seen.add(hash);
    artifacts.push({
      indicatorHash: hash,
      indicatorType,
      domainOrUrl: cleanVal,
      sourceFeed: 'VeridexCommunity',
      threatTag,
    });
  };

  // 1. Extract malicious URLs & non-platform registrable domains (never allowlisted official roots)
  const candidateUrls = Array.from(new Set([...params.urls, ...extractUrlsFromText(params.text)])).slice(0, 10);
  for (const rawUrl of candidateUrls) {
    const canonical = canonicalizeThreatUrl(rawUrl);
    if (!canonical) continue;
    pushArtifact('url', canonical.canonicalUrl);
    if (!isMultiTenantPlatformHost(canonical.registrableDomain)) {
      pushArtifact('domain', canonical.registrableDomain);
    }
  }

  // 2. Extract scam UPI VPA handles while strictly excluding personal email addresses
  const upiParsed = parseUpiPaymentUri(params.text);
  if (upiParsed?.payeeVpa && upiParsed.payeeVpa.includes('@')) {
    const [localPart, pspDomain] = upiParsed.payeeVpa.toLowerCase().split('@');
    if (localPart && pspDomain && !PERSONAL_EMAIL_HOSTS.has(pspDomain)) {
      pushArtifact('upi_vpa', `${localPart}@${pspDomain}`, 'upi_phishing_bank_fraud');
    }
  }
  const vpaMatches = params.text.match(/\b[a-zA-Z0-9._-]{2,40}@[a-z]{2,20}\b/g) || [];
  for (const candidateVpa of vpaMatches.slice(0, 5)) {
    const lower = candidateVpa.toLowerCase();
    const psp = lower.split('@')[1] || '';
    if (UPI_PSP_SUFFIXES.has(psp) && !PERSONAL_EMAIL_HOSTS.has(psp)) {
      pushArtifact('upi_vpa', lower, 'upi_phishing_bank_fraud');
    }
  }

  // 3. Extract APK package identifiers & binary/cert SHA-256 hashes
  if (params.apkPackageName && /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(params.apkPackageName.trim())) {
    pushArtifact('apk_package', params.apkPackageName.trim().toLowerCase(), 'fake_loan_apk');
  }
  const pkgMatch = params.text.match(/\bcom\.[a-z0-9_]+(?:\.[a-z0-9_]+){1,4}\b/gi) || [];
  for (const pkg of pkgMatch.slice(0, 3)) {
    pushArtifact('apk_package', pkg.toLowerCase(), 'fake_loan_apk');
  }
  if (
    params.fileSha256 &&
    /^[a-f0-9]{64}$/i.test(params.fileSha256.trim()) &&
    ((params.fileName && params.fileName.toLowerCase().endsWith('.apk')) || cleanTag === 'fake_loan_apk')
  ) {
    pushArtifact('file_sha256', params.fileSha256.trim().toLowerCase(), 'fake_loan_apk');
  }
  if (params.apkCertSha256 && /^[a-f0-9]{64}$/i.test(params.apkCertSha256.trim())) {
    pushArtifact('file_sha256', params.apkCertSha256.trim().toLowerCase(), 'fake_loan_apk');
  }

  return artifacts;
}

export function maskIndicatorForPulse(type: ThreatIndicatorType, raw: string): string {
  if (type === 'file_sha256') {
    return `sha256:${raw.slice(0, 12)}…${raw.slice(-6)}`;
  }
  if (type === 'upi_vpa') {
    const [local = '', domain = ''] = raw.split('@');
    const maskedLocal = local.length > 3 ? `${local.slice(0, 2)}***` : '***';
    return `${maskedLocal}@${domain}`;
  }
  if (type === 'url') {
    try {
      const parsed = new URL(raw);
      const shortPath = parsed.pathname.length > 20 ? `${parsed.pathname.slice(0, 20)}…` : parsed.pathname;
      return `${parsed.hostname}${shortPath}`;
    } catch {
      return raw.slice(0, 48);
    }
  }
  return raw.slice(0, 60);
}

// Fast In-Memory Index of Active Global Threat Feed + Community Indicators
const liveFeedMemoryMap = new Map<string, ThreatIntelMatch>();
const liveFeedCounts: Record<ThreatFeedSource, number> = {
  OpenPhish: 0,
  URLhaus: 0,
  PhishingDatabase: 0,
  VeridexCommunity: 0,
};
let lastFeedSyncIso: string | null = null;
let syncPromise: Promise<void> | null = null;
let syncTimerStarted = false;
let startupSyncTimer: ReturnType<typeof setTimeout> | null = null;
let periodicSyncInterval: ReturnType<typeof setInterval> | null = null;

const LIVE_GLOBAL_FEEDS: ReadonlyArray<{
  sourceFeed: Exclude<ThreatFeedSource, 'VeridexCommunity'>;
  url: string;
  fallbackUrl?: string;
  defaultTag: string;
  maxItems: number;
}> = [
  {
    sourceFeed: 'OpenPhish',
    url: 'https://openphish.com/feed.txt',
    defaultTag: 'phishing',
    maxItems: 1200,
  },
  {
    sourceFeed: 'URLhaus',
    url: 'https://urlhaus.abuse.ch/downloads/text_online/',
    fallbackUrl:
      'https://raw.githubusercontent.com/elliotwutingfeng/GlobalAntiScamOrg-blocklist/main/global-anti-scam-org-scam-urls.txt',
    defaultTag: 'malware_apk',
    maxItems: 1500,
  },
  {
    sourceFeed: 'PhishingDatabase',
    url: 'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt',
    fallbackUrl: 'https://phishstats.info/phish_score.csv',
    defaultTag: 'phishing_domain',
    maxItems: 2500,
  },
];

async function fetchTextWithTimeout(
  url: string,
  timeoutMs = 8500,
  extraHeaders?: Record<string, string>
): Promise<string | null> {
  try {
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'VeridexShield-ThreatSync/0.2',
        Accept: 'text/plain, text/csv, */*',
        ...(extraHeaders || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) return null;
    const text = await resp.text();
    return text && text.length > 10 ? text : null;
  } catch {
    return null;
  }
}

export function upsertIndicatorIntoMemory(entry: ThreatIntelMatch): void {
  const existing = liveFeedMemoryMap.get(entry.indicatorHash);
  if (existing && existing.isLiveGlobalFeed && !entry.isLiveGlobalFeed) {
    existing.hitCount = Math.max(existing.hitCount, entry.hitCount);
    return;
  }
  liveFeedMemoryMap.set(entry.indicatorHash, entry);
  if (liveFeedMemoryMap.size > 30_000) {
    const firstKey = liveFeedMemoryMap.keys().next().value;
    if (firstKey) liveFeedMemoryMap.delete(firstKey);
  }
}

export async function syncGlobalThreatFeeds(getDb: () => Promise<LibsqlClient>): Promise<void> {
  if (syncPromise) return syncPromise;

  syncPromise = (async () => {
    const allParsed: ParsedFeedIndicator[] = [];
    const urlhausAuthKey = process.env.URLHAUS_AUTH_KEY?.trim();

    await Promise.allSettled(
      LIVE_GLOBAL_FEEDS.map(async (feed) => {
        const feedHeaders =
          feed.sourceFeed === 'URLhaus' && urlhausAuthKey ? { 'Auth-Key': urlhausAuthKey } : undefined;
        let raw = await fetchTextWithTimeout(feed.url, 8500, feedHeaders);
        if (!raw && feed.fallbackUrl) {
          raw = await fetchTextWithTimeout(feed.fallbackUrl, 8500);
        }
        if (!raw) return;

        const parsed = parseFeedLines(raw, feed.sourceFeed, feed.defaultTag, feed.maxItems);
        liveFeedCounts[feed.sourceFeed] = parsed.length;
        for (const item of parsed) {
          allParsed.push(item);
          upsertIndicatorIntoMemory({
            indicatorHash: item.indicatorHash,
            indicatorType: item.indicatorType,
            domainOrUrl: item.domainOrUrl,
            sourceFeed: item.sourceFeed,
            threatTag: item.threatTag,
            hitCount: 1,
            isLiveGlobalFeed: true,
          });
        }
      })
    );

    lastFeedSyncIso = new Date().toISOString();

    if (allParsed.length === 0) return;

    try {
      const db = await getDb();
      const nowIso = lastFeedSyncIso;
      const chunkSize = 80;
      for (let i = 0; i < allParsed.length; i += chunkSize) {
        const chunk = allParsed.slice(i, i + chunkSize);
        await db.batch(
          chunk.map((item) => ({
            sql: `INSERT INTO threat_intel_indicators (
                    indicator_hash, indicator_type, domain_or_url, source_feed, threat_tag, first_seen, hit_count, last_seen
                  )
                  VALUES (?, ?, ?, ?, ?, ?, 1, ?)
                  ON CONFLICT(indicator_hash) DO UPDATE SET
                    source_feed = CASE
                      WHEN threat_intel_indicators.source_feed = 'VeridexCommunity' THEN excluded.source_feed
                      ELSE threat_intel_indicators.source_feed
                    END,
                    threat_tag = excluded.threat_tag,
                    last_seen = excluded.last_seen`,
            args: [
              item.indicatorHash,
              item.indicatorType,
              item.domainOrUrl,
              item.sourceFeed,
              item.threatTag,
              nowIso,
              nowIso,
            ],
          })),
          'write'
        );
      }
    } catch {
      // Non-blocking: memory index remains active even if DB persistence is temporarily busy
    }
  })().finally(() => {
    syncPromise = null;
  });

  return syncPromise;
}

export function startThreatFeedScheduler(getDb: () => Promise<LibsqlClient>): void {
  if (syncTimerStarted) return;
  syncTimerStarted = true;

  // Non-blocking startup sync
  startupSyncTimer = setTimeout(() => {
    startupSyncTimer = null;
    void syncGlobalThreatFeeds(getDb);
  }, 500);
  startupSyncTimer.unref();

  // Refresh every 6 hours automatically
  const sixHoursMs = 6 * 60 * 60 * 1000;
  periodicSyncInterval = setInterval(() => {
    void syncGlobalThreatFeeds(getDb);
  }, sixHoursMs);
  periodicSyncInterval.unref();
}

export function stopThreatFeedScheduler(): void {
  if (startupSyncTimer !== null) {
    clearTimeout(startupSyncTimer);
    startupSyncTimer = null;
  }
  if (periodicSyncInterval !== null) {
    clearInterval(periodicSyncInterval);
    periodicSyncInterval = null;
  }
  syncTimerStarted = false;
}

export async function matchThreatFeedIndicators(
  getDb: () => Promise<LibsqlClient>,
  input: {
    urls: string[];
    text: string;
    fileSha256?: string;
    apkPackageName?: string;
  }
): Promise<ThreatIntelMatch[]> {
  const lookupHashes: string[] = [];
  const seenHashes = new Set<string>();

  const addCandidate = (type: ThreatIndicatorType, value: string) => {
    const hash = hashThreatIndicator(type, value);
    if (!seenHashes.has(hash)) {
      seenHashes.add(hash);
      lookupHashes.push(hash);
    }
  };

  const allUrls = Array.from(new Set([...input.urls, ...extractUrlsFromText(input.text)])).slice(0, 12);
  for (const rawUrl of allUrls) {
    const canonical = canonicalizeThreatUrl(rawUrl);
    if (!canonical) continue;
    addCandidate('url', canonical.canonicalUrl);
    if (!isMultiTenantPlatformHost(canonical.host) && !isAllowlistedHost(canonical.host)) {
      addCandidate('domain', canonical.host);
    }
    if (
      !isMultiTenantPlatformHost(canonical.registrableDomain) &&
      !isAllowlistedHost(canonical.registrableDomain)
    ) {
      addCandidate('domain', canonical.registrableDomain);
    }
  }

  if (input.fileSha256 && /^[a-f0-9]{64}$/i.test(input.fileSha256.trim())) {
    addCandidate('file_sha256', input.fileSha256.trim().toLowerCase());
  }
  if (input.apkPackageName) {
    addCandidate('apk_package', input.apkPackageName.trim().toLowerCase());
  }

  const vpaMatches = input.text.match(/\b[a-zA-Z0-9._-]{2,40}@[a-z]{2,20}\b/g) || [];
  for (const vpa of vpaMatches.slice(0, 5)) {
    const lower = vpa.toLowerCase();
    const psp = lower.split('@')[1] || '';
    if (UPI_PSP_SUFFIXES.has(psp)) {
      addCandidate('upi_vpa', lower);
    }
  }

  if (lookupHashes.length === 0) return [];

  const matchedMap = new Map<string, ThreatIntelMatch>();
  const missingHashes: string[] = [];

  for (const h of lookupHashes) {
    const memMatch = liveFeedMemoryMap.get(h);
    if (memMatch) {
      matchedMap.set(h, memMatch);
    } else {
      missingHashes.push(h);
    }
  }

  if (missingHashes.length > 0) {
    try {
      const db = await getDb();
      const placeholders = missingHashes.map(() => '?').join(', ');
      const res = await db.execute({
        sql: `SELECT indicator_hash, indicator_type, domain_or_url, source_feed, threat_tag, hit_count
              FROM threat_intel_indicators
              WHERE indicator_hash IN (${placeholders})`,
        args: missingHashes,
      });
      for (const row of res.rows) {
        const r = row as Record<string, unknown>;
        const feed = String(r.source_feed || 'VeridexCommunity') as ThreatFeedSource;
        const match: ThreatIntelMatch = {
          indicatorHash: String(r.indicator_hash || ''),
          indicatorType: (String(r.indicator_type || 'url') as ThreatIndicatorType),
          domainOrUrl: String(r.domain_or_url || ''),
          sourceFeed: feed,
          threatTag: String(r.threat_tag || 'phishing'),
          hitCount: Number(r.hit_count || 1),
          isLiveGlobalFeed: feed === 'OpenPhish' || feed === 'URLhaus' || feed === 'PhishingDatabase',
        };
        if (match.indicatorHash) {
          upsertIndicatorIntoMemory(match);
          matchedMap.set(match.indicatorHash, match);
        }
      }
    } catch {
      // Non-blocking fallback to memory hits only
    }
  }

  return Array.from(matchedMap.values());
}

export async function recordAnonymizedThreatArtifacts(
  getDb: () => Promise<LibsqlClient>,
  params: {
    riskScore: number;
    scamId: string;
    text: string;
    urls: string[];
    fileName?: string;
    fileSha256?: string;
    apkPackageName?: string;
    apkCertSha256?: string;
  }
): Promise<number> {
  const artifacts = extractAnonymizedThreatArtifacts(params);
  if (artifacts.length === 0) return 0;

  const nowIso = new Date().toISOString();
  for (const art of artifacts) {
    const prev = liveFeedMemoryMap.get(art.indicatorHash);
    upsertIndicatorIntoMemory({
      indicatorHash: art.indicatorHash,
      indicatorType: art.indicatorType,
      domainOrUrl: art.domainOrUrl,
      sourceFeed: prev?.isLiveGlobalFeed ? prev.sourceFeed : 'VeridexCommunity',
      threatTag: art.threatTag,
      hitCount: (prev?.hitCount ?? 0) + 1,
      isLiveGlobalFeed: Boolean(prev?.isLiveGlobalFeed),
    });
  }

  try {
    const db = await getDb();
    await db.batch(
      artifacts.map((art) => ({
        sql: `INSERT INTO threat_intel_indicators (
                indicator_hash, indicator_type, domain_or_url, source_feed, threat_tag, first_seen, hit_count, last_seen
              )
              VALUES (?, ?, ?, 'VeridexCommunity', ?, ?, 1, ?)
              ON CONFLICT(indicator_hash) DO UPDATE SET
                hit_count = threat_intel_indicators.hit_count + 1,
                threat_tag = CASE
                  WHEN threat_intel_indicators.source_feed = 'VeridexCommunity' THEN excluded.threat_tag
                  ELSE threat_intel_indicators.threat_tag
                END,
                last_seen = excluded.last_seen`,
        args: [art.indicatorHash, art.indicatorType, art.domainOrUrl, art.threatTag, nowIso, nowIso],
      })),
      'write'
    );
    liveFeedCounts.VeridexCommunity += artifacts.length;
  } catch {
    // Non-blocking community learning persistence
  }

  return artifacts.length;
}

export async function getThreatPulseSnapshot(
  getDb: () => Promise<LibsqlClient>
): Promise<ThreatPulseSnapshot> {
  const fallbackMemoryTotal = liveFeedMemoryMap.size;
  const fallbackCounts = { ...liveFeedCounts };

  try {
    const db = await getDb();
    const nowIso = new Date().toISOString();
    const [feedAgg, dnaRows, recentRows, cacheAgg] = await Promise.all([
      db.execute(
        `SELECT source_feed, COUNT(*) AS cnt FROM threat_intel_indicators GROUP BY source_feed`
      ),
      db.execute(
        `SELECT scam_id, hit_count FROM scam_dna_stats WHERE scam_id != 'benign_communication' ORDER BY hit_count DESC LIMIT 5`
      ),
      db.execute(
        `SELECT indicator_type, domain_or_url, source_feed, threat_tag, hit_count, COALESCE(NULLIF(last_seen, ''), first_seen) AS seen_at
         FROM threat_intel_indicators
         ORDER BY CASE WHEN source_feed = 'VeridexCommunity' THEN 0 ELSE 1 END ASC, hit_count DESC, seen_at DESC
         LIMIT 8`
      ),
      db.execute({
        sql: `SELECT COALESCE(SUM(CASE WHEN COALESCE(scan_count, 1) > 1 THEN scan_count - 1 ELSE 0 END), 0) AS hits
              FROM verdict_cache WHERE COALESCE(expires_at, '') > ?`,
        args: [nowIso],
      }),
    ]);

    const feedCountMap: Record<string, number> = {};
    let dbTotal = 0;
    for (const row of feedAgg.rows) {
      const r = row as Record<string, unknown>;
      const name = String(r.source_feed || '');
      const cnt = Number(r.cnt || 0);
      feedCountMap[name] = cnt;
      dbTotal += cnt;
    }

    const openPhishCount = Math.max(feedCountMap.OpenPhish ?? 0, fallbackCounts.OpenPhish);
    const urlhausCount = Math.max(feedCountMap.URLhaus ?? 0, fallbackCounts.URLhaus);
    const phishDbCount = Math.max(feedCountMap.PhishingDatabase ?? 0, fallbackCounts.PhishingDatabase);
    const communityCount = feedCountMap.VeridexCommunity ?? 0;

    const totalActiveIndicators = Math.max(dbTotal, fallbackMemoryTotal);
    const liveFeedIndicators = openPhishCount + urlhausCount + phishDbCount;

    const trendingScamCategories = dnaRows.rows.map((row) => {
      const r = row as Record<string, unknown>;
      const scamId = String(r.scam_id || 'upi_phishing_bank_fraud');
      const blueprint =
        scamId in RESOLUTION_BLUEPRINTS
          ? RESOLUTION_BLUEPRINTS[scamId as ScamTaxonomyId]
          : undefined;
      return {
        scamId,
        label: blueprint?.title || scamId.replace(/_/g, ' '),
        hitCount: Number(r.hit_count || 0),
      };
    });

    const recentAnonymizedThreats = recentRows.rows.map((row) => {
      const r = row as Record<string, unknown>;
      const type = (String(r.indicator_type || 'domain') as ThreatIndicatorType);
      const rawArtifact = String(r.domain_or_url || '');
      return {
        indicatorType: type,
        maskedArtifact: maskIndicatorForPulse(type, rawArtifact),
        threatTag: String(r.threat_tag || 'phishing'),
        sourceFeed: (String(r.source_feed || 'VeridexCommunity') as ThreatFeedSource),
        hitCount: Number(r.hit_count || 1),
        lastSeen: String(r.seen_at || nowIso),
      };
    });

    const cacheHitsLast12h = Number((cacheAgg.rows[0] as Record<string, unknown> | undefined)?.hits ?? 0);

    return {
      totalActiveIndicators,
      liveFeedIndicators,
      communityIndicators: communityCount,
      cacheHitsLast12h,
      activeFeedSources: [
        { name: 'OpenPhish', count: openPhishCount, status: openPhishCount > 0 ? 'active' : 'pending' },
        { name: 'URLhaus', count: urlhausCount, status: urlhausCount > 0 ? 'active' : 'pending' },
        { name: 'Phishing.Database', count: phishDbCount, status: phishDbCount > 0 ? 'active' : 'pending' },
        { name: 'Community Patterns', count: communityCount, status: 'active' },
      ],
      trendingScamCategories,
      recentAnonymizedThreats,
      lastFeedSyncAt: lastFeedSyncIso,
    };
  } catch {
    return {
      totalActiveIndicators: fallbackMemoryTotal,
      liveFeedIndicators: fallbackCounts.OpenPhish + fallbackCounts.URLhaus + fallbackCounts.PhishingDatabase,
      communityIndicators: fallbackCounts.VeridexCommunity,
      cacheHitsLast12h: 0,
      activeFeedSources: [
        { name: 'OpenPhish', count: fallbackCounts.OpenPhish, status: fallbackCounts.OpenPhish > 0 ? 'active' : 'pending' },
        { name: 'URLhaus', count: fallbackCounts.URLhaus, status: fallbackCounts.URLhaus > 0 ? 'active' : 'pending' },
        { name: 'Phishing.Database', count: fallbackCounts.PhishingDatabase, status: fallbackCounts.PhishingDatabase > 0 ? 'active' : 'pending' },
        { name: 'Community Patterns', count: fallbackCounts.VeridexCommunity, status: 'active' },
      ],
      trendingScamCategories: [],
      recentAnonymizedThreats: [],
      lastFeedSyncAt: lastFeedSyncIso,
    };
  }
}
