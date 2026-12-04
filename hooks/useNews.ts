import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { newsApi } from '@/services/api/news';
import { useCommentCountStore } from '@/store/commentCountStore';
import { uuid } from 'expo-modules-core';
import type {
  NewsFilters,
  LocationNewsParams,
  CreateNewsPayload,
  UpdateNewsPayload,
  CommentsPage,
  NewsComment,
  NewsFeedResponse,
} from '@/services/api/news';


// ═══════════════════════════════════════════════════════════════════════════
// QUERY KEYS
// ═══════════════════════════════════════════════════════════════════════════

export const newsKeys = {
  all: ['news'] as const,
  feed: (filters?: NewsFilters) => ['news', 'feed', filters] as const,
  allFeed: ['news', 'feed', 'all-languages'] as const,
  categories: ['news', 'categories'] as const,
  categoryNews: (id: number, languageId?: number) =>
    ['news', 'category', id, languageId ?? 'default'] as const,
  locationNews: (params: LocationNewsParams) =>
    ['news', 'location', params] as const,
  breaking: ['news', 'breaking'] as const,
  trending: ['news', 'trending'] as const,
  popular: ['news', 'popular'] as const,
  shorts: ['news', 'shorts'] as const,
  single: (uid: string) => ['news', 'single', uid] as const,
  engagement: (uid: string) => ['news', 'engagement', uid] as const,
  comments: (uid: string) => ['news', 'comments', uid] as const,
  search: (query: string) => ['news', 'search', query] as const,
  flags: (status?: string) => ['news', 'flags', status ?? 'pending'] as const,
};

// ═══════════════════════════════════════════════════════════════════════════
// QUERIES - FEED & DISCOVERY
// ═══════════════════════════════════════════════════════════════════════════

/**
 * GET /news/v1/feed
 * Full mixed feed: news + ads + sponsored
 */
