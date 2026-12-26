import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export type UploadCategory = 'image' | 'audio' | 'video' | 'apk';

export const MAX_UPLOAD_BYTES_BY_TYPE: Record<UploadCategory, number> = {
  image: 5 * 1024 * 1024, // 5 MB
  audio: 10 * 1024 * 1024, // 10 MB
  video: 10 * 1024 * 1024, // 10 MB
  apk: 10 * 1024 * 1024, // 10 MB
};

export const DEFAULT_MAX_APK_ENTRIES = 5_000;
export const DEFAULT_MAX_APK_UNCOMPRESSED_BYTES = 50 * 1024 * 1024; // 50 MB
export const DEFAULT_MAX_APK_SINGLE_ENTRY_BYTES = 25 * 1024 * 1024; // 25 MB
export const DEFAULT_MAX_APK_COMPRESSION_RATIO = 100;
export const DEFAULT_APK_ANALYSIS_TIMEOUT_MS = 2_000;
export const MAX_CONCURRENT_HEAVY_SCANS = 4;

export interface SafeApkOptions {
  maxEntries?: number;
  maxTotalUncompressedBytes?: number;
  maxSingleEntryBytes?: number;
  maxCompressionRatio?: number;
  timeoutMs?: number;
}

export interface SafeApkInspectionResult {
  ok: true;
  entryCount: number;
  totalCompressedBytes: number;
  totalUncompressedBytes: number;
  hasAndroidManifest: boolean;
  sampleEntries: string[];
}

export interface SafeApkRejection {
  ok: false;
  code: 'NOT_ZIP' | 'CORRUPT_ZIP' | 'TOO_MANY_ENTRIES' | 'ZIP_BOMB' | 'PATH_TRAVERSAL' | 'TIMEOUT';
  error: string;
}

export type SafeApkOutcome = SafeApkInspectionResult | SafeApkRejection;

export type DetectedFileSignature =
  | { category: 'image'; format: 'jpeg' | 'png' | 'webp' | 'gif' }
  | { category: 'audio'; format: 'mp3' | 'wav' | 'ogg' | 'flac' | 'aac' | 'm4a' }
  | { category: 'video'; format: 'mp4' | 'webm' }
  | { category: 'apk'; format: 'zip' }
  | { category: 'executable'; format: 'pe' | 'elf' | 'macho' | 'script' }
  | { category: 'unknown'; format: 'unknown' };

export function detectFileSignature(buf: Buffer): DetectedFileSignature {
  if (buf.length < 4) return { category: 'unknown', format: 'unknown' };

  // Explicitly block executable headers regardless of claimed MIME/extension
  if (buf[0] === 0x4d && buf[1] === 0x5a) return { category: 'executable', format: 'pe' }; // MZ
  if (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return { category: 'executable', format: 'elf' };
  }
  if (
    (buf[0] === 0xfe && buf[1] === 0xed && buf[2] === 0xfa && (buf[3] === 0xce || buf[3] === 0xcf)) ||
    (buf[0] === 0xca && buf[1] === 0xfe && buf[2] === 0xba && buf[3] === 0xbe)
  ) {
    return { category: 'executable', format: 'macho' };
  }
  if (buf[0] === 0x23 && buf[1] === 0x21) return { category: 'executable', format: 'script' }; // #!

  // Images
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { category: 'image', format: 'jpeg' };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { category: 'image', format: 'png' };
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { category: 'image', format: 'webp' };
  }
  if (
    buf.length >= 6 &&
    (buf.toString('ascii', 0, 6) === 'GIF87a' || buf.toString('ascii', 0, 6) === 'GIF89a')
  ) {
    return { category: 'image', format: 'gif' };
  }

  // ZIP / APK
  if (
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) ||
      (buf[2] === 0x05 && buf[3] === 0x06) ||
      (buf[2] === 0x07 && buf[3] === 0x08))
  ) {
    return { category: 'apk', format: 'zip' };
  }

  // Audio
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') {
    return { category: 'audio', format: 'wav' };
  }
  if (buf.toString('ascii', 0, 4) === 'OggS') return { category: 'audio', format: 'ogg' };
  if (buf.toString('ascii', 0, 4) === 'fLaC') return { category: 'audio', format: 'flac' };
  if (buf.toString('ascii', 0, 3) === 'ID3') return { category: 'audio', format: 'mp3' };
  if (buf[0] === 0xff && (buf[1] === 0xfb || buf[1] === 0xf3 || buf[1] === 0xf2)) {
    return { category: 'audio', format: 'mp3' };
  }
  if (buf[0] === 0xff && (buf[1] === 0xf1 || buf[1] === 0xf9)) {
    return { category: 'audio', format: 'aac' };
  }

  // Video / MP4 / M4A container
  if (buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12).toLowerCase();
    if (brand.startsWith('m4a') || brand.startsWith('m4b')) {
      return { category: 'audio', format: 'm4a' };
    }
    return { category: 'video', format: 'mp4' };
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { category: 'video', format: 'webm' };
  }

  return { category: 'unknown', format: 'unknown' };
}

