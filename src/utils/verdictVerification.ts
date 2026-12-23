import QRCode from 'qrcode';
import type { ThreatVerdict } from './scamEngine.ts';

export interface SignedVerdictPayload {
  ledgerId: string;
  sha256: string;
  verdict: ThreatVerdict;
  riskScore: number;
  scamCategory: string;
  scamLabel: string;
  channel: string;
  issuedAtIso: string;
}

export interface SignedVerdictResponse {
  ok: boolean;
  ledgerId: string;
  sha256: string;
  verdict: ThreatVerdict;
  riskScore: number;
  scamCategory: string;
  scamLabel: string;
  channel: string;
  issuedAtIso: string;
  canonicalPayload: string;
  signatureB64u: string;
  keyFingerprint: string;
  publicKeyPem: string;
  verifyPath: string;
}

export interface VerifiedLedgerResponse {
  found: boolean;
  cryptographicallyValid: boolean;
  error?: string;
  record?: {
    ledgerId: string;
    sha256: string;
    verdict: ThreatVerdict;
    riskScore: number;
    scamCategory: string;
    scamLabel: string;
    channel: string;
    issuedAtIso: string;
    canonicalPayload: string;
    signatureB64u: string;
    keyFingerprint: string;
    publicKeyPem: string;
    scamDnaCount?: number;
  };
}

export const LEDGER_ID_PATTERN = /^VRX-\d{4}-[A-Z0-9]{6}$/i;

export function isValidLedgerId(ledgerId: string): boolean {
  return LEDGER_ID_PATTERN.test(ledgerId.trim());
}

export function normalizeLedgerId(ledgerId: string): string {
  return ledgerId.trim().toUpperCase();
}

export function extractVerifyLedgerFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/verify\/([^/?#]+)\/?$/i);
  if (!match) return null;
  const candidate = decodeURIComponent(match[1] || '').trim().toUpperCase();
  return isValidLedgerId(candidate) ? candidate : null;
}

export function isVerifyRoutePath(pathname: string): boolean {
  return /^\/verify(?:\/[^/?#]*)?\/?$/i.test(pathname);
}

/**
 * Deterministic, sorted canonical string signed with Ed25519.
 * Zero PII — contains only forensic verdict attestation metadata and SHA-256 hash.
 */
export function buildCanonicalAttestationPayload(record: SignedVerdictPayload): string {
  return JSON.stringify({
    v: 1,
    ledgerId: normalizeLedgerId(record.ledgerId),
    sha256: record.sha256.trim().toLowerCase(),
    verdict: record.verdict,
    riskScore: Math.max(0, Math.min(100, Math.round(record.riskScore))),
    scamCategory: record.scamCategory.trim(),
    scamLabel: record.scamLabel.trim(),
    channel: record.channel.trim(),
    issuedAtIso: record.issuedAtIso.trim(),
  });
}

export function getVerifyUrl(ledgerId: string): string {
  const cleanId = normalizeLedgerId(ledgerId);
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/verify/${cleanId}`;
  }
  return `https://verdixshield.in/verify/${cleanId}`;
}

export async function generateQrDataUrl(targetUrl: string): Promise<string> {
  try {
    return await QRCode.toDataURL(targetUrl, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  } catch {
    return '';
  }
}

export async function signVerdictOnServer(
  payload: SignedVerdictPayload
): Promise<SignedVerdictResponse | null> {
  try {
    const resp = await fetch('/api/verdicts/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify(payload),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as SignedVerdictResponse;
    return data && data.ok && data.signatureB64u ? data : null;
  } catch {
    return null;
  }
}

export async function fetchVerifiedLedger(ledgerId: string): Promise<VerifiedLedgerResponse> {
  const cleanId = normalizeLedgerId(ledgerId);
  if (!isValidLedgerId(cleanId)) {
    return {
      found: false,
      cryptographicallyValid: false,
      error: 'Invalid Case Ledger ID format (expected VRX-YYYY-XXXXXX).',
    };
  }
  try {
    const resp = await fetch(`/api/verify/${encodeURIComponent(cleanId)}`, {
      signal: AbortSignal.timeout(6000),
    });
    const data = (await resp.json()) as VerifiedLedgerResponse & { error?: string };
    if (!resp.ok) {
      return {
        found: false,
        cryptographicallyValid: false,
        error: data.error || `Verification lookup returned HTTP ${resp.status}.`,
      };
    }
    return data;
  } catch {
    return {
      found: false,
      cryptographicallyValid: false,
      error: 'Unable to reach verification server right now.',
    };
  }
}

/**
 * Generates a crisp 1080x1080 WhatsApp warning share image summarizing a detected scam
 * without exposing private message text.
 */
export function drawWhatsAppWarningCardPng(params: {
  ledgerId: string;
  verdictLabel: string;
  scamLabel: string;
  riskScore: number;
  summary: string;
  verifyUrl: string;
  qrDataUrl?: string;
}): Promise<string> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve('');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve('');
      return;
    }

    // Background
    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle top accent bar
    const isDanger = params.riskScore >= 75;
    ctx.fillStyle = isDanger ? '#B3122F' : '#8A5A00';
    ctx.fillRect(0, 0, 1080, 22);

    // Header badge
    ctx.fillStyle = isDanger ? '#FDF2F4' : '#FEF9EC';
    ctx.fillRect(72, 74, 936, 118);
    ctx.strokeStyle = isDanger ? '#B3122F' : '#8A5A00';
    ctx.lineWidth = 3;
    ctx.strokeRect(72, 74, 936, 118);

    ctx.fillStyle = isDanger ? '#B3122F' : '#8A5A00';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`FAMILY CYBER ALERT · ${params.verdictLabel.toUpperCase()}`, 104, 146);

    // Scam Category + Risk Score
    ctx.fillStyle = '#1D5FBF';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(`${params.ledgerId}   ·   RISK SCORE ${params.riskScore}/100`, 72, 270);

    ctx.fillStyle = '#141413';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(params.scamLabel.slice(0, 42), 72, 344);

    // Wrapped summary text
    ctx.fillStyle = '#3A3A37';
    ctx.font = '34px sans-serif';
    const words = params.summary.split(/\s+/);
    let line = '';
    let y = 435;
    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > 930) {
        ctx.fillText(line, 72, y);
        line = word;
        y += 48;
        if (y > 670) break;
      } else {
        line = testLine;
      }
    }
    if (line && y <= 670) {
      ctx.fillText(line, 72, y);
    }

    // Bottom safety box
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(72, 730, 936, 275);
    ctx.strokeStyle = 'rgba(20, 20, 19, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 730, 936, 275);

    ctx.fillStyle = '#141413';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText('1. Do NOT click the link or reply under urgency.', 104, 795);
    ctx.fillText('2. NEVER share OTP, UPI PIN, or install .APK files.', 104, 848);
    ctx.fillText('3. Dial 1930 or check Cybercrime.gov.in if paid.', 104, 901);

    ctx.fillStyle = '#1D5FBF';
    ctx.font = '24px monospace';
    ctx.fillText(`Verify: ${params.verifyUrl.slice(0, 56)}`, 104, 966);

    if (params.qrDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(808, 766, 172, 172);
        ctx.drawImage(img, 816, 774, 156, 156);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(canvas.toDataURL('image/png'));
      img.src = params.qrDataUrl;
    } else {
      resolve(canvas.toDataURL('image/png'));
    }
  });
}
