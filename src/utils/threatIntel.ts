export type ThreatIntelRegion = 'INDIA' | 'GLOBAL';

export interface ThreatIntelItem {
  id: string;
  title: string;
  region: ThreatIntelRegion;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  samplePrompt?: string;
}

export interface ThreatIntelFeedConfig {
  url: string;
  sourceName: string;
  region: ThreatIntelRegion;
}

export const THREAT_INTEL_FEEDS: ThreatIntelFeedConfig[] = [
  {
    url: 'https://news.google.com/rss/search?q=cyber+scam+OR+UPI+fraud+OR+deepfake+OR+phishing+India&hl=en-IN&gl=IN&ceid=IN:en',
    sourceName: 'Google News India',
    region: 'INDIA',
  },
  {
    url: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3',
    sourceName: 'PIB India (MHA)',
    region: 'INDIA',
  },
  {
    url: 'https://feeds.feedburner.com/TheHackersNews',
    sourceName: 'The Hacker News',
    region: 'GLOBAL',
  },
  {
    url: 'https://www.bleepingcomputer.com/feed/',
    sourceName: 'BleepingComputer',
    region: 'GLOBAL',
  },
  {
    url: 'https://www.cisa.gov/cybersecurity-advisories/all.xml',
    sourceName: 'CISA Advisories',
    region: 'GLOBAL',
  },
];

export const THREAT_INTEL_KEYWORDS = [
  'deepfake',
  'upi',
  'digital arrest',
  'phishing',
  'apk',
  'whatsapp',
  'scam',
  'fraud',
  'bank',
  'breach',
];

const TOPIC_KEYWORD_REGEX = new RegExp(
  `\\b(?:${THREAT_INTEL_KEYWORDS.map((k) => k.replace(/\s+/g, '\\s+')).join('|')})\\b`,
  'i'
);

export const FALLBACK_THREAT_INTEL: ThreatIntelItem[] = [
  {
    id: 'fallback-in-digital-arrest',
    title: 'Digital Arrest Impersonation Calls Claiming Police or CBI Action',
    region: 'INDIA',
    summary:
      'Government agencies never conduct interrogations over video calls or demand money to clear charges. Hang up immediately and report to 1930 or cybercrime.gov.in.',
    sourceName: 'National Cybercrime Portal (I4C)',
    sourceUrl: 'https://cybercrime.gov.in/',
    publishedAt: '2026-01-15T06:00:00.000Z',
  },
  {
    id: 'fallback-in-upi-collect',
    title: 'UPI Collect-Request & Fake KYC SMS Fraud Awareness',
    region: 'INDIA',
    summary:
      'You never need to enter your UPI PIN to receive money or verify KYC. Ignore urgent bank-block SMS links and use your bank’s official app directly.',
    sourceName: 'Reserve Bank of India (RBI)',
    sourceUrl: 'https://www.rbi.org.in/commonman/English/Scripts/Notification.aspx',
    publishedAt: '2026-01-14T06:00:00.000Z',
  },
  {
    id: 'fallback-in-apk-trojan',
    title: 'Malicious APK Files Sent via WhatsApp Under Wedding or Challan Lures',
    region: 'INDIA',
    summary:
      'Never install .APK files forwarded in chat apps, even from known contacts. Keep Google Play Protect enabled and verify traffic challans only on echallan.parivahan.gov.in.',
    sourceName: 'CERT-In Advisories',
    sourceUrl: 'https://www.cert-in.org.in/',
    publishedAt: '2026-01-13T06:00:00.000Z',
  },
  {
    id: 'fallback-global-phishing',
    title: 'Multi-Channel Phishing Campaigns Targeting Banking & Cloud Logins',
    region: 'GLOBAL',
    summary:
      'Check the exact registrable domain before entering credentials, enable passkeys or app-based 2FA, and avoid clicking login links sent through unexpected messages.',
    sourceName: 'CISA Advisories',
    sourceUrl: 'https://www.cisa.gov/secure-our-world/recognize-and-report-phishing',
    publishedAt: '2026-01-12T06:00:00.000Z',
  },
  {
    id: 'fallback-global-deepfake',
    title: 'AI Voice & Video Deepfake Scams Impersonating Family or Executives',
    region: 'GLOBAL',
    summary:
      'Verify urgent money requests by hanging up and calling the person back on a previously saved number or asking a private question only they know.',
    sourceName: 'CISA Advisories',
    sourceUrl: 'https://www.cisa.gov/topics/cybersecurity-best-practices',
    publishedAt: '2026-01-11T06:00:00.000Z',
  },
  {
    id: 'fallback-global-breach',
    title: 'Credential Reuse After Third-Party Data Breaches',
    region: 'GLOBAL',
    summary:
      'Use a unique password for banking, email, and payment apps. If a service announces a breach, rotate that password immediately and review active sessions.',
    sourceName: 'CISA Advisories',
    sourceUrl: 'https://www.cisa.gov/cybersecurity-advisories/all.xml',
    publishedAt: '2026-01-10T06:00:00.000Z',
  },
];

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000
        ? String.fromCodePoint(code)
        : ' ';
    });
}

