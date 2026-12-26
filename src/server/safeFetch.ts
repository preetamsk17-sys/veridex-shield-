import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

export const DEFAULT_SAFE_FETCH_TIMEOUT_MS = 8_000;
export const DEFAULT_SAFE_FETCH_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const DEFAULT_SAFE_FETCH_MAX_REDIRECTS = 3;

const ALLOWED_PORTS = new Set([80, 443]);

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

export type SafeFetchErrorCode =
  | 'INVALID_URL'
  | 'SSRF_BLOCKED'
  | 'TOO_MANY_REDIRECTS'
  | 'TIMEOUT'
  | 'SIZE_LIMIT'
  | 'NETWORK_ERROR';

export class SafeFetchError extends Error {
  public readonly code: SafeFetchErrorCode;

  constructor(code: SafeFetchErrorCode, message: string) {
    super(message);
    this.name = 'SafeFetchError';
    this.code = code;
  }
}

export interface DnsRecord {
  address: string;
  family: number;
}

export type DnsResolverFn = (hostname: string) => Promise<DnsRecord[]>;

export interface SafeFetchOptions {
  method?: 'GET' | 'HEAD' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: string | Buffer | Uint8Array;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  /**
   * By default, safeFetch strips Authorization, Cookie, and Proxy-Authorization headers
   * so outbound requests to user-supplied URLs never leak credentials.
   * Only set true for requests to hardcoded trusted vendor APIs.
   */
  allowAuthHeaders?: boolean;
  /** Optional external AbortSignal combined with the 8s deadline. */
  signal?: AbortSignal;
  /** Optional custom DNS resolver (primarily for deterministic unit testing). */
  dnsResolver?: DnsResolverFn;
  /** Optional host allowlist for fixed internal/vendor calls. */
  allowedHosts?: ReadonlySet<string>;
}

export interface SafeFetchResponse {
  ok: boolean;
  status: number;
  statusText: string;
  url: string;
  headers: Headers;
  buffer: () => Promise<Buffer>;
  text: () => Promise<string>;
  json: <T = unknown>() => Promise<T>;
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null; // Reject octal-like forms
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isBlockedIpv4Octets([a, b]: [number, number, number, number]): boolean {
  if (a === 0) return true; // 0.0.0.0/8 (unspecified / this network)
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast
  return false;
}

function expandIpv6ToWords(ip: string): number[] | null {
  let clean = ip.toLowerCase().trim();
  const zoneIdx = clean.indexOf('%');
  if (zoneIdx >= 0) clean = clean.slice(0, zoneIdx);

  // Convert trailing dotted IPv4 (e.g. ::ffff:127.0.0.1) to two 16-bit hex words
  const lastColon = clean.lastIndexOf(':');
  if (lastColon >= 0 && clean.slice(lastColon + 1).includes('.')) {
    const v4 = parseIpv4Octets(clean.slice(lastColon + 1));
    if (!v4) return null;
    const w1 = ((v4[0] << 8) | v4[1]).toString(16);
    const w2 = ((v4[2] << 8) | v4[3]).toString(16);
    clean = `${clean.slice(0, lastColon + 1)}${w1}:${w2}`;
  }

  const halves = clean.split('::');
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];

  const words: number[] = [];
  if (halves.length === 1) {
    if (left.length !== 8) return null;
    for (const part of left) {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      words.push(Number.parseInt(part, 16));
    }
    return words;
  }

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  for (const part of left) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
    words.push(Number.parseInt(part, 16));
  }
  for (let i = 0; i < missing; i++) words.push(0);
  for (const part of right) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
    words.push(Number.parseInt(part, 16));
  }
  return words.length === 8 ? words : null;
}

