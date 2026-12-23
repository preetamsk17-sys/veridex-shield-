import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageSquarePlus,
  Star,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  MAX_REVIEW_COMMENT_LENGTH,
  REVIEW_CATEGORIES,
  REVIEWS_PAGE_SIZE,
  validateReviewPayload,
  type PublicUserReview,
  type ReviewCategory,
  type ReviewSummary,
} from '../utils/reviews';
import { useLanguage } from '../contexts/LanguageContext';

interface ReviewsSectionProps {
  defaultAuthorName?: string | null;
}

function StarRow({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={`${iconClass} ${
            value <= rating ? 'fill-amber-500 text-amber-500' : 'text-[#141413]/20'
          }`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({ defaultAuthorName }) => {
  const { t, tCategory, language } = useLanguage();

  const [reviews, setReviews] = useState<PublicUserReview[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({
    totalCount: 0,
    averageRating: 0,
    page: 1,
    pageSize: REVIEWS_PAGE_SIZE,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [hasExistingReview, setHasExistingReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [category, setCategory] = useState<ReviewCategory>('Threat Scanner');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitNotice, setSubmitNotice] = useState('');

  useEffect(() => {
    if (defaultAuthorName && !authorName.trim()) {
      setAuthorName(defaultAuthorName.slice(0, 60));
    }
  }, [defaultAuthorName]);

  const getTokenSafe = useCallback(async (forceRefresh = false): Promise<string | null> => {
    try {
      const user = auth.currentUser;
      if (!user) return null;
      return await user.getIdToken(forceRefresh);
    } catch {
      return null;
    }
  }, []);

  const loadReviews = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setLoadError('');
      try {
        const token = await getTokenSafe(false);
        const resp = await fetch(`/api/reviews?page=${targetPage}&limit=${REVIEWS_PAGE_SIZE}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'same-origin',
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as {
          reviews?: PublicUserReview[];
          summary?: ReviewSummary;
          myReview?: PublicUserReview | null;
        };
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        if (data.summary) {
          setSummary(data.summary);
          setPage(data.summary.page);
        }
        if (data.myReview) {
          setHasExistingReview(true);
          setAuthorName((prev) => prev || data.myReview!.authorName);
          setRating(data.myReview.rating);
          setCategory(data.myReview.category);
          setComment((prev) => prev || data.myReview!.comment);
        } else {
          setHasExistingReview(false);
        }
      } catch {
        setLoadError(t('rev.loadErr'));
      } finally {
        setLoading(false);
      }
    },
    [page, getTokenSafe, t]
  );

  useEffect(() => {
    void loadReviews(page);
  }, [page]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');
    setSubmitNotice('');

    const validated = validateReviewPayload({
      authorName,
      rating,
      category,
      comment,
    });
    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }

    setSubmitting(true);
    try {
      const postWithToken = async (tok: string | null) =>
        fetch('/api/reviews', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
          },
          credentials: 'same-origin',
          body: JSON.stringify(validated.data),
        });

      let token = await getTokenSafe(false);
      let resp = await postWithToken(token);

      // Auto-refresh expired Firebase token or fall back cleanly so signed-in/guest submissions never fail
      if (resp.status === 401) {
        token = await getTokenSafe(true);
        resp = await postWithToken(token);
        if (resp.status === 401) {
          resp = await postWithToken(null);
        }
      }

      const data = (await resp.json().catch(() => ({}))) as {
        review?: PublicUserReview;
        summary?: ReviewSummary;
        updated?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.review) {
        setFormError(data.error || 'Could not submit your review. Please try again.');
        return;
      }

      setHasExistingReview(true);
      setPage(1);
      await loadReviews(1);
      setSubmitNotice(data.updated ? t('rev.successUpdated') : t('rev.successPosted'));
      window.setTimeout(() => setSubmitNotice(''), 4500);
    } catch {
      setFormError('Network error while saving your review. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label={t('rev.title')}
      className="max-w-6xl mx-auto mt-8 pt-8 border-t border-[#141413]/12 space-y-6"
    >
      {/* Section Header & Rating Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#141413] tracking-tight">
            {t('rev.title')}
          </h2>
          <p className="text-xs sm:text-sm text-[#141413]/65 mt-1">{t('rev.subtitle')}</p>
        </div>

        <div className="inline-flex items-center gap-3 rounded-xl border border-[#141413]/12 bg-white shadow-sm px-4 py-2.5 self-start sm:self-auto shrink-0">
          <div className="flex items-center gap-1.5">
            <Star className="w-4 h-4 fill-amber-500 text-amber-500" aria-hidden="true" />
            <span className="font-mono text-base font-bold text-[#141413] tabular-nums">
              {summary.totalCount > 0 ? summary.averageRating.toFixed(1) : '—'}
            </span>
            <span className="text-xs text-[#141413]/60">/ 5</span>
          </div>
          <span className="h-4 w-px bg-[#141413]/15" aria-hidden="true" />
          <span className="text-xs font-medium text-[#141413]/80 tabular-nums">
            {summary.totalCount}{' '}
            {summary.totalCount === 1 ? t('rev.reviewSingular') : t('rev.reviewPlural')}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Submit / Update Review Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-5 rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#141413]">
              <MessageSquarePlus className="w-4 h-4 text-[#1D5FBF]" aria-hidden="true" />
              <span>{hasExistingReview ? t('rev.updateTitle') : t('rev.leaveTitle')}</span>
            </div>
          </div>

          <p className="text-[11px] text-[#141413]/65 leading-relaxed">{t('rev.onePerUserHint')}</p>

          <div className="space-y-1.5">
            <label htmlFor="review-author-name" className="block text-xs font-medium text-[#141413]/80">
              {t('rev.yourName')}
            </label>
            <input
              id="review-author-name"
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              maxLength={60}
              placeholder={t('rev.namePlaceholder')}
              className="w-full min-h-[44px] rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#141413]/45 focus:border-[#1D5FBF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D5FBF]/20 transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span id="review-rating-label" className="block text-xs font-medium text-[#141413]/80">
                {t('rev.rating')}
              </span>
              <div
                role="radiogroup"
                aria-labelledby="review-rating-label"
                className="flex items-center gap-1 min-h-[44px] rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-2.5 py-2"
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const selected = rating === starVal;
                  const active = starVal <= rating;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={`${starVal} ${starVal === 1 ? 'star' : 'stars'}`}
                      onClick={() => setRating(starVal)}
                      className="p-1.5 rounded-md hover:bg-[#141413]/5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D5FBF]"
                    >
                      <Star
                        className={`w-4 h-4 transition-colors ${
                          active ? 'fill-amber-500 text-amber-500' : 'text-[#141413]/20'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
                <span className="ml-auto font-mono text-xs text-[#141413]/80 tabular-nums font-semibold">
                  {rating}/5
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="review-category" className="block text-xs font-medium text-[#141413]/80">
                {t('rev.featureUsed')}
              </label>
              <select
                id="review-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReviewCategory)}
                className="w-full min-h-[44px] rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-3 py-2.5 text-xs sm:text-sm text-[#141413] focus:border-[#1D5FBF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D5FBF]/20 transition-colors"
              >
                {REVIEW_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} className="bg-white text-[#141413]">
                    {tCategory(cat)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="review-comment" className="font-medium text-[#141413]/80">
                {t('rev.feedbackLabel')}
              </label>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  comment.length >= MAX_REVIEW_COMMENT_LENGTH ? 'text-[#8A5A00] font-semibold' : 'text-[#141413]/55'
                }`}
              >
                {comment.length}/{MAX_REVIEW_COMMENT_LENGTH}
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, MAX_REVIEW_COMMENT_LENGTH))}
              maxLength={MAX_REVIEW_COMMENT_LENGTH}
              placeholder={t('rev.feedbackPlaceholder')}
              className="w-full resize-none rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#141413]/45 focus:border-[#1D5FBF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D5FBF]/20 transition-colors"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-[#B3122F]">
              {formError}
            </p>
          )}

          {submitNotice && (
            <p
              role="status"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#0F6B45]"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{submitNotice}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-2.5 text-sm font-bold text-[#faf9f6] hover:bg-[#1D5FBF] transition-colors disabled:opacity-60 disabled:cursor-wait shadow-sm"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>
              {submitting
                ? t('rev.posting')
                : hasExistingReview
                  ? t('rev.updateBtn')
                  : t('rev.postBtn')}
            </span>
          </button>
        </form>

        {/* Submitted Reviews Feed (Paginated, 20 per page) */}
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="space-y-3" aria-label="Loading reviews">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#141413]/10 bg-white shadow-sm p-4 space-y-2.5 animate-pulse"
                >
                  <div className="h-4 w-40 rounded bg-[#f2f0ea]" />
                  <div className="h-3 w-full rounded bg-[#f2f0ea]" />
                  <div className="h-3 w-3/4 rounded bg-[#f2f0ea]" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="rounded-2xl border border-[#B3122F]/25 bg-white shadow-sm p-5 flex items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#B3122F]">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadReviews(page)}
                className="min-h-[44px] rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF]/50 hover:text-[#1D5FBF] transition-colors"
              >
                {t('rev.retry')}
              </button>
            </div>
          ) : reviews.length === 0 ? (
            <div className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#141413]">{t('rev.noReviews')}</p>
              <p className="text-xs text-[#141413]/65">{t('rev.noReviewsDesc')}</p>
            </div>
          ) : (
            <>
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {reviews.map((rev) => {
                  const initial = rev.authorName.trim().charAt(0).toUpperCase() || 'U';
                  const formattedDate = (() => {
                    const parsed = Date.parse(rev.updatedAt || rev.createdAt);
                    if (Number.isNaN(parsed)) return '';
                    return new Date(parsed).toLocaleDateString(
                      language === 'en' ? 'en-IN' : `${language}-IN`,
                      {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }
                    );
                  })();

                  return (
                    <article
                      key={rev.id}
                      className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-8 h-8 rounded-lg bg-[#1D5FBF]/10 border border-[#1D5FBF]/25 flex items-center justify-center text-xs font-bold text-[#1D5FBF] shrink-0"
                            aria-hidden="true"
                          >
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#141413] truncate">
                              {rev.authorName}
                            </div>
                            <div className="text-[11px] text-[#141413]/60 truncate">
                              {tCategory(rev.category)}
                              {formattedDate ? ` · ${formattedDate}` : ''}
                            </div>
                          </div>
                        </div>
                        <StarRow rating={rev.rating} />
                      </div>

                      <p className="text-xs sm:text-sm text-[#141413]/85 leading-relaxed whitespace-pre-wrap break-words">
                        {rev.comment}
                      </p>
                    </article>
                  );
                })}
              </div>

              {summary.totalPages > 1 && (
                <div className="flex items-center justify-between gap-3 pt-1 text-xs text-[#141413]/65">
                  <span>
                    {t('rev.pageOf', { page: summary.page, total: summary.totalPages })}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={summary.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#141413]/15 bg-white px-3 py-1.5 text-xs font-medium text-[#141413] disabled:opacity-40 hover:border-[#1D5FBF]/50"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('rev.prevPage')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={summary.page >= summary.totalPages}
                      onClick={() => setPage((p) => Math.min(summary.totalPages, p + 1))}
                      className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#141413]/15 bg-white px-3 py-1.5 text-xs font-medium text-[#141413] disabled:opacity-40 hover:border-[#1D5FBF]/50"
                    >
                      <span>{t('rev.nextPage')}</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};
