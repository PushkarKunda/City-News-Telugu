import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  discoveryApi,
  type SearchExploreParams,
  type UnifiedSearchParams,
} from '@/services/api/discovery';

// ─── QUERY KEYS ─────────────────────────────────────────────────────────────

export const discoveryKeys = {
  all: ['discovery'] as const,
  home: (limit: number, languageId?: number) => ['discovery', 'home', limit, languageId ?? 'default'] as const,
  explore: (params?: SearchExploreParams) => ['discovery', 'explore', params] as const,
  suggest: (q: string, languageId?: number) => ['discovery', 'suggest', q, languageId ?? 'default'] as const,
  unifiedSearch: (params: UnifiedSearchParams) => ['discovery', 'unifiedSearch', params] as const,
  searchHistory: ['discovery', 'searchHistory'] as const,
  search: (query: string, limit: number) => ['discovery', 'search', query, limit] as const,
  category: (categoryId: number) => ['discovery', 'category', categoryId] as const,
  related: (uid: string, type: string) => ['discovery', 'related', uid, type] as const,
  trending: (limit: number, languageId?: number) => ['discovery', 'trending', limit, languageId ?? 'default'] as const,
  trendingHashtags: (limit: number) => ['discovery', 'trendingHashtags', limit] as const,
  hashtagSuggestions: (query: string, limit: number) => ['discovery', 'hashtagSuggestions', query, limit] as const,
  postsByHashtag: (hashtag: string) => ['discovery', 'postsByHashtag', hashtag] as const,
};

// ─── HOOKS ──────────────────────────────────────────────────────────────────

export function useSearchExplore(params?: SearchExploreParams) {
  return useQuery({
    queryKey: discoveryKeys.explore(params),
    queryFn: () => discoveryApi.getSearchExplore(params),
    staleTime: 1000 * 60 * 3, // 3 minutes
  });
}

export function useSearchSuggest(q: string, languageId?: number, limit: number = 5) {
  const clean = q.trim();
  return useQuery({
    queryKey: discoveryKeys.suggest(clean, languageId),
    queryFn: () => discoveryApi.getSearchSuggest(clean, languageId, limit),
    enabled: clean.length >= 1,
    staleTime: 1000 * 60,
  });
}

export function useUnifiedSearch(params: UnifiedSearchParams) {
  const cleanQ = (params.q || '').trim();
  const hasFilter = Boolean(params.category_id || params.state_id || params.district_id || params.city_id);
  return useQuery({
    queryKey: discoveryKeys.unifiedSearch(params),
    queryFn: () => discoveryApi.unifiedSearch({ ...params, q: cleanQ || undefined }),
    enabled: cleanQ.length >= 2 || hasFilter,
    staleTime: 1000 * 60,
  });
}

export function useSearchHistory(enabled: boolean = true, limit: number = 15) {
  return useQuery({
    queryKey: discoveryKeys.searchHistory,
    queryFn: () => discoveryApi.getSearchHistory(limit),
    enabled,
    staleTime: 1000 * 30,
  });
}

export function useDeleteSearchHistoryItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (historyId: number | string) => discoveryApi.deleteSearchHistoryItem(historyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: discoveryKeys.searchHistory });
      queryClient.invalidateQueries({ queryKey: ['discovery', 'explore'] });
    },
  });
}

export function useClearSearchHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => discoveryApi.clearSearchHistory(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: discoveryKeys.searchHistory });
      queryClient.invalidateQueries({ queryKey: ['discovery', 'explore'] });
    },
  });
}

export function useDiscoveryHome(limit: number = 20, languageId?: number) {
  return useQuery({
    queryKey: discoveryKeys.home(limit, languageId),
    queryFn: () => discoveryApi.getDiscoveryHome({ limit, language_id: languageId }),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useDiscoverySearch(query: string, limit: number = 20) {
  return useQuery({
    queryKey: discoveryKeys.search(query, limit),
    queryFn: () => discoveryApi.search(query, limit),
    enabled: Boolean(query.trim()),
    staleTime: 1000 * 60,
  });
}

export function useCategoryExplore(categoryId: number, limit: number = 20) {
  return useInfiniteQuery({
    queryKey: discoveryKeys.category(categoryId),
    queryFn: ({ pageParam }) => discoveryApi.getCategoryExplore(categoryId, pageParam as string | null, limit),
    initialPageParam: null,
    getNextPageParam: (lastPage: any) => lastPage?.next_cursor || undefined,
    staleTime: 1000 * 60 * 2,
  });
}

export function useRelatedContent(uid: string, type: 'news' | 'post' = 'news', limit: number = 5) {
  return useQuery({
    queryKey: discoveryKeys.related(uid, type),
    queryFn: () => discoveryApi.getRelatedContent(uid, type, limit),
    enabled: Boolean(uid),
    staleTime: 1000 * 60 * 5,
  });
}

export function useTrendingDiscovery(limit: number = 10, languageId?: number) {
  return useQuery({
    queryKey: discoveryKeys.trending(limit, languageId),
    queryFn: () => discoveryApi.getTrending({ limit, language_id: languageId }),
    staleTime: 1000 * 60 * 5,
  });
}

export function useTrendingHashtags(limit: number = 10) {
  return useQuery({
    queryKey: discoveryKeys.trendingHashtags(limit),
    queryFn: () => discoveryApi.getTrendingHashtags(limit),
    staleTime: 1000 * 60 * 5,
  });
}

export function useHashtagSuggestions(query: string, limit: number = 10) {
  return useQuery({
    queryKey: discoveryKeys.hashtagSuggestions(query, limit),
    queryFn: () => discoveryApi.getHashtagSuggestions(query, limit),
    enabled: query.length > 0,
    staleTime: 1000 * 60,
  });
}

export function usePostsByHashtag(hashtag: string, limit: number = 20) {
  return useInfiniteQuery({
    queryKey: discoveryKeys.postsByHashtag(hashtag),
    queryFn: () => discoveryApi.getPostsByHashtag(hashtag, limit),
    initialPageParam: null,
    getNextPageParam: (lastPage: any) => lastPage?.next_cursor || undefined,
    staleTime: 1000 * 60 * 2,
  });
}