export function isBlockedIp(rawIp: string): boolean {
  const clean = rawIp.trim().replace(/^\[|\]$/g, '');
  const zoneStripped = clean.includes('%') ? clean.slice(0, clean.indexOf('%')) : clean;
  const family = net.isIP(zoneStripped);
  if (family === 4) {
    const octets = parseIpv4Octets(zoneStripped);
    return !octets || isBlockedIpv4Octets(octets);
  }
  if (family === 6) {
    const words = expandIpv6ToWords(clean);
    if (!words) return true;
    // :: (unspecified) and ::1 (loopback)
    const allZeroFirst7 = words.slice(0, 7).every((w) => w === 0);
    if (allZeroFirst7 && (words[7] === 0 || words[7] === 1)) return true;
    // ::ffff:0:0/96 (IPv4-mapped IPv6)
    const isMapped = words.slice(0, 5).every((w) => w === 0) && words[5] === 0xffff;
    if (isMapped) {
      return isBlockedIpv4Octets([
        (words[6] >> 8) & 0xff,
        words[6] & 0xff,
        (words[7] >> 8) & 0xff,
        words[7] & 0xff,
      ]);
    }
    // ::/96 (deprecated IPv4-compatible IPv6)
    if (words.slice(0, 6).every((w) => w === 0)) {
      return isBlockedIpv4Octets([
        (words[6] >> 8) & 0xff,
        words[6] & 0xff,
        (words[7] >> 8) & 0xff,
        words[7] & 0xff,
      ]);
    }
    // 64:ff9b::/96 (NAT64)
    if (
      words[0] === 0x0064 &&
      words[1] === 0xff9b &&
      words.slice(2, 6).every((w) => w === 0)
    ) {
      return isBlockedIpv4Octets([
        (words[6] >> 8) & 0xff,
        words[6] & 0xff,
        (words[7] >> 8) & 0xff,
        words[7] & 0xff,
      ]);
    }
    // fc00::/7 (Unique Local Addresses)
    if ((words[0] & 0xfe00) === 0xfc00) return true;
    // fe80::/10 (Link-Local)
    if ((words[0] & 0xffc0) === 0xfe80) return true;
    // ff00::/8 (Multicast)
    if ((words[0] & 0xff00) === 0xff00) return true;
    return false;
  }
  return true;
}

export function isBlockedHostname(rawHost: string): boolean {
  const host = rawHost.toLowerCase().trim().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.localhost') || host.endsWith('.local')) {
    return true;
  }
  if (net.isIP(host)) {
    return isBlockedIp(host);
  }
  // Reject non-dotted integer / hex IPv4 encodings (e.g., 2130706433, 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  return false;
}

export function parseAndValidatePublicUrl(
  rawUrl: string,
  allowedHosts?: ReadonlySet<string>
): { parsed: URL; port: number; cleanHost: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SafeFetchError('INVALID_URL', 'Malformed target URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SafeFetchError('SSRF_BLOCKED', 'Only http and https URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new SafeFetchError('SSRF_BLOCKED', 'Embedded URL credentials are not permitted.');
  }

  const defaultPort = parsed.protocol === 'https:' ? 443 : 80;
  const port = parsed.port ? Number.parseInt(parsed.port, 10) : defaultPort;
  if (!Number.isInteger(port) || !ALLOWED_PORTS.has(port)) {
    throw new SafeFetchError('SSRF_BLOCKED', 'Only ports 80 and 443 are permitted.');
  }

  const cleanHost = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (allowedHosts && !allowedHosts.has(cleanHost)) {
    throw new SafeFetchError('SSRF_BLOCKED', 'Destination host is not in the allowlist.');
  }
  if (isBlockedHostname(cleanHost)) {
    throw new SafeFetchError('SSRF_BLOCKED', 'Requests to private, loopback, or metadata hosts are blocked.');
  }

  return { parsed, port, cleanHost };
}

async function defaultDnsResolver(hostname: string): Promise<DnsRecord[]> {
  return await dns.lookup(hostname, { all: true, verbatim: true });
}

export async function assertSafePublicUrl(
  rawUrl: string,
  options?: { dnsResolver?: DnsResolverFn; allowedHosts?: ReadonlySet<string> }
): Promise<{ parsed: URL; port: number; cleanHost: string; pinnedRecord: DnsRecord }> {
  const { parsed, port, cleanHost } = parseAndValidatePublicUrl(rawUrl, options?.allowedHosts);

  const ipFamily = net.isIP(cleanHost);
  if (ipFamily) {
    if (isBlockedIp(cleanHost)) {
      throw new SafeFetchError('SSRF_BLOCKED', 'Requests to private, loopback, or metadata IP ranges are blocked.');
    }
    return {
      parsed,
      port,
      cleanHost,
      pinnedRecord: { address: cleanHost, family: ipFamily },
    };
  }

  const resolver = options?.dnsResolver ?? defaultDnsResolver;
  let records: DnsRecord[];
  try {
    records = await resolver(cleanHost);
  } catch {
    throw new SafeFetchError('NETWORK_ERROR', 'Unable to resolve destination host.');
  }

  if (!Array.isArray(records) || records.length === 0) {
    throw new SafeFetchError('NETWORK_ERROR', 'Destination host resolved to no addresses.');
  }

  for (const rec of records) {
    if (!rec || typeof rec.address !== 'string' || isBlockedIp(rec.address)) {
      throw new SafeFetchError(
        'SSRF_BLOCKED',
        'Destination host resolved to a private, loopback, link-local, or metadata address.'
      );
    }
  }

  return { parsed, port, cleanHost, pinnedRecord: records[0] };
}