export function isUnsafeArchiveEntryPath(entryName: string): boolean {
  if (!entryName || entryName.includes('\0')) return true;
  if (entryName.startsWith('/') || entryName.startsWith('\\')) return true;
  if (/^[a-zA-Z]:/.test(entryName)) return true; // Windows drive prefix
  const normalized = entryName.replace(/\\/g, '/');
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (seg === '..') return true;
  }
  return false;
}

/**
 * Inspects an APK/ZIP strictly from its binary headers and Central Directory
 * without extracting files to disk or executing any content.
 * Enforces entry count cap, total/single uncompressed byte caps, compression ratio cap,
 * path-traversal rejection, and wall-clock timeout.
 */
export function inspectApkBufferSafely(buf: Buffer, options: SafeApkOptions = {}): SafeApkOutcome {
  const maxEntries = options.maxEntries ?? DEFAULT_MAX_APK_ENTRIES;
  const maxTotalUncompressed = options.maxTotalUncompressedBytes ?? DEFAULT_MAX_APK_UNCOMPRESSED_BYTES;
  const maxSingleEntry = options.maxSingleEntryBytes ?? DEFAULT_MAX_APK_SINGLE_ENTRY_BYTES;
  const maxRatio = options.maxCompressionRatio ?? DEFAULT_MAX_APK_COMPRESSION_RATIO;
  const timeoutMs = options.timeoutMs ?? DEFAULT_APK_ANALYSIS_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;

  if (
    buf.length < 22 ||
    buf[0] !== 0x50 ||
    buf[1] !== 0x4b ||
    !((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06))
  ) {
    return {
      ok: false,
      code: 'NOT_ZIP',
      error: 'Uploaded APK is not a valid ZIP archive.',
    };
  }

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from tail (max comment 65535 bytes)
  const searchStart = Math.max(0, buf.length - 65_557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= searchStart; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    return {
      ok: false,
      code: 'CORRUPT_ZIP',
      error: 'Uploaded APK is missing a valid ZIP directory header.',
    };
  }

  const totalEntriesDeclared = buf.readUInt16LE(eocdOffset + 10);
  const cdSize = buf.readUInt32LE(eocdOffset + 12);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  if (totalEntriesDeclared > maxEntries) {
    return {
      ok: false,
      code: 'TOO_MANY_ENTRIES',
      error: `APK archive contains too many entries (limit: ${maxEntries}).`,
    };
  }
  if (cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    return {
      ok: false,
      code: 'ZIP_BOMB',
      error: 'ZIP64 archives are not accepted for APK inspection.',
    };
  }
  if (cdOffset + cdSize > eocdOffset || cdOffset > buf.length) {
    return {
      ok: false,
      code: 'CORRUPT_ZIP',
      error: 'APK archive directory bounds are invalid.',
    };
  }

  let cursor = cdOffset;
  let entryCount = 0;
  let totalCompressedBytes = 0;
  let totalUncompressedBytes = 0;
  let hasAndroidManifest = false;
  const sampleEntries: string[] = [];

  while (cursor < cdOffset + cdSize) {
    if (Date.now() > deadline) {
      return {
        ok: false,
        code: 'TIMEOUT',
        error: 'APK inspection exceeded the allowed time limit.',
      };
    }

    if (cursor + 46 > buf.length) {
      return { ok: false, code: 'CORRUPT_ZIP', error: 'Truncated ZIP central directory entry.' };
    }
    if (buf.readUInt32LE(cursor) !== 0x02014b50) {
      return { ok: false, code: 'CORRUPT_ZIP', error: 'Invalid ZIP central directory signature.' };
    }

    entryCount += 1;
    if (entryCount > maxEntries) {
      return {
        ok: false,
        code: 'TOO_MANY_ENTRIES',
        error: `APK archive exceeds maximum entry limit (${maxEntries}).`,
      };
    }

    const compressedSize = buf.readUInt32LE(cursor + 20);
    const uncompressedSize = buf.readUInt32LE(cursor + 24);
    const fileNameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);

    const nameStart = cursor + 46;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > buf.length) {
      return { ok: false, code: 'CORRUPT_ZIP', error: 'Truncated filename inside ZIP directory.' };
    }

    const entryName = buf.toString('utf8', nameStart, nameEnd);
    if (isUnsafeArchiveEntryPath(entryName)) {
      return {
        ok: false,
        code: 'PATH_TRAVERSAL',
        error: 'APK archive contains an unsafe file path entry.',
      };
    }

    if (uncompressedSize === 0xffffffff || compressedSize === 0xffffffff) {
      return {
        ok: false,
        code: 'ZIP_BOMB',
        error: 'ZIP64 entries are not permitted in APK inspection.',
      };
    }

    if (uncompressedSize > maxSingleEntry) {
      return {
        ok: false,
        code: 'ZIP_BOMB',
        error: 'APK archive contains a single entry exceeding the allowed uncompressed size.',
      };
    }

    totalCompressedBytes += compressedSize;
    totalUncompressedBytes += uncompressedSize;

    if (totalUncompressedBytes > maxTotalUncompressed) {
      return {
        ok: false,
        code: 'ZIP_BOMB',
        error: 'APK archive exceeds maximum allowed total uncompressed size.',
      };
    }

    if (
      uncompressedSize > 1_048_576 &&
      (compressedSize === 0 || uncompressedSize / compressedSize > maxRatio)
    ) {
      return {
        ok: false,
        code: 'ZIP_BOMB',
        error: 'APK archive rejected due to excessive compression ratio.',
      };
    }

    if (/^AndroidManifest\.xml$/i.test(entryName)) {
      hasAndroidManifest = true;
    }
    if (sampleEntries.length < 10) {
      sampleEntries.push(entryName);
    }

    cursor = nameEnd + extraLen + commentLen;
  }

  return {
    ok: true,
    entryCount,
    totalCompressedBytes,
    totalUncompressedBytes,
    hasAndroidManifest,
    sampleEntries,
  };
}

