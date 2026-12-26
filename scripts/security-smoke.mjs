#!/usr/bin/env node
/**
 * Non-destructive security smoke tests for Veridex Shield.
 * Usage:
 *   node scripts/security-smoke.mjs [baseUrl]
 *   SMOKE_BASE_URL=https://verdixshield.in node scripts/security-smoke.mjs
 */

const rawBaseUrl = process.argv[2] || process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3000';
const BASE_URL = rawBaseUrl.replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 10_000;

let passed = 0;
let failed = 0;

function report(ok, name, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function req(pathname, init = {}) {
  const url = `${BASE_URL}${pathname}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function run() {
  console.log(`Running Veridex Shield security smoke tests against ${BASE_URL}\n`);

  // 1. Security headers + X-Powered-By removal on /api/health
  try {
    const res = await req('/api/health');
    report(res.status === 200, 'Health endpoint responds 200', `HTTP ${res.status}`);

    const xcto = res.headers.get('x-content-type-options');
    report(xcto?.toLowerCase() === 'nosniff', 'Header X-Content-Type-Options: nosniff', `got ${xcto ?? '(missing)'}`);

    const rp = res.headers.get('referrer-policy');
    report(Boolean(rp && rp.trim()), 'Header Referrer-Policy present', `got ${rp ?? '(missing)'}`);

    const pp = res.headers.get('permissions-policy');
    report(Boolean(pp && pp.trim()), 'Header Permissions-Policy present', `got ${pp ?? '(missing)'}`);

    const cspRo = res.headers.get('content-security-policy-report-only');
    report(
      Boolean(cspRo && cspRo.includes("default-src 'self'")),
      'Header Content-Security-Policy-Report-Only present',
      cspRo ? 'present' : '(missing)'
    );

    const xpb = res.headers.get('x-powered-by');
    report(!xpb, 'Header X-Powered-By absent', xpb ? `leaked "${xpb}"` : 'removed');
  } catch (err) {
    report(false, 'Security headers check', err instanceof Error ? err.message : String(err));
  }

  // 2. /.well-known/security.txt availability
  try {
    const res = await req('/.well-known/security.txt');
    const text = await res.text();
    report(
      res.status === 200 && text.includes('Contact: mailto:preetamsk17@gmail.com'),
      'security.txt served at /.well-known/security.txt',
      `HTTP ${res.status}`
    );
  } catch (err) {
    report(false, 'security.txt check', err instanceof Error ? err.message : String(err));
  }

  // 3. 413 on oversize JSON body (>100kb default limit)
  try {
    const oversizePayload = JSON.stringify({
      authorName: 'Smoke',
      rating: 5,
      comment: 'x'.repeat(1_048_576),
    });
    const res = await req('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversizePayload,
    });
    report(res.status === 413, 'Oversize 1 MB JSON body rejected with 413', `HTTP ${res.status}`);
  } catch (err) {
    report(false, 'Oversize JSON body check', err instanceof Error ? err.message : String(err));
  }

  // 4. SSRF blocking on /api/whois-lookup for private/loopback/metadata targets
  const ssrfTargets = ['http://127.0.0.1/', 'http://169.254.169.254/latest/meta-data/', 'http://[::1]/'];
  for (const target of ssrfTargets) {
    try {
      const res = await req('/api/whois-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urlOrDomain: target }),
      });
      const body = await res.json().catch(() => ({}));
      const blocked =
        res.status === 400 ||
        res.status === 403 ||
        (res.status === 200 && body.checked === false && body.domain === null);
      report(
        blocked,
        `SSRF target blocked (${target})`,
        `HTTP ${res.status}, checked=${String(body.checked)}, domain=${String(body.domain)}`
      );
    } catch (err) {
      report(false, `SSRF target check (${target})`, err instanceof Error ? err.message : String(err));
    }
  }

  // 5. 400 on bad push subscription
  try {
    const res = await req('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: {
          endpoint: 'http://127.0.0.1/not-allowed',
          keys: { p256dh: 'invalid', auth: 'invalid' },
        },
      }),
    });
    report(res.status === 400, 'Bad push subscription rejected with 400', `HTTP ${res.status}`);
  } catch (err) {
    report(false, 'Bad push subscription check', err instanceof Error ? err.message : String(err));
  }

  // 6. 403 on unverified verdict signing
  try {
    const res = await req('/api/verdicts/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ledgerId: 'VRX-2026-SMK001',
        sha256: 'f'.repeat(64),
        verdict: 'Safe',
        riskScore: 0,
        scamCategory: 'benign_communication',
        scamLabel: 'Smoke Test',
        channel: 'SMS',
        issuedAtIso: new Date().toISOString(),
      }),
    });
    report(res.status === 403, 'Unverified verdict signing rejected with 403', `HTTP ${res.status}`);
  } catch (err) {
    report(false, 'Unverified verdict signing check', err instanceof Error ? err.message : String(err));
  }

  // 7. 401 or 404 on /api/android-source (unauthenticated)
  try {
    const res = await req('/api/android-source');
    report(
      res.status === 401 || res.status === 404,
      '/api/android-source locked down (401/404)',
      `HTTP ${res.status}`
    );
  } catch (err) {
    report(false, '/api/android-source check', err instanceof Error ? err.message : String(err));
  }

  // 8. JSON 404 on unknown API path
  try {
    const res = await req('/api/nonexistent-security-smoke-route');
    const ct = res.headers.get('content-type') || '';
    report(
      res.status === 404 && ct.toLowerCase().includes('application/json'),
      'Unknown /api/* path returns JSON 404',
      `HTTP ${res.status}, content-type=${ct || '(none)'}`
    );
  } catch (err) {
    report(false, 'Unknown API path check', err instanceof Error ? err.message : String(err));
  }

  // 9. Rate limiting (429) on /api/push/subscribe (10/min/IP limit)
  try {
    let hit429 = false;
    let attempts = 0;
    for (let i = 0; i < 12; i++) {
      attempts = i + 1;
      const res = await req('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    report(hit429, 'Rate limit triggers HTTP 429 on /api/push/subscribe', `hit 429 on request #${attempts}`);
  } catch (err) {
    report(false, 'Rate limit check', err instanceof Error ? err.message : String(err));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('Smoke test runner error:', err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