function sanitizeOutboundHeaders(
  inputHeaders: Record<string, string> | undefined,
  allowAuthHeaders: boolean
): Record<string, string> {
  const out: Record<string, string> = {};
  if (inputHeaders) {
    for (const [k, v] of Object.entries(inputHeaders)) {
      const lower = k.toLowerCase();
      if (lower === 'host' || lower === 'connection' || lower === 'content-length') continue;
      if (!allowAuthHeaders && (lower === 'authorization' || lower === 'cookie' || lower === 'proxy-authorization')) {
        continue;
      }
      if (typeof v === 'string') {
        out[k] = v;
      }
    }
  }
  // Avoid compressed response bomb mismatches against maxBytes
  if (!Object.keys(out).some((k) => k.toLowerCase() === 'accept-encoding')) {
    out['Accept-Encoding'] = 'identity';
  }
  return out;
}

function nodeHeadersToFetchHeaders(nodeHeaders: http.IncomingHttpHeaders): Headers {
  const headers = new Headers();
  for (const [k, v] of Object.entries(nodeHeaders)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else {
      headers.set(k, v);
    }
  }
  return headers;
}

async function performPinnedHop(params: {
  parsed: URL;
  port: number;
  cleanHost: string;
  pinnedRecord: DnsRecord;
  method: string;
  headers: Record<string, string>;
  body: Buffer | undefined;
  maxBytes: number;
  remainingMs: number;
  externalSignal?: AbortSignal;
}): Promise<{ status: number; statusText: string; headers: Headers; body: Buffer }> {
  const {
    parsed,
    port,
    cleanHost,
    pinnedRecord,
    method,
    headers,
    body,
    maxBytes,
    remainingMs,
    externalSignal,
  } = params;

  if (remainingMs <= 0) {
    throw new SafeFetchError('TIMEOUT', 'Outbound request timed out.');
  }
  if (externalSignal?.aborted) {
    throw new SafeFetchError('TIMEOUT', 'Outbound request aborted.');
  }

  const isHttps = parsed.protocol === 'https:';
  const transport = isHttps ? https : http;

  return await new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err?: Error, value?: { status: number; statusText: string; headers: Headers; body: Buffer }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
      if (err) reject(err);
      else if (value) resolve(value);
    };

    const pinnedLookup = (
      _hostname: string,
      opts: unknown,
      cb: (err: NodeJS.ErrnoException | null, address: string | DnsRecord[], family?: number) => void
    ) => {
      const wantAll = Boolean(opts && typeof opts === 'object' && (opts as { all?: boolean }).all);
      if (wantAll) {
        cb(null, [{ address: pinnedRecord.address, family: pinnedRecord.family }]);
      } else {
        cb(null, pinnedRecord.address, pinnedRecord.family);
      }
    };

    const reqHeaders: Record<string, string | number> = {
      ...headers,
      Host: parsed.host,
    };
    if (body && body.byteLength > 0) {
      reqHeaders['Content-Length'] = body.byteLength;
    }

    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: cleanHost,
        port,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: reqHeaders,
        lookup: pinnedLookup as never,
        servername: isHttps ? cleanHost : undefined,
        agent: false,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const statusText = res.statusMessage ?? '';
        const fetchHeaders = nodeHeadersToFetchHeaders(res.headers);

        // For redirects, drain nothing & return headers immediately so caller re-validates hop
        if (status >= 300 && status < 400) {
          res.resume();
          finish(undefined, { status, statusText, headers: fetchHeaders, body: Buffer.alloc(0) });
          return;
        }

        const clHeader = fetchHeaders.get('content-length');
        if (clHeader) {
          const declared = Number.parseInt(clHeader, 10);
          if (Number.isFinite(declared) && declared > maxBytes) {
            res.destroy();
            req.destroy();
            finish(new SafeFetchError('SIZE_LIMIT', 'Remote response exceeds maximum allowed size.'));
            return;
          }
        }

        const chunks: Buffer[] = [];
        let total = 0;

        res.on('data', (chunk: Buffer) => {
          total += chunk.byteLength;
          if (total > maxBytes) {
            res.destroy();
            req.destroy();
            finish(new SafeFetchError('SIZE_LIMIT', 'Remote response exceeds maximum allowed size.'));
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          finish(undefined, {
            status,
            statusText,
            headers: fetchHeaders,
            body: Buffer.concat(chunks),
          });
        });

        res.on('error', () => {
          finish(new SafeFetchError('NETWORK_ERROR', 'Remote response stream failed.'));
        });
      }
    );

    const timer = setTimeout(() => {
      req.destroy();
      finish(new SafeFetchError('TIMEOUT', 'Outbound request timed out.'));
    }, remainingMs);
    timer.unref?.();

    const onExternalAbort = () => {
      req.destroy();
      finish(new SafeFetchError('TIMEOUT', 'Outbound request aborted.'));
    };
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    req.on('error', (err) => {
      if (err.name === 'AbortError') {
        finish(new SafeFetchError('TIMEOUT', 'Outbound request aborted.'));
      } else {
        finish(new SafeFetchError('NETWORK_ERROR', 'Unable to connect to remote host.'));
      }
    });

    if (body && body.byteLength > 0) {
      req.write(body);
    }
    req.end();
  });
}