export function inferUploadCategory(mime?: string, fileName?: string): UploadCategory | null {
  const m = (mime || '').toLowerCase().trim();
  const f = (fileName || '').toLowerCase().trim();

  if (f.endsWith('.apk') || m === 'application/vnd.android.package-archive' || m === 'application/zip') {
    return 'apk';
  }
  if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(f)) return 'image';
  if (m.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f)) return 'audio';
  if (m.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/i.test(f)) return 'video';
  return null;
}

const SAFE_TEMP_ROOT = path.resolve(os.tmpdir(), 'veridex-uploads');

/**
 * Writes untrusted upload bytes into an isolated non-executable temp file (0600)
 * and guarantees deletion inside `finally`.
 */
export async function withSafeTempFile<T>(
  bytes: Buffer,
  extension: string,
  task: (filePath: string) => Promise<T>
): Promise<T> {
  const safeExt = extension.replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'bin';
  await fs.mkdir(SAFE_TEMP_ROOT, { recursive: true, mode: 0o700 });
  const fileName = `upload_${crypto.randomBytes(12).toString('hex')}.${safeExt}`;
  const resolved = path.resolve(SAFE_TEMP_ROOT, fileName);
  if (!resolved.startsWith(SAFE_TEMP_ROOT + path.sep)) {
    throw new Error('Invalid temporary upload path.');
  }
  try {
    await fs.writeFile(resolved, bytes, { mode: 0o600, flag: 'wx' });
    return await task(resolved);
  } finally {
    await fs.unlink(resolved).catch(() => {});
  }
}

export interface UploadValidationSuccess {
  ok: true;
  category: UploadCategory;
  detectedFormat: string;
  byteLength: number;
  apkInfo?: SafeApkInspectionResult;
}

export interface UploadValidationFailure {
  ok: false;
  status: 400 | 413 | 415;
  error: string;
}