function stripTagsToPlainText(raw: string, maxLen: number): string {
  const decodedOnce = decodeHtmlEntities(raw);
  const withoutScripts = decodedOnce
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const noTags = withoutScripts.replace(/<[^>]+>/g, ' ');
  const cleaned = decodeHtmlEntities(noTags)
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function extractTagValue(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(re);
  return match ? match[1] : '';
}

function extractLinkValue(block: string): string {
  const textLink = extractTagValue(block, 'link');
  if (textLink.trim()) return decodeHtmlEntities(textLink).trim();
  const atomMatch = block.match(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\/?>/i);
  return atomMatch ? decodeHtmlEntities(atomMatch[1]).trim() : '';
}

export function sanitizeAdvisoryUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.startsWith('127.') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '::' ||
      host.startsWith('::ffff:') ||
      host.startsWith('fe80:') ||
      /^f[cd][0-9a-f]{0,2}:/i.test(host) ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeDateIso(rawDate: string): string {
  const trimmed = stripTagsToPlainText(rawDate, 80);
  if (!trimmed) return new Date().toISOString();
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return new Date().toISOString();
  return new Date(ms).toISOString();
}

const HIGH_SEVERITY_INDIA_REGEX =
  /\b(?:digital\s+arrest|upi|bank|kyc|fraud|apk|deepfake|otp|sextortion|trojan|ransomware)\b/i;

export function matchesThreatIntelTopic(title: string, summary: string): boolean {
  return TOPIC_KEYWORD_REGEX.test(`${title} ${summary}`);
}

export function isHighSeverityIndiaScam(item: Pick<ThreatIntelItem, 'region' | 'title' | 'summary'>): boolean {
  return (
    item.region === 'INDIA' &&
    HIGH_SEVERITY_INDIA_REGEX.test(`${item.title} ${item.summary}`)
  );
}

export function makeThreatIntelId(region: ThreatIntelRegion, url: string, title: string): string {
  const base = `${region}:${url || title}`.toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < base.length; i++) {
    hash ^= base.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${region.toLowerCase()}-${(hash >>> 0).toString(36)}`;
}

export function parseRssFeedXml(
  xml: string,
  feed: ThreatIntelFeedConfig,
  maxItems = 12
): ThreatIntelItem[] {
  if (!xml || typeof xml !== 'string') return [];
  const boundedXml = xml.slice(0, 450_000);
  const itemMatches = boundedXml.match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) || [];
  const results: ThreatIntelItem[] = [];

  for (const block of itemMatches) {
    if (results.length >= maxItems) break;
    const rawTitle = extractTagValue(block, 'title');
    const rawSummary =
      extractTagValue(block, 'description') ||
      extractTagValue(block, 'summary') ||
      extractTagValue(block, 'content:encoded');
    const rawLink = extractLinkValue(block);
    const rawDate =
      extractTagValue(block, 'pubDate') ||
      extractTagValue(block, 'updated') ||
      extractTagValue(block, 'published') ||
      extractTagValue(block, 'dc:date');

    const rawSource = extractTagValue(block, 'source');
    const title = stripTagsToPlainText(rawTitle, 160);
    const summary = stripTagsToPlainText(rawSummary, 240);
    const parsedSource = stripTagsToPlainText(rawSource, 48);
    const sourceUrl = sanitizeAdvisoryUrl(rawLink);

    if (!title || !sourceUrl) continue;
    if (!matchesThreatIntelTopic(title, summary)) continue;

    const effectiveSource =
      parsedSource && feed.sourceName === 'Google News India'
        ? parsedSource
        : feed.sourceName;

    results.push({
      id: makeThreatIntelId(feed.region, sourceUrl, title),
      title,
      region: feed.region,
      summary:
        summary ||
        `Verified ${feed.region === 'INDIA' ? 'India' : 'global'} cyber-defense advisory from ${effectiveSource}. Open the official source for full guidance.`,
      sourceName: effectiveSource,
      sourceUrl,
      publishedAt: normalizeDateIso(rawDate),
    });
  }

  return results;
}

export function deduplicateThreatIntel(items: ThreatIntelItem[]): ThreatIntelItem[] {
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: ThreatIntelItem[] = [];

  const sorted = [...items].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );

  for (const item of sorted) {
    const cleanUrl = sanitizeAdvisoryUrl(item.sourceUrl);
    if (!cleanUrl) continue;
    const urlKey = cleanUrl.toLowerCase().replace(/\/+$/, '');
    const titleKey = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!titleKey || seenUrls.has(urlKey) || seenTitles.has(titleKey)) continue;
    seenUrls.add(urlKey);
    seenTitles.add(titleKey);
    unique.push({ ...item, sourceUrl: cleanUrl });
  }

  return unique;
}