export async function safeFetch(rawUrl: string, options: SafeFetchOptions = {}): Promise<SafeFetchResponse> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_SAFE_FETCH_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_SAFE_FETCH_MAX_BYTES;
  const maxRedirects = options.maxRedirects ?? DEFAULT_SAFE_FETCH_MAX_REDIRECTS;
  const allowAuthHeaders = options.allowAuthHeaders ?? false;
  const deadline = Date.now() + timeoutMs;

  let currentUrl = rawUrl;
  let method = options.method ?? 'GET';
  let bodyBuf: Buffer | undefined =
    options.body === undefined
      ? undefined
      : typeof options.body === 'string'
        ? Buffer.from(options.body, 'utf8')
        : Buffer.from(options.body);
  let headers = sanitizeOutboundHeaders(options.headers, allowAuthHeaders);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const validated = await assertSafePublicUrl(currentUrl, {
      dnsResolver: options.dnsResolver,
      allowedHosts: options.allowedHosts,
    });

    const hopResult = await performPinnedHop({
      parsed: validated.parsed,
      port: validated.port,
      cleanHost: validated.cleanHost,
      pinnedRecord: validated.pinnedRecord,
      method,
      headers,
      body: bodyBuf,
      maxBytes,
      remainingMs: deadline - Date.now(),
      externalSignal: options.signal,
    });

    if (hopResult.status >= 300 && hopResult.status < 400) {
      const location = hopResult.headers.get('location');
      if (!location) {
        return wrapSafeResponse(validated.parsed.toString(), hopResult);
      }
      if (hop >= maxRedirects) {
        throw new SafeFetchError('TOO_MANY_REDIRECTS', `Exceeded maximum redirect limit (${maxRedirects}).`);
      }
      let nextUrl: string;
      try {
        nextUrl = new URL(location, validated.parsed).toString();
      } catch {
        throw new SafeFetchError('INVALID_URL', 'Invalid redirect location.');
      }
      // Standard HTTP redirect downgrade semantics: strip body/auth headers across redirects
      if (hopResult.status === 303 || ((hopResult.status === 301 || hopResult.status === 302) && method === 'POST')) {
        method = 'GET';
        bodyBuf = undefined;
      }
      const nextOrigin = (() => {
        try {
          return new URL(nextUrl).origin;
        } catch {
          return '';
        }
      })();
      if (nextOrigin !== validated.parsed.origin) {
        headers = sanitizeOutboundHeaders(headers, false);
      }
      currentUrl = nextUrl;
      continue;
    }

    return wrapSafeResponse(validated.parsed.toString(), hopResult);
  }

  throw new SafeFetchError('TOO_MANY_REDIRECTS', `Exceeded maximum redirect limit (${maxRedirects}).`);
}

function wrapSafeResponse(
  finalUrl: string,
  result: { status: number; statusText: string; headers: Headers; body: Buffer }
): SafeFetchResponse {
  return {
    ok: result.status >= 200 && result.status < 300,
    status: result.status,
    statusText: result.statusText,
    url: finalUrl,
    headers: result.headers,
    buffer: async () => result.body,
    text: async () => result.body.toString('utf8'),
    json: async <T = unknown>() => JSON.parse(result.body.toString('utf8')) as T,
  };
}