export function useNewsFeed(filters?: NewsFilters) {
  return useQuery({
    queryKey: newsKeys.feed(filters),
    queryFn: () => newsApi.getFeed({ limit: 20, ...filters }),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * GET /news/v1/feed?all_languages=true
 *
 * The "All" tab: every article regardless of the user's saved language.
 * On backends that predate the `all_languages` flag the parameter is ignored,
 * so we fall back to the all-language search listing when the feed comes back
 * with no news items at all.
 */
export function useAllNews(enabled = true) {
  return useQuery({
    queryKey: newsKeys.allFeed,
    queryFn: async (): Promise<NewsFeedResponse> => {
      const feed = await newsApi.getFeed({ limit: 50, all_languages: true });
      const items = Array.isArray(feed?.items) ? feed.items : [];
      if (items.some((item) => item?.type === 'news')) return feed;

      const articles = await newsApi.getAllNews({ limit: 100 });
      const seen = new Set<string>();
      const uniqueArticles = articles.filter((article) => {
        const key = String(article?.title ?? '').trim().toLowerCase() || String(article?.news_uid ?? '');
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      return {
        ...feed,
        items: uniqueArticles.map((article, position) => ({
          type: 'news' as const,
          data: article,
          position,
        })),
      } as NewsFeedResponse;
    },
    enabled,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 10,
  });
}

/**
 * GET /categories/all
 */
export function useCategories() {
  return useQuery({
    queryKey: newsKeys.categories,
    queryFn: () => newsApi.getAllCategories(),
    staleTime: 1000 * 60 * 60,
    select: (data) =>
      data
        .filter((cat) => cat.is_active)
        .sort((a, b) => a.display_order - b.display_order),
  });
}

/**
 * GET /categories/:id/news
 */
export function useCategoryNews(categoryId: number | null, languageId?: number) {
  return useQuery({
    queryKey: newsKeys.categoryNews(categoryId!, languageId),
    queryFn: () =>
      newsApi.getNewsByCategory(categoryId!, {
        language_id: languageId,
        limit: 20,
        include_ads: true,
        include_sponsored: true,
        include_posts: true,
        include_polls: true,
        include_events: true,
      }),
    enabled: categoryId !== null && categoryId > 0,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * GET /news/v1/news/location
 */
export function useLocationNews(params: LocationNewsParams) {
  return useQuery({
    queryKey: newsKeys.locationNews(params),
    queryFn: () => newsApi.getByLocation(params),
    enabled: Boolean(params.state || params.district || params.city),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * GET /news/v1/news/breaking
 */
export function useBreakingNews() {
  return useQuery({
    queryKey: newsKeys.breaking,
    queryFn: () => newsApi.getBreaking(),
    staleTime: 1000 * 60,
  });
}

/**
 * GET /news/v1/news/analytics/trending
 */
export function useTrendingNews() {
  return useQuery({
    queryKey: newsKeys.trending,
    queryFn: () => newsApi.getTrending(),
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * GET /news/v1/news/popular
 */
export function usePopularNews() {
  return useQuery({
    queryKey: newsKeys.popular,
    queryFn: () => newsApi.getPopular(),
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * GET /shorts/feed
 */
export function useNewsShorts(language: string = 'te') {
  return useQuery({
    queryKey: [...newsKeys.shorts, language],
    queryFn: () => newsApi.getShorts({ language, limit: 20 }),
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * GET /news/v1/news/:uid
 */
export function useNewsArticle(uid: string | null, enabled = true) {
  return useQuery({
    queryKey: newsKeys.single(uid!),
    queryFn: () => newsApi.getById(uid!),
    enabled: enabled && Boolean(uid),
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * GET /news/v1/news/:uid/engagement
 */
export function useNewsEngagement(uid: string | null, enabled = true) {
  return useQuery({
    queryKey: newsKeys.engagement(uid!),
    queryFn: () => newsApi.getEngagement(uid!),
    enabled: enabled && Boolean(uid),
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * GET /news/v1/news/:uid/comments  — infinite / paginated
 *
 * Returns pages of CommentsPage. The UI flattens pages into a single list
 * and calls fetchNextPage() via FlatList onEndReached.
 */
export function useNewsComments(uid: string | null, enabled = true) {
  return useInfiniteQuery<CommentsPage, Error>({
    queryKey: newsKeys.comments(uid!),
    queryFn: ({ pageParam }) =>
      newsApi.getComments(uid!, pageParam as number, 20),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.page + 1 : undefined,
    enabled: enabled && Boolean(uid),
    staleTime: 1000 * 30, // 30 s
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// MUTATIONS - CREATE/UPDATE/DELETE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * POST /news/v1/news
 */
export function useCreateNews() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateNewsPayload) => newsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['screens', 'profile'] });
      queryClient.invalidateQueries({ queryKey: newsKeys.all });
    },
  });
}

/**
 * PUT /news/v1/news/:uid
 */
export function useUpdateNews() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      uid,
      payload,
    }: {
      uid: string;
      payload: UpdateNewsPayload;
    }) => newsApi.update(uid, payload),
    onSuccess: (_, { uid }) => {
      queryClient.invalidateQueries({ queryKey: ['screens', 'profile'] });
      queryClient.invalidateQueries({ queryKey: newsKeys.single(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.all });
    },
  });
}

/**
 * DELETE /news/v1/user/news/:uid
 */
export function useDeleteNews() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (uid: string) => newsApi.delete(uid),
    onSuccess: (_, uid) => {
      queryClient.invalidateQueries({ queryKey: ['screens', 'profile'] });
      queryClient.removeQueries({ queryKey: newsKeys.single(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.all });
    },
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// MUTATIONS - ENGAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * POST /news/v1/user/news/:uid/like
 */
export function useLikeArticle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (uid: string) => newsApi.like(uid),
    onSuccess: (_, uid) => {
      queryClient.invalidateQueries({ queryKey: newsKeys.single(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.engagement(uid) });
    },
  });
}

/**
 * DELETE /news/v1/user/news/:uid/like
 */
export function useUnlikeArticle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (uid: string) => newsApi.unlike(uid),
    onSuccess: (_, uid) => {
      queryClient.invalidateQueries({ queryKey: newsKeys.single(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.engagement(uid) });
    },
  });
}

/**
 * POST /news/v1/user/news/:uid/view
 */
export function useRecordView() {
  return useMutation({
    mutationFn: (uid: string) => newsApi.recordView(uid),
  });
}

/**
 * POST /news/v1/user/news/:uid/share
 */
export function useRecordShare() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uid, platform }: { uid: string; platform?: string }) =>
      newsApi.recordShare(uid, platform),
    onSuccess: (_, { uid }) => {
      queryClient.invalidateQueries({ queryKey: newsKeys.single(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.engagement(uid) });
    },
  });
}

/**
 * POST /news/v1/user/news/:uid/comment
 */
export function useAddComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      uid: string;
      comment_text: string;
      tempId?: number;
      userName?: string;
      userAvatar?: string;
      idempotency_key?: string;
    }) => newsApi.addComment(variables.uid, {
      comment_text: variables.comment_text,
      idempotency_key: variables.idempotency_key,
    }),

    // Optimistic update — works with InfiniteData<CommentsPage>
    onMutate: async (variables) => {
      // onMutate runs once per submission; React Query reuses these variables
      // for automatic retries. Failed rows retain the key for manual Retry.
      variables.idempotency_key ??= uuid.v4();
      const { uid, comment_text, tempId, userName, userAvatar, idempotency_key } = variables;
      await queryClient.cancelQueries({ queryKey: newsKeys.single(uid) });
      await queryClient.cancelQueries({ queryKey: newsKeys.comments(uid) });

      // Snapshot the whole infinite data object for rollback.
      const previousData = queryClient.getQueryData(newsKeys.comments(uid));
      const targetTempId = tempId || Date.now();

      // Instantly update shared count store across cards, headers, and detail screens
      useCommentCountStore.getState().incrementCount(uid);

      const optimisticComment: NewsComment = {
        id: targetTempId,
        user_uid: '__optimistic__',
        user_name: userName || 'You',
        user_avatar: userAvatar,
        comment_text,
        created_at: new Date().toISOString(),
        likes_count: 0,
        status: 'sending',
        idempotency_key,
      };

      // Prepend to the first page so it appears at the top of the list immediately.
      queryClient.setQueryData<{ pages: CommentsPage[]; pageParams: any[] }>(
        newsKeys.comments(uid),
        (old) => {
          if (!old || !old.pages || old.pages.length === 0) {
            return {
              pages: [
                {
                  comments: [optimisticComment],
                  page: 1,
                  limit: 20,
                  total: 1,
                  has_more: false,
                },
              ],
              pageParams: [1],
            };
          }
          const pages = old.pages.map((p, i) =>
            i === 0
              ? {
                  ...p,
                  total: (p.total || 0) + 1,
                  comments: [
                    optimisticComment,
                    ...p.comments.filter((c) => c.id !== targetTempId),
                  ],
                }
              : p
          );
          return { ...old, pages };
        }
      );

      // Optimistically update engagement cache for the article
      queryClient.setQueryData(newsKeys.engagement(uid), (old: any) => {
        if (!old) return old;
        return {
          ...old,
          total_comments: (old.total_comments || old.comments || 0) + 1,
          comments: (old.comments || 0) + 1,
        };
      });

      return { previousData, uid, tempId: targetTempId };
    },

    onSuccess: async (res, vars, context) => {
      await queryClient.cancelQueries({ queryKey: newsKeys.comments(vars.uid) });
      const tempId = context?.tempId ?? vars.tempId;
      const confirmedId = res.id ?? (res as any)?.comment_id ?? tempId;
      const confirmedComment: NewsComment = {
        id: confirmedId,
        user_uid: res.user_id || res.user_uid || '',
        // Fall back to the locally-known user so the name never disappears
        // if an older backend omits user_name from the POST response.
        user_name: res.user_name || res.user_display_name || vars.userName,
        user_avatar: res.user_avatar || vars.userAvatar,
        // Server may return `text` or `comment_text` depending on endpoint version
        comment_text: res.text || res.comment_text || vars.comment_text,
        created_at: res.created_at,
        likes_count: 0,
        status: 'sent',
        idempotency_key: vars.idempotency_key,
      };

      const finalCount = res.comments_count ?? (res as any)?.count;
      if (typeof finalCount === 'number') {
        useCommentCountStore.getState().setCount(vars.uid, finalCount);
      }

      // Replace temporary/realtime copies with the server's full comment.
      // Also update page totals so the sheet cannot overwrite the new count
      // with the old optimistic total.
      queryClient.setQueryData<{ pages: CommentsPage[]; pageParams: any[] }>(
        newsKeys.comments(vars.uid),
        (old) => {
          if (!old?.pages?.length) {
            return {
              pages: [{
                comments: [confirmedComment],
                page: 1,
                limit: 20,
                total: typeof finalCount === 'number' ? finalCount : 1,
                has_more: (finalCount ?? 1) > 1,
              }],
              pageParams: [1],
            };
          }
          const pages = old.pages.map((p, index) => {
            const filteredComments = p.comments.filter((c) => {
              if (!c) return false;
              // Remove optimistic comment by tempId (comparing as strings to handle number/string variations)
              if (tempId != null && String(c.id) === String(tempId)) return false;
              // Remove by idempotency_key
              if (vars.idempotency_key && c.idempotency_key === vars.idempotency_key) return false;
              // Remove any existing copy with the same confirmed server ID
              if (confirmedId != null && String(c.id) === String(confirmedId)) return false;
              // Remove optimistic comment with matching text if sending
              if (
                (c.status === 'sending' || c.user_uid === '__optimistic__') &&
                c.comment_text?.trim() === vars.comment_text?.trim()
              ) {
                return false;
              }
              return true;
            });

            return {
              ...p,
              total: typeof finalCount === 'number' ? finalCount : p.total,
              comments: [
                ...(index === 0 ? [confirmedComment] : []),
                ...filteredComments,
              ],
            };
          });
          return { ...old, pages };
        }
      );
      queryClient.setQueryData(newsKeys.engagement(vars.uid), (old: any) => old ? {
        ...old,
        comments_count: res.comments_count,
        total_comments: res.comments_count,
        comments: res.comments_count,
      } : old);
    },

    onError: (_err, vars, context) => {
      console.warn('[useAddComment] Failed to post comment:', _err);
      // Roll back global count
      useCommentCountStore.getState().decrementCount(vars.uid);

      // Mark the comment as failed so user can tap Retry
      const tempId = context?.tempId || vars.tempId;
      queryClient.setQueryData<{ pages: CommentsPage[]; pageParams: any[] }>(
        newsKeys.comments(vars.uid),
        (old) => {
          if (!old || !old.pages) return old;
          const pages = old.pages.map((p) => ({
            ...p,
            total: Math.max(0, (p.total || 1) - 1),
            comments: p.comments.map((c) => {
              if (c.id === tempId) {
                return {
                  ...c,
                  status: 'failed' as const,
                };
              }
              return c;
            }),
          }));
          return { ...old, pages };
        }
      );

      // Revert engagement count
      queryClient.setQueryData(newsKeys.engagement(vars.uid), (old: any) => {
        if (!old) return old;
        return {
          ...old,
          total_comments: Math.max(0, (old.total_comments || old.comments || 1) - 1),
          comments: Math.max(0, (old.comments || 1) - 1),
        };
      });
    },

    onSettled: (_data, err, { uid }) => {
      // Only invalidate comments on success — onSuccess already sets the cache
      // correctly with the confirmed comment. On error, we leave the failed
      // optimistic comment in place so the user can tap Retry or Dismiss;
      // refetching after a 500 causes a duplicate because the server may have
      // partially saved the comment and returns it in the list.
      if (!err) {
        // no-op: onSuccess already updated the cache correctly
      }
      queryClient.invalidateQueries({ queryKey: newsKeys.engagement(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.single(uid) });
    },
  });
}

/**
 * DELETE /news/v1/user/news/:uid/comment/:id
 */
export function useDeleteComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uid, commentId }: { uid: string; commentId: number }) =>
      newsApi.deleteComment(uid, commentId),
    onMutate: async ({ uid, commentId }) => {
      await queryClient.cancelQueries({ queryKey: newsKeys.single(uid) });
      await queryClient.cancelQueries({ queryKey: newsKeys.comments(uid) });
      const previousData = queryClient.getQueryData(newsKeys.comments(uid));

      // Decrement shared count store
      useCommentCountStore.getState().decrementCount(uid);

      queryClient.setQueryData<{ pages: CommentsPage[]; pageParams: any[] }>(
        newsKeys.comments(uid),
        (old) => {
          if (!old || !old.pages) return old;
          const pages = old.pages.map((page) => ({
            ...page,
            total: Math.max(0, (page.total || 1) - 1),
            comments: page.comments.filter((c) => c.id !== commentId),
          }));
          return { ...old, pages };
        }
      );

      queryClient.setQueryData(newsKeys.engagement(uid), (old: any) => {
        if (!old) return old;
        return {
          ...old,
          total_comments: Math.max(0, (old.total_comments || old.comments || 1) - 1),
          comments: Math.max(0, (old.comments || 1) - 1),
        };
      });

      return { previousData, uid };
    },
    onSuccess: (res, vars) => {
      const confirmedCount = res?.comments_count;
      if (typeof confirmedCount === 'number') {
        useCommentCountStore.getState().setCount(vars.uid, confirmedCount);
      }
    },
    onError: (_err, vars, context) => {
      useCommentCountStore.getState().incrementCount(vars.uid);
      if (context?.previousData !== undefined) {
        queryClient.setQueryData(newsKeys.comments(context.uid), context.previousData);
      }
    },
    onSettled: (_data, _err, { uid }) => {
      queryClient.invalidateQueries({ queryKey: newsKeys.comments(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.engagement(uid) });
      queryClient.invalidateQueries({ queryKey: newsKeys.single(uid) });
    },
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// MUTATIONS & QUERIES - REPORTING & MODERATION (Play Store News App Compliance)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Report a news article.
 */
export function useReportNews() {
  return useMutation({
    mutationFn: ({
      newsUid,
      reason,
    }: {
      newsUid: string;
      reason: string;
    }) => newsApi.reportNews(newsUid, reason),
  });
}

/**
 * Fetch reported / flagged news articles for review.
 */
export function useNewsReports(params?: {
  status?: string;
  limit?: number;
  offset?: number;
  enabled?: boolean;
}) {
  const { enabled = true, ...rest } = params ?? {};
  return useQuery({
    queryKey: newsKeys.flags(rest.status),
    queryFn: () => newsApi.getNewsFlags(rest),
    enabled,
    staleTime: 1000 * 30, // 30 seconds
  });
}

/**
 * Review or act on a reported news flag (approve, reject, dismiss).
 */
export function useReviewNewsReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      flagId,
      action,
      notes,
    }: {
      flagId: number;
      action: 'approve' | 'reject' | 'dismiss';
      notes?: string;
    }) => newsApi.reviewNewsFlag(flagId, action, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news', 'flags'] });
    },
  });
}
