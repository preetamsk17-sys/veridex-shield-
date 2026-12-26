import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import helmet from 'helmet';

export const DEFAULT_JSON_LIMIT = '100kb';
export const UPLOAD_JSON_LIMIT = '16mb';
export const REQUEST_TIMEOUT_MS = 30_000;
export const LARGE_BODY_ROUTES = ['/api/analyze', '/api/scan', '/api/ocr'] as const;

export const PRODUCTION_ALLOWED_ORIGINS = [
  'https://verdixshield.in',
  'https://www.verdixshield.in',
] as const;

export const DEV_LOCAL_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
] as const;

/**
 * Report-Only CSP directive list. Preserves Firebase Auth/Firestore, Google Fonts,
 * GA/GTM, AdSense, Tesseract/jsDelivr workers, and AI Studio preview iframe framing.
 */
export const CSP_REPORT_ONLY_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.googletagmanager.com https://pagead2.googlesyndication.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.googleusercontent.com https://www.gstatic.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://www.google.com",
  "connect-src 'self' blob: https://*.googleapis.com wss://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com wss://*.firebaseio.com https://fonts.googleapis.com https://fonts.gstatic.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://pagead2.googlesyndication.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://googleads.g.doubleclick.net https://cdn.jsdelivr.net https://tessdata.projectnaptha.com",
  "worker-src 'self' blob: https://cdn.jsdelivr.net",
  "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://www.google.com",
  "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
] as const;

export const CSP_REPORT_ONLY_POLICY = CSP_REPORT_ONLY_DIRECTIVES.join('; ');
export const PERMISSIONS_POLICY_VALUE = 'camera=(), microphone=(), geolocation=(), payment=()';

export function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '*') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function parseAllowedOrigins(
  rawEnvOrigins: string | undefined,
  options?: {
    isProduction?: boolean;
    appUrl?: string | null;
    requestHost?: string | null;
    requestProto?: string | null;
  }
): Set<string> {
  const allowed = new Set<string>();
  const isProduction = options?.isProduction ?? process.env.NODE_ENV === 'production';

  for (const baseOrigin of PRODUCTION_ALLOWED_ORIGINS) {
    allowed.add(baseOrigin);
  }
  if (!isProduction) {
    for (const devOrigin of DEV_LOCAL_ALLOWED_ORIGINS) {
      allowed.add(devOrigin);
    }
  }

  if (typeof rawEnvOrigins === 'string' && rawEnvOrigins.trim()) {
    for (const entry of rawEnvOrigins.split(',')) {
      const normalized = normalizeOrigin(entry);
      if (normalized) allowed.add(normalized);
    }
  }

  if (options?.appUrl) {
    const normalizedAppUrl = normalizeOrigin(options.appUrl);
    if (normalizedAppUrl) allowed.add(normalizedAppUrl);
  }

  if (!isProduction && options?.requestHost) {
    const host = options.requestHost.trim();
    if (host && !host.includes('/') && !host.includes(' ')) {
      const proto = options.requestProto === 'http' ? 'http' : 'https';
      const preferred = normalizeOrigin(`${proto}://${host}`);
      if (preferred) allowed.add(preferred);
      const httpsOrigin = normalizeOrigin(`https://${host}`);
      if (httpsOrigin) allowed.add(httpsOrigin);
      const httpOrigin = normalizeOrigin(`http://${host}`);
      if (httpOrigin) allowed.add(httpOrigin);
    }
  }

  return allowed;
}

export function createSecurityHeadersMiddleware(isProduction: boolean): RequestHandler[] {
  const helmetMiddleware = helmet({
    contentSecurityPolicy: false, // Emitted as Report-Only below; do not enforce yet.
    crossOriginEmbedderPolicy: false, // Required for Google Fonts, AdSense, and CDN assets.
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // Required for Firebase Auth popups.
    frameguard: false, // AI Studio preview runs inside an iframe; frame-ancestors governs framing.
    hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    xContentTypeOptions: true,
    xDnsPrefetchControl: { allow: false },
    xPermittedCrossDomainPolicies: { permittedPolicies: 'none' },
  });

  const extraHeaders: RequestHandler = (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY_VALUE);
    res.setHeader('Content-Security-Policy-Report-Only', CSP_REPORT_ONLY_POLICY);
    next();
  };

  return [helmetMiddleware, extraHeaders];
}

export function createCorsMiddleware(getAppUrl: () => string | null): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (!origin) {
      next();
      return;
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const forwardedHost = isProduction
      ? undefined
      : (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
    const requestHost = isProduction ? null : forwardedHost || req.get('host') || null;
    const forwardedProto = isProduction
      ? undefined
      : (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
    const requestProto = isProduction ? null : forwardedProto || req.protocol || 'http';

    const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS, {
      isProduction,
      appUrl: getAppUrl(),
      requestHost,
      requestProto,
    });

    const normalizedOrigin = normalizeOrigin(origin);
    if (normalizedOrigin && allowedOrigins.has(normalizedOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    res.status(403).json({ error: 'Cross-origin request blocked by CORS policy.' });
  };
}

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
}

export function createIpRateLimiter(options: RateLimiterOptions): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  const message = options.message ?? 'Too many requests. Please wait before retrying.';

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (hits.size > 2000) {
      for (const [k, v] of hits.entries()) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;
    const existing = hits.get(key);

    if (!existing || existing.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.max - 1)));
      next();
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.max - existing.count)));
    if (existing.count > options.max) {
      const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({ error: message });
      return;
    }

    next();
  };
}

export function createRequestTimeoutMiddleware(timeoutMs: number = REQUEST_TIMEOUT_MS): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    let finished = false;
    const timer = setTimeout(() => {
      if (finished || res.headersSent || res.writableEnded) return;
      finished = true;
      res.status(408).json({ error: 'Request timed out. Please try again.' });
    }, timeoutMs);
    timer.unref?.();

    const cleanup = () => {
      finished = true;
      clearTimeout(timer);
    };

    res.on('finish', cleanup);
    res.on('close', cleanup);
    req.setTimeout?.(timeoutMs);
    next();
  };
}

export function sanitizeErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'unknown_error';
}

export function createGlobalErrorHandler(isProduction: boolean): ErrorRequestHandler {
  return (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) {
      return;
    }

    const errObj = (err && typeof err === 'object' ? err : {}) as {
      type?: unknown;
      status?: unknown;
      statusCode?: unknown;
      code?: unknown;
    };
    const status = typeof errObj.status === 'number'
      ? errObj.status
      : typeof errObj.statusCode === 'number'
        ? errObj.statusCode
        : undefined;

    if (errObj.type === 'entity.too.large' || status === 413) {
      res.status(413).json({ error: 'Request payload too large.' });
      return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }

    if (status === 408 || errObj.code === 'ETIMEDOUT') {
      res.status(408).json({ error: 'Request timed out. Please try again.' });
      return;
    }

    if (status === 504) {
      res.status(504).json({ error: 'Upstream request timed out.' });
      return;
    }

    // Log only non-PII summary message, never request bodies, headers, or stack traces in prod
    console.error('Unhandled server error:', isProduction ? 'internal_error' : sanitizeErrorMessage(err));
    res.status(500).json({ error: 'Internal server error.' });
  };
}
