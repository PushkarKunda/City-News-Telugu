import { Platform } from 'react-native';
import { request } from './client';
import { API_ROUTES } from './routes';
import { NewsArticle } from './news';

// ─── Interfaces ─────────────────────────────────────────────────────────────

export interface DiscoveryHomeResponse {
  [key: string]: any;
}

export interface Hashtag {
  name: string;
  count?: number;
  trending_score?: number;
}

export type SearchTab = 'all' | 'news' | 'posts' | 'shorts' | 'users' | 'hashtags';
export type SearchSortBy = 'relevance' | 'latest' | 'popular';

export interface SearchExploreParams {
  language_id?: number;
  include_ads?: boolean;
  platform?: 'android' | 'ios' | 'web';
}

export interface SearchExploreResponse {
  trending_searches?: string[];
  trending_hashtags?: Hashtag[];
  trending_news?: NewsArticle[];
  popular_categories?: { id: number; name: string; slug?: string }[];
  suggested_creators?: {
    user_uid: string;
    name?: string;
    user_name?: string;
    avatar_url?: string;
    profile_picture?: string;
    is_following?: boolean;
  }[];
  recent_searches?: { id: number | string; query: string; created_at?: string }[];
  ad_banner?: any;
}

export interface SearchSuggestResponse {
  headlines?: { news_uid?: string; id?: string; title: string }[];
  hashtags?: Hashtag[];
  categories?: { id: number; name: string; slug?: string }[];
  locations?: { id?: number; name: string; type?: string }[];
  users?: { user_uid: string; name?: string; user_name?: string; avatar_url?: string }[];
}

export interface UnifiedSearchParams {
  q?: string;
  tab?: SearchTab;
  sort_by?: SearchSortBy;
  language_id?: number;
  category_id?: number;
  state_id?: number;
  district_id?: number;
  city_id?: number;
  start_date?: string;
  end_date?: string;
  include_ads?: boolean;
  platform?: 'android' | 'ios' | 'web';
  limit?: number;
  offset?: number;
}

export interface UnifiedSearchResponse {
  counts?: Partial<Record<SearchTab, number>>;
  sections?: {
    news?: NewsArticle[];
    posts?: any[];
    shorts?: any[];
    users?: any[];
    hashtags?: Hashtag[];
  };
  items?: any[];
  total?: number;
  limit?: number;
  offset?: number;
  has_next?: boolean;
  ad_banner?: any;
}

const currentPlatform = (): 'android' | 'ios' | 'web' => {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'web') return 'web';
  return 'android';
};

// ─── Discovery & Search API ─────────────────────────────────────────────────