export function validateBase64Upload(params: {
  rawBase64: string;
  mimeType?: string;
  fileName?: string;
  requireImage?: boolean;
  apkOptions?: SafeApkOptions;
}): UploadValidationSuccess | UploadValidationFailure {
  const stripped = params.rawBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!stripped) {
    return { ok: false, status: 400, error: 'Uploaded file payload is empty.' };
  }
  // Quick upper-bound check before allocating Buffer (10 MB raw ≈ 13.34 MB base64)
  if (stripped.length > 14_000_000) {
    return { ok: false, status: 413, error: 'Uploaded file exceeds maximum allowed size.' };
  }

  let buf: Buffer;
  try {
    buf = Buffer.from(stripped, 'base64');
  } catch {
    return { ok: false, status: 400, error: 'Uploaded file is not valid base64 data.' };
  }

  if (buf.byteLength === 0) {
    return { ok: false, status: 400, error: 'Decoded upload file is empty.' };
  }

  const sig = detectFileSignature(buf);
  if (sig.category === 'executable') {
    return { ok: false, status: 415, error: 'Executable files are not allowed.' };
  }

  const claimedCategory = params.requireImage
    ? 'image'
    : inferUploadCategory(params.mimeType, params.fileName);

  if (params.requireImage && sig.category !== 'image') {
    return {
      ok: false,
      status: 415,
      error: 'OCR upload must be a valid JPEG, PNG, WEBP, or GIF image.',
    };
  }

  const effectiveCategory = claimedCategory ?? (sig.category === 'unknown' ? null : sig.category);
  if (!effectiveCategory) {
    return { ok: false, status: 415, error: 'Unsupported or unrecognized file format.' };
  }

  const maxBytes = MAX_UPLOAD_BYTES_BY_TYPE[effectiveCategory];
  if (buf.byteLength > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      status: 413,
      error: `${effectiveCategory.toUpperCase()} file exceeds the ${mb} MB limit.`,
    };
  }

  // Enforce real magic-byte signature matches the claimed upload category
  if (effectiveCategory === 'apk') {
    if (sig.category !== 'apk') {
      return {
        ok: false,
        status: 415,
        error: 'Uploaded APK failed ZIP file signature verification.',
      };
    }
    const apkCheck = inspectApkBufferSafely(buf, params.apkOptions);
    if (!apkCheck.ok) {
      return {
        ok: false,
        status: apkCheck.code === 'ZIP_BOMB' ? 413 : 400,
        error: apkCheck.error,
      };
    }
    return {
      ok: true,
      category: 'apk',
      detectedFormat: 'zip',
      byteLength: buf.byteLength,
      apkInfo: apkCheck,
    };
  }

  // Allow MP4/WEBM containers to satisfy audio or video uploads (e.g., .m4a / webm audio)
  const audioVideoCompatible =
    (effectiveCategory === 'audio' && (sig.format === 'mp4' || sig.format === 'webm')) ||
    (effectiveCategory === 'video' && (sig.format === 'm4a' || sig.format === 'ogg'));

  if (sig.category !== effectiveCategory && !audioVideoCompatible) {
    return {
      ok: false,
      status: 415,
      error: `Uploaded file signature does not match declared ${effectiveCategory} type.`,
    };
  }

  return {
    ok: true,
    category: effectiveCategory,
    detectedFormat: sig.format,
    byteLength: buf.byteLength,
  };
}

export interface ConcurrencySemaphore {
  tryAcquire: () => boolean;
  release: () => void;
  activeCount: () => number;
  runIfAvailable: <T>(task: () => Promise<T>) => Promise<{ busy: true } | { busy: false; result: T }>;
}

export function createHeavyScanSemaphore(maxConcurrent = MAX_CONCURRENT_HEAVY_SCANS): ConcurrencySemaphore {
  let active = 0;

  const tryAcquire = () => {
    if (active >= maxConcurrent) return false;
    active += 1;
    return true;
  };

  const release = () => {
    active = Math.max(0, active - 1);
  };

  const runIfAvailable = async <T>(
    task: () => Promise<T>
  ): Promise<{ busy: true } | { busy: false; result: T }> => {
    if (!tryAcquire()) return { busy: true };
    try {
      const result = await task();
      return { busy: false, result };
    } finally {
      release();
    }
  };

  return {
    tryAcquire,
    release,
    activeCount: () => active,
    runIfAvailable,
  };
}
