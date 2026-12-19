export const REVIEW_CATEGORIES = [
  'Threat Scanner',
  'Social Shield',
  'Link Killer',
  'Panic Mode',
  'Overall Experience',
] as const;

export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

export const MAX_REVIEW_COMMENT_LENGTH = 250;
export const MAX_QUERY_SUMMARY_LENGTH = 120;
export const REVIEWS_PAGE_SIZE = 20;

export interface PublicUserReview {
  id: string;
  authorName: string;
  rating: number;
  category: ReviewCategory;
  comment: string;
  hidden?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface UserReview extends PublicUserReview {
  userUid: string;
  userName: string;
}

export interface AdminUserReview extends UserReview {
  userEmail: string | null;
}

export interface ReviewSummary {
  totalCount: number;
  averageRating: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ValidatedReviewInput {
  authorName: string;
  rating: number;
  category: ReviewCategory;
  comment: string;
}

export interface UserScanSummaryRow {
  id: string;
  userUid: string;
  userName: string;
  userEmail: string;
  scanType: string;
  querySummary: string;
  verdict: string;
  riskScore: number;
  createdAt: string;
}

export interface GroupedUserScans {
  userUid: string;
  userName: string;
  userEmail: string;
  totalScans: number;
  latestScanAt: string;
  scans: UserScanSummaryRow[];
}

export interface TrafficStats {
  totalScans: number;
  threatsBlocked: number;
  cacheHits: number;
  updatedAt: string;
}

export interface TursoStorageStats {
  scansCount: number;
  reviewsCount: number;
  visibleReviewsCount: number;
  hiddenReviewsCount: number;
  olderThan30DaysScansCount: number;
  estimatedScansBytes: number;
  estimatedReviewsBytes: number;
  estimatedTotalBytes: number;
  freeTierQuotaBytes: number;
  storageBackend: 'turso' | 'local_libsql';
  trafficStats?: TrafficStats;
}

function stripControlChars(value: string, keepNewlines: boolean): string {
  return value.replace(
    keepNewlines ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g,
    ' '
  );
}

export function isValidReviewCategory(value: unknown): value is ReviewCategory {
  return typeof value === 'string' && (REVIEW_CATEGORIES as readonly string[]).includes(value);
}

export function summarizeQueryText(raw: string, maxLength = MAX_QUERY_SUMMARY_LENGTH): string {
  const collapsed = stripControlChars(raw || '', false)
    .replace(/\s+/g, ' ')
    .trim();
  if (!collapsed) return 'Scan Check';
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

export function validateReviewPayload(
  input: unknown
): { ok: true; data: ValidatedReviewInput } | { ok: false; error: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Review submission payload must be a JSON object.' };
  }

  const raw = input as Record<string, unknown>;

  const rawName =
    typeof raw.authorName === 'string'
      ? stripControlChars(raw.authorName, false).trim()
      : '';
  if (rawName.length < 2 || rawName.length > 60) {
    return { ok: false, error: 'Please enter a name between 2 and 60 characters.' };
  }

  const rating = typeof raw.rating === 'number' ? raw.rating : Number(raw.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'Please choose a rating between 1 and 5 stars.' };
  }

  let category: ReviewCategory = 'Overall Experience';
  if (raw.category !== undefined && raw.category !== null && raw.category !== '') {
    if (!isValidReviewCategory(raw.category)) {
      return { ok: false, error: 'Please select a valid feature category.' };
    }
    category = raw.category;
  }

  const rawComment =
    typeof raw.comment === 'string'
      ? stripControlChars(raw.comment, true).trim()
      : '';
  if (rawComment.length < 5 || rawComment.length > MAX_REVIEW_COMMENT_LENGTH) {
    return {
      ok: false,
      error: `Review feedback must be between 5 and ${MAX_REVIEW_COMMENT_LENGTH} characters.`,
    };
  }

  return {
    ok: true,
    data: {
      authorName: rawName,
      rating,
      category,
      comment: rawComment,
    },
  };
}

export function computeReviewSummary(
  reviews: ReadonlyArray<Pick<UserReview, 'rating'>>,
  page = 1,
  pageSize = REVIEWS_PAGE_SIZE
): ReviewSummary {
  if (!reviews.length) {
    return {
      totalCount: 0,
      averageRating: 0,
      page: 1,
      pageSize,
      totalPages: 1,
    };
  }
  const sum = reviews.reduce((acc, item) => acc + item.rating, 0);
  const totalPages = Math.max(1, Math.ceil(reviews.length / Math.max(1, pageSize)));
  return {
    totalCount: reviews.length,
    averageRating: Math.round((sum / reviews.length) * 10) / 10,
    page: Math.max(1, Math.min(totalPages, page)),
    pageSize,
    totalPages,
  };
}

export function groupUserScansByUser(
  scans: ReadonlyArray<UserScanSummaryRow>
): GroupedUserScans[] {
  const byUser = new Map<string, GroupedUserScans>();

  for (const scan of scans) {
    const uid = scan.userUid || 'unknown';
    const existing = byUser.get(uid);
    if (!existing) {
      byUser.set(uid, {
        userUid: uid,
        userName: scan.userName || scan.userEmail || 'Signed-In User',
        userEmail: scan.userEmail || '',
        totalScans: 1,
        latestScanAt: scan.createdAt,
        scans: [scan],
      });
    } else {
      existing.totalScans += 1;
      existing.scans.push(scan);
      if (scan.createdAt > existing.latestScanAt) {
        existing.latestScanAt = scan.createdAt;
      }
      if (!existing.userName && scan.userName) {
        existing.userName = scan.userName;
      }
      if (!existing.userEmail && scan.userEmail) {
        existing.userEmail = scan.userEmail;
      }
    }
  }

  return Array.from(byUser.values())
    .map((group) => ({
      ...group,
      scans: [...group.scans].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }))
    .sort((a, b) => b.latestScanAt.localeCompare(a.latestScanAt));
}