export const discoveryApi = {
  /**
   * GET /v1/search/explore (fallback: /discovery/explore)
   */
  getSearchExplore: async (params?: SearchExploreParams): Promise<SearchExploreResponse> => {
    const queryParams = {
      ...(params?.language_id ? { language_id: params.language_id } : {}),
      include_ads: params?.include_ads ?? true,
      platform: params?.platform ?? currentPlatform(),
    };
    try {
      return await request<SearchExploreResponse>({
        url: API_ROUTES.search.explore,
        method: 'GET',
        params: queryParams,
      });
    } catch {
      return await request<SearchExploreResponse>({
        url: API_ROUTES.discovery.explore,
        method: 'GET',
        params: queryParams,
      });
    }
  },

  /**
   * GET /v1/search/suggest
   */
  getSearchSuggest: async (
    q: string,
    languageId?: number,
    limit: number = 5
  ): Promise<SearchSuggestResponse> => {
    return await request<SearchSuggestResponse>({
      url: API_ROUTES.search.suggest,
      method: 'GET',
      params: {
        q,
        ...(languageId ? { language_id: languageId } : {}),
        limit,
      },
    });
  },

  /**
   * GET /v1/search
   */
  unifiedSearch: async (params: UnifiedSearchParams): Promise<UnifiedSearchResponse> => {
    return await request<UnifiedSearchResponse>({
      url: API_ROUTES.search.unified,
      method: 'GET',
      params: {
        ...params,
        include_ads: params.include_ads ?? true,
        platform: params.platform ?? currentPlatform(),
      },
    });
  },

  /**
   * GET /v1/search/history
   */
  getSearchHistory: async (limit: number = 15): Promise<{ id: number | string; query: string }[]> => {
    const res = await request<any>({
      url: API_ROUTES.search.history,
      method: 'GET',
      params: { limit },
    });
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.items)) return res.items;
    if (Array.isArray(res?.history)) return res.history;
    return [];
  },

  /**
   * DELETE /v1/search/history/{history_id}
   */
  deleteSearchHistoryItem: async (historyId: number | string): Promise<void> => {
    await request({
      url: API_ROUTES.search.deleteHistoryItem(historyId),
      method: 'DELETE',
    });
  },

  /**
   * DELETE /v1/search/history
   */
  clearSearchHistory: async (): Promise<void> => {
    await request({
      url: API_ROUTES.search.history,
      method: 'DELETE',
    });
  },

  /**
   * GET /discovery/home
   */
  getDiscoveryHome: async (
    limitOrParams: number | { language_id?: number; limit?: number } = 20
  ): Promise<DiscoveryHomeResponse> => {
    const params =
      typeof limitOrParams === 'number'
        ? { limit: limitOrParams }
        : { limit: limitOrParams.limit ?? 20, ...(limitOrParams.language_id ? { language_id: limitOrParams.language_id } : {}) };
    return await request<DiscoveryHomeResponse>({
      url: API_ROUTES.discovery.home,
      method: 'GET',
      params,
    });
  },

  /**
   * GET /content/search (legacy fallback)
   */
  search: async (query: string, limit: number = 20): Promise<any[]> => {
    const res = await request<any>({
      url: API_ROUTES.discovery.search,
      method: 'GET',
      params: { query, limit },
    });
    if (res && Array.isArray(res)) return res;
    if (res && Array.isArray(res.results)) return res.results;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && (Array.isArray(res.news) || Array.isArray(res.posts))) {
      return [...(res.news || []), ...(res.posts || [])];
    }
    return [];
  },

  /**
   * GET /discovery/category/{category_id}
   */
  getCategoryExplore: async (categoryId: number, cursor: string | null = null, limit: number = 20): Promise<any> => {
    return await request<any>({
      url: API_ROUTES.discovery.category(categoryId),
      method: 'GET',
      params: { cursor, limit },
    });
  },

  /**
   * GET /discovery/related
   */
  getRelatedContent: async (contentUid: string, contentType: 'news' | 'post' = 'news', limit: number = 5): Promise<any> => {
    return await request<any>({
      url: API_ROUTES.discovery.related,
      method: 'GET',
      params: { content_uid: contentUid, content_type: contentType, limit },
    });
  },

  /**
   * GET /discovery/trending
   */
  getTrending: async (
    limitOrParams: number | { language_id?: number; limit?: number } = 10
  ): Promise<NewsArticle[]> => {
    const params =
      typeof limitOrParams === 'number'
        ? { limit: limitOrParams }
        : { limit: limitOrParams.limit ?? 10, ...(limitOrParams.language_id ? { language_id: limitOrParams.language_id } : {}) };
    const res = await request<any>({
      url: API_ROUTES.discovery.trending,
      method: 'GET',
      params,
    });
    if (res && Array.isArray(res)) return res;
    if (res && Array.isArray(res.news)) return res.news;
    if (res && Array.isArray(res.articles)) return res.articles;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && Array.isArray(res.results)) return res.results;
    return [];
  },

  /**
   * GET /posts/hashtags/trending
   */
  getTrendingHashtags: async (limit: number = 10): Promise<Hashtag[]> => {
    const res = await request<any>({
      url: API_ROUTES.discovery.trendingHashtags,
      method: 'GET',
      params: { limit },
    });
    return res?.hashtags || [];
  },

  /**
   * GET /posts/hashtags/suggestions
   */
  getHashtagSuggestions: async (query: string, limit: number = 10): Promise<Hashtag[]> => {
    const res = await request<any>({
      url: API_ROUTES.discovery.hashtagSuggestions,
      method: 'GET',
      params: { query, limit },
    });
    return res?.hashtags || [];
  },

  /**
   * GET /posts/hashtag/{name}/posts
   */
  getPostsByHashtag: async (hashtagName: string, limit: number = 20, offset: number = 0): Promise<any> => {
    return await request<any>({
      url: API_ROUTES.discovery.byHashtag(hashtagName),
      method: 'GET',
      params: { limit, offset },
    });
  },
};
