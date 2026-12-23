import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLBACK_THREAT_INTEL,
  THREAT_INTEL_FEEDS,
  deduplicateThreatIntel,
  isHighSeverityIndiaScam,
  parseRssFeedXml,
  sanitizeAdvisoryUrl,
} from './threatIntel.ts';

describe('threatIntel RSS parser & sanitizer', () => {
  it('filters strictly for consumer fraud/cyber-defense topics and strips HTML safely', () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title><![CDATA[New UPI &amp; WhatsApp Phishing Scam Targets Bank Users]]></title>
          <link>https://www.cisa.gov/news-events/alerts/upi-phishing</link>
          <description><![CDATA[<script>alert(1)</script><p>Never share your <b>OTP</b> or UPI PIN.</p>]]></description>
          <pubDate>Wed, 20 Jan 2026 09:00:00 GMT</pubDate>
        </item>
        <item>
          <title>Quarterly Enterprise Router Firmware Release Notes</title>
          <link>https://www.cisa.gov/news-events/alerts/router-release</link>
          <description>Minor CLI logging updates for campus hardware.</description>
          <pubDate>Wed, 20 Jan 2026 08:00:00 GMT</pubDate>
        </item>
        <item>
          <title>Malicious Deepfake Scam With Bad Scheme</title>
          <link>javascript:alert(1)</link>
          <description>Unsafe link must be rejected.</description>
          <pubDate>Wed, 20 Jan 2026 07:00:00 GMT</pubDate>
        </item>
      </channel></rss>`;

    const items = parseRssFeedXml(sampleXml, {
      url: 'https://www.cisa.gov/cybersecurity-advisories/all.xml',
      sourceName: 'CISA Advisories',
      region: 'GLOBAL',
    });

    assert.equal(items.length, 1);
    assert.equal(items[0].region, 'GLOBAL');
    assert.equal(items[0].title, 'New UPI & WhatsApp Phishing Scam Targets Bank Users');
    assert.ok(!items[0].summary.includes('<script>'));
    assert.ok(!items[0].summary.includes('<p>'));
    assert.ok(items[0].summary.includes('Never share your OTP or UPI PIN.'));
  });

  it('extracts Google News publisher <source> cleanly and classifies high-severity India scams', () => {
    const gnewsXml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title>Digital Arrest Fraud Warning Issued Across India - The Hindu</title>
          <link>https://news.google.com/rss/articles/abc123</link>
          <description>&lt;a href="https://example.com"&gt;Digital Arrest Fraud Warning&lt;/a&gt; police advisory</description>
          <source url="https://www.thehindu.com">The Hindu</source>
          <pubDate>Wed, 20 Jan 2026 10:00:00 GMT</pubDate>
        </item>
      </channel></rss>`;

    const items = parseRssFeedXml(gnewsXml, THREAT_INTEL_FEEDS[0]);
    assert.equal(THREAT_INTEL_FEEDS.length, 5);
    assert.equal(items.length, 1);
    assert.equal(items[0].region, 'INDIA');
    assert.equal(items[0].sourceName, 'The Hindu');
    assert.equal(isHighSeverityIndiaScam(items[0]), true);
    assert.equal(
      isHighSeverityIndiaScam({ region: 'GLOBAL', title: 'UPI Phishing Alert', summary: 'Stay safe' }),
      false
    );
  });

  it('rejects javascript:, data:, and loopback/private advisory URLs', () => {
    assert.equal(sanitizeAdvisoryUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeAdvisoryUrl('data:text/html,<h1>hi</h1>'), null);
    assert.equal(sanitizeAdvisoryUrl('http://127.0.0.1/feed'), null);
    assert.equal(sanitizeAdvisoryUrl('http://169.254.169.254/latest/meta-data'), null);
    assert.equal(sanitizeAdvisoryUrl('https://pib.gov.in/PressReleasePage.aspx?PRID=1'), 'https://pib.gov.in/PressReleasePage.aspx?PRID=1');
  });

  it('deduplicates items by normalized link or title and provides both regions in fallback', () => {
    const dupes = deduplicateThreatIntel([
      {
        id: '1',
        title: 'Digital Arrest Fraud Alert',
        region: 'INDIA',
        summary: 'Stay safe.',
        sourceName: 'PIB India (MHA)',
        sourceUrl: 'https://pib.gov.in/a/',
        publishedAt: '2026-01-20T09:00:00.000Z',
      },
      {
        id: '2',
        title: 'Digital Arrest Fraud Alert',
        region: 'INDIA',
        summary: 'Duplicate title.',
        sourceName: 'PIB India (MHA)',
        sourceUrl: 'https://pib.gov.in/b',
        publishedAt: '2026-01-19T09:00:00.000Z',
      },
      {
        id: '3',
        title: 'Another Heading Same Link',
        region: 'INDIA',
        summary: 'Duplicate link.',
        sourceName: 'PIB India (MHA)',
        sourceUrl: 'https://pib.gov.in/a',
        publishedAt: '2026-01-18T09:00:00.000Z',
      },
    ]);
    assert.equal(dupes.length, 1);
    assert.ok(FALLBACK_THREAT_INTEL.some((i) => i.region === 'INDIA'));
    assert.ok(FALLBACK_THREAT_INTEL.some((i) => i.region === 'GLOBAL'));
  });
});
