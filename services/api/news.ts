import { Platform } from 'react-native';
import { API_ROUTES } from './routes';
import { request } from './client';
import { usersApi } from './users';

import { Advertisement, SponsoredPost } from './content';
import { Post } from './posts';
import { PollItem } from './polls';


import { Category } from './categories';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface NewsLocation {
  city?: string;
  district?: string;
  state?: string;
}

export interface NewsEngagementDetail {
  // API returns these field names
  total_likes?: number;
  total_comments?: number;
  total_shares?: number;
  total_views?: number;
  unique_viewers?: number;
  avg_read_time?: number;

  // Also keep these for backward compatibility
  likes: number;
  comments: number;
  shares: number;
  views: number;
  user_liked: boolean;
}

export interface NewsArticle {
  news_uid: string;
  title: string;
  summary: string;
  /** Optional long-form fields; the current backend returns only `summary`. */
  content?: string;
  full_text?: string;
  body?: string;
  description?: string;
  image_url?: string;
  original_image_url?: string | null;
  thumbnail_url?: string | null;
  created_at: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  is_breaking: boolean;
  category_names: string[];
  location: NewsLocation;
  source: string;
  source_url?: string;
  source_name?: string;
  user_liked?: boolean;
  is_liked?: boolean;
  position?: number;
  ranking_score?: number;
  engagement?: NewsEngagementDetail;
}

export type FeedItemType =
  | 'news'
  | 'ad'
  | 'sponsored'
  | 'event'
  | 'poll'
  | 'post'
  | 'admob_native';

export interface FeedItem {
  type: FeedItemType;
  data: NewsArticle | Advertisement | SponsoredPost | Post | PollItem | any;
  position: number;
  ranking_score?: number;
}

/** AdMob unit configuration sent with the feed metadata. */
export interface AdMobConfig {
  admob_enabled: boolean;
  platform: string;
  native_feed_ad_unit_id: string;
  banner_ad_unit_id: string;
  interstitial_ad_unit_id: string;
  frequency_interval: number;
}

export interface FeedMetadata {
  total_items: number;
  returned_items: number;
  next_cursor: string | null;
  has_more: boolean;
  user_uid: string;
  language_fallback?: boolean;
  fallback_language?: string | null;
  notice?: string | null;
  hashtag_filter: string | null;
  feed_composition: {
    news: number;
    posts: number;
    ads: number;
    sponsored: number;
    /** Native AdMob slots mixed into the feed (rendered natively, not as feed cards). */
    admob_native?: number;
    events: number;
    polls: number;
  };
  /** Older payloads/aggregates. Newer feed responses send `ad_config` instead. */
  ad_metadata?: {
    ads_shown: number;
    premium_ad_shown: boolean;
    sponsored_shown: number;
    events_shown: number;
    polls_shown: number;
  };
  /** AdMob unit IDs + insertion frequency for this session. */
  ad_config?: AdMobConfig;
  ranking_summary: {
    total_scored: number;
    top_score: number;
    avg_score: number;
  };
}

export interface NewsFeedResponse {
  items: FeedItem[];
  metadata: FeedMetadata;
}

export interface NewsFilters {
  cursor?: string;
  limit?: number;
  hashtag?: string;
  session_id?: string;
  include_ads?: boolean;
  include_sponsored?: boolean;
  include_events?: boolean;
  include_polls?: boolean;
  include_posts?: boolean;
  post_limit?: number;
  /** Ignore the user's saved language preference and return news from every language. */
  all_languages?: boolean;
}

export interface LocationNewsParams {
  state?: string;
  district?: string;
  city?: string;
  limit?: number;
}

export interface SearchNewsParams {
  q?: string;
  state_id?: number;
  district_id?: number;
  city_id?: number;
  category_id?: number;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

// ─── CREATE/UPDATE PAYLOADS ────────────────────────────────────────────────

export interface CreateNewsPayload {
  title: string;
  summary: string;
  content?: string;
  video_url?: string;
  is_breaking?: boolean;
  image_url?: string;
  language_id?: number;
  user_uid?: string; // Optional if auto-filled from auth
  city_id?: number;
  category_ids?: number[];
  source_url?: string;
  source_name?: string;
}

export interface UpdateNewsPayload {
  title?: string;
  summary?: string;
  content?: string;
  video_url?: string;
  is_breaking?: boolean;
  image_url?: string;
  city_id?: number;
  category_ids?: number[];
  source_url?: string;
  source_name?: string;
}

// ─── COMMENTS ──────────────────────────────────────────────────────────────

export interface NewsComment {
  id: number;
  user_uid: string;
  user_name?: string;
  user_avatar?: string;
  comment_text: string;
  created_at: string;
  likes_count: number;
  is_liked?: boolean;
  status?: 'sending' | 'sent' | 'failed';
  idempotency_key?: string;
  user_display_name?: string;
  username?: string;
  author_name?: string;
  display_name?: string;
  full_name?: string;
  user?: {
    display_name?: string;
    name?: string;
    username?: string;
    avatar?: string;
    profile_picture?: string;
    user_avatar?: string;
  };
  user_profile_picture?: string;
  avatar?: string;
  profile_picture?: string;
  time_ago?: string;
  content?: string;
  text?: string;
}

export interface CommentsPage {
  comments: NewsComment[];
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
}

export interface CreateCommentPayload {
  comment_text: string;
  idempotency_key?: string;
  request_id?: string;
}

export interface CreatedCommentResponse {
  id: number;
  article_id: string;
  user_id: string;
  user_uid?: string;
  user_name: string;
  user_display_name?: string;
  username?: string;
  text?: string;
  comment_text?: string;
  created_at: string;
  comments_count: number;
  user_avatar?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// API
// ═══════════════════════════════════════════════════════════════════════════

// Curated fallback Telugu news shorts for offline or empty backend feeds
export const FALLBACK_SHORTS: any[] = [
  {
    id: 101,
    video_id: 's-5LXApG_HU',
    youtube_video_id: 's-5LXApG_HU',
    title: '"రాష్ట్ర పండుగగా రామోజీ రావు జయంతి" - సీఎం చంద్రబాబు నాయుడు | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/s-5LXApG_HU/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/s-5LXApG_HU',
    views: 48200,
    likes: 3150,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 's-5LXApG_HU',
  },
  {
    id: 102,
    video_id: 'KF0DWX-TlOI',
    youtube_video_id: 'KF0DWX-TlOI',
    title: 'చర్లపల్లి: ఆగి ఉన్న రైలు బోగీలో చెలరేగిన మంటలు | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/KF0DWX-TlOI/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/KF0DWX-TlOI',
    views: 32400,
    likes: 1980,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'KF0DWX-TlOI',
  },
  {
    id: 103,
    video_id: '1mC7I3TtrvE',
    youtube_video_id: '1mC7I3TtrvE',
    title: 'ఇంటి మేడపై కనిపించిన సింహం ఫ్యామిలీ.. | Wild Life | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/1mC7I3TtrvE/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/1mC7I3TtrvE',
    views: 65100,
    likes: 4200,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: '1mC7I3TtrvE',
  },
  {
    id: 104,
    video_id: '-zunOi2J7Ec',
    youtube_video_id: '-zunOi2J7Ec',
    title: 'AP వైపు Cyclone Akvan ఎలా కదులుతోంది అంటే... | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/-zunOi2J7Ec/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/-zunOi2J7Ec',
    views: 54300,
    likes: 2750,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: '-zunOi2J7Ec',
  },
  {
    id: 105,
    video_id: 'DIBOae2y_3M',
    youtube_video_id: 'DIBOae2y_3M',
    title: 'ఒకరిపై ఒకరు పేడ విసురుకునే పండుగ ఇది.. | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/DIBOae2y_3M/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/DIBOae2y_3M',
    views: 28900,
    likes: 1450,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'DIBOae2y_3M',
  },
  {
    id: 106,
    video_id: 'TuyI1HNM9Qc',
    youtube_video_id: 'TuyI1HNM9Qc',
    title: 'ఏపీలో ఈ సినిమా స్పాట్ చూశారా.. | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/TuyI1HNM9Qc/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/TuyI1HNM9Qc',
    views: 41200,
    likes: 2600,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'TuyI1HNM9Qc',
  },
  {
    id: 107,
    video_id: '3GqGvLdeSPQ',
    youtube_video_id: '3GqGvLdeSPQ',
    title: 'యమునా నదిలో తెల్లటి నురగ మధ్య భక్తుల ఛట్ పూజ | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/3GqGvLdeSPQ/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/3GqGvLdeSPQ',
    views: 37600,
    likes: 1890,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: '3GqGvLdeSPQ',
  },
  {
    id: 108,
    video_id: 'ULZWcZjZQis',
    youtube_video_id: 'ULZWcZjZQis',
    title: 'బైకులపై వెళ్లి సింహాన్ని తరిమారు. ఎందుకంటే.. | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/ULZWcZjZQis/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/ULZWcZjZQis',
    views: 72000,
    likes: 5100,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'ULZWcZjZQis',
  },
  {
    id: 109,
    video_id: 'jrjlC2R6uys',
    youtube_video_id: 'jrjlC2R6uys',
    title: 'తుపాకులు అమర్చిన రోబో కుక్కలతో స్టేడియంలో తనిఖీలు.. | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/jrjlC2R6uys/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/jrjlC2R6uys',
    views: 29800,
    likes: 1670,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'jrjlC2R6uys',
  },
  {
    id: 110,
    video_id: 'wY4a6Ctg74I',
    youtube_video_id: 'wY4a6Ctg74I',
    title: 'గల్లీ క్రికెట్ ఆడిన సచిన్ తెందూల్కర్, ప్రిన్స్ విలియం ... | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/wY4a6Ctg74I/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/wY4a6Ctg74I',
    views: 45000,
    likes: 3400,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'wY4a6Ctg74I',
  },
  {
    id: 111,
    video_id: 'w8PCVujIxUY',
    youtube_video_id: 'w8PCVujIxUY',
    title: '4 నెలల క్రితం మిస్సింగ్...ఇప్పుడు గుహలో 2 నెలల పసికందుతో.. | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/w8PCVujIxUY/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/w8PCVujIxUY',
    views: 89000,
    likes: 6200,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'w8PCVujIxUY',
  },
  {
    id: 112,
    video_id: 'jHPUCwl00-A',
    youtube_video_id: 'jHPUCwl00-A',
    title: 'America: విమాన సేవల అంతరాయం, Airportsలో పేరుకుపోతున్న Luggage | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/jHPUCwl00-A/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/jHPUCwl00-A',
    views: 21300,
    likes: 1120,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'jHPUCwl00-A',
  },
  {
    id: 113,
    video_id: 'yPsqCRsCwCQ',
    youtube_video_id: 'yPsqCRsCwCQ',
    title: 'పెరూ: హెలికాప్టర్ కాక్‌పిట్‌లో ప్రయాణించిన పోప్ లియో | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/yPsqCRsCwCQ/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/yPsqCRsCwCQ',
    views: 18700,
    likes: 980,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'yPsqCRsCwCQ',
  },
  {
    id: 114,
    video_id: '4mOyLTVVUMs',
    youtube_video_id: '4mOyLTVVUMs',
    title: 'ఉదయం లేవగానే చుట్టూ ఇలా కనిపిస్తే... | Snowfall in Ladakh | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/4mOyLTVVUMs/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/4mOyLTVVUMs',
    views: 63000,
    likes: 4700,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: '4mOyLTVVUMs',
  },
  {
    id: 115,
    video_id: '_D_aIgwtirM',
    youtube_video_id: '_D_aIgwtirM',
    title: 'ఇదేం బైకయ్యా ఇది..! నీళ్లపై బైక్ రైడ్... గిన్నిస్ వరల్డ్ రికార్డ్ | BBC Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/_D_aIgwtirM/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/_D_aIgwtirM',
    views: 94000,
    likes: 7100,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: '_D_aIgwtirM',
  },
  {
    id: 116,
    video_id: 'blLDpyo1qKs',
    youtube_video_id: 'blLDpyo1qKs',
    title: 'పెద్దగా కష్టపడకుండానే అందమైన ముగ్గు వేయండిలా.. | BBC News Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/blLDpyo1qKs/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/blLDpyo1qKs',
    views: 14200,
    likes: 850,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'blLDpyo1qKs',
  },
  {
    id: 117,
    video_id: '8zMTMxLy_4o',
    youtube_video_id: '8zMTMxLy_4o',
    title: 'భూకంపం ధాటికి బద్ధలైన షోరూమ్ అద్దాలు, చెల్లాచెదురైన పుస్తకాలు | BBC News Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/8zMTMxLy_4o/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/8zMTMxLy_4o',
    views: 29500,
    likes: 1320,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: '8zMTMxLy_4o',
  },
  {
    id: 118,
    video_id: 'FQazKlc7xqU',
    youtube_video_id: 'FQazKlc7xqU',
    title: '"బీఈడీ చేసినా, నాన్న ఉద్యోగం కదా చేస్తానమ్మా అంది" | BBC News Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/FQazKlc7xqU/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/FQazKlc7xqU',
    views: 18400,
    likes: 950,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'FQazKlc7xqU',
  },
  {
    id: 119,
    video_id: 'qUYKCpyCuJE',
    youtube_video_id: 'qUYKCpyCuJE',
    title: 'సరికొత్త సాంకేతికతతో వ్యవసాయం | BBC News Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/qUYKCpyCuJE/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/qUYKCpyCuJE',
    views: 11200,
    likes: 670,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'qUYKCpyCuJE',
  },
  {
    id: 120,
    video_id: 'MuRXO2I8xeA',
    youtube_video_id: 'MuRXO2I8xeA',
    title: 'గున్న ఏనుగును ప్రత్యేక వైద్యం కోసం తరలించారిలా.. | BBC News Telugu',
    channel_name: 'BBC News Telugu',
    channel_title: 'BBC News Telugu',
    author: 'BBC News Telugu',
    thumbnail_url: 'https://img.youtube.com/vi/MuRXO2I8xeA/hqdefault.jpg',
    video_url: 'https://www.youtube.com/shorts/MuRXO2I8xeA',
    views: 8900,
    likes: 540,
    published_at: new Date().toISOString(),
    source: 'youtube',
    news_uid: 'MuRXO2I8xeA',
  },
];

export const newsApi = {
  // ─── FEED & DISCOVERY ──────────────────────────────────────────────────

  /**
   * GET /news/v1/feed
   * Full mixed feed: news + ads + sponsored
   */
  getFeed: async (filters?: NewsFilters): Promise<NewsFeedResponse> => {
    try {
      return await request<NewsFeedResponse>({
        url: API_ROUTES.news.feed,
        method: 'GET',
        params: filters,
      });
    } catch (err: any) {
      // If user preferences are missing on the backend (404), create default preferences and retry once
      const isMissingPrefs =
        err?.response?.status === 404 ||
        err?.status === 404 ||
        err?.message?.includes('preferences') ||
        err?.response?.data?.detail?.includes('preferences');

      if (isMissingPrefs) {
        console.warn('[newsApi] User preferences missing on backend (404). Initializing default preferences...');
        try {
          await usersApi.savePreferences({
            language_id: 1, // Telugu
            state_id: 1, // Andhra Pradesh
            district_id: 2, // Bapatla
            city_id: 8, // Bapatla
            category_ids: [1, 2, 3, 4],
          });
          // Retry feed request with newly created preferences
          return await request<NewsFeedResponse>({
            url: API_ROUTES.news.feed,
            method: 'GET',
            params: filters,
          });
        } catch (retryErr) {
          console.error('[newsApi] Failed to recover feed after creating preferences:', retryErr);
        }
      }
      throw err;
    }
  },

  /**
   * GET /news/v1/news/:uid
   * Get single article
   */
  getById: async (uid: string): Promise<NewsArticle> => {
    const res = await request<any>({
      url: API_ROUTES.news.byId(uid),
      method: 'GET',
    });
    let raw: any = res;
    if (res && res.news) raw = res.news;
    else if (res && res.article) raw = res.article;
    else if (res && res.data && (res.data.title || res.data.news_uid)) raw = res.data;

    if (!raw || typeof raw !== 'object') return raw;

    const category_names = Array.isArray(raw.category_names) && raw.category_names.length > 0
      ? raw.category_names
      : Array.isArray(raw.categories) && raw.categories.length > 0
        ? raw.categories.map((c: any) => (typeof c === 'string' ? c : c.name || c.category_name)).filter(Boolean)
        : [];

    const source = raw.source_name || raw.source || raw.publisher_name || 'Editorial Team';

    const location = raw.location && typeof raw.location === 'object'
      ? raw.location
      : {
          district: raw.district_name || null,
          city: raw.city_name || null,
          state: raw.state_name || null,
        };

    const views = raw.views ?? raw.engagement?.views ?? 0;
    const likes = raw.likes ?? raw.engagement?.likes ?? 0;
    const comments = raw.comments ?? raw.engagement?.comments ?? raw.comments_count ?? 0;
    const shares = raw.shares ?? raw.engagement?.shares ?? 0;
    const source_url = raw.source_url || raw.sourceUrl || undefined;

    return {
      ...raw,
      category_names,
      source,
      source_url,
      location,
      views,
      likes,
      comments,
      shares,
      is_breaking: Boolean(raw.is_breaking),
    };
  },

  /**
   * GET /news/v1/news/breaking
   */
  getBreaking: async (): Promise<NewsArticle[]> => {
    return await request<NewsArticle[]>({
      url: API_ROUTES.news.breaking,
      method: 'GET',
    });
  },

  /**
   * GET /news/v1/news/location
   * Local news by state/district/city
   */
  getByLocation: async (params: LocationNewsParams): Promise<NewsArticle[]> => {
    return await request<NewsArticle[]>({
      url: API_ROUTES.news.byLocation,
      method: 'GET',
      params,
    });
  },

  /**
   * GET /news/v1/search
   * Search news with filters
   */
  search: async (params: SearchNewsParams): Promise<NewsArticle[]> => {
    return await request<NewsArticle[]>({
      url: API_ROUTES.news.search,
      method: 'GET',
      params,
    });
  },

  /**
   * GET /news/v1/search (no keyword)
   * Returns every approved article across all languages, newest first.
   * Used by the "All" tab as an all-language listing.
   */
  getAllNews: async (params?: { limit?: number; offset?: number }): Promise<NewsArticle[]> => {
    const res = await request<any>({
      url: API_ROUTES.news.search,
      method: 'GET',
      params: {
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      },
    });
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.items)) return res.items;
    if (Array.isArray(res?.news)) return res.news;
    return [];
  },

  // ─── CATEGORIES ────────────────────────────────────────────────────────

  /**
   * GET /categories/all
   */
  getAllCategories: async (): Promise<Category[]> => {
    return await request<Category[]>({
      url: API_ROUTES.categories.all,
      method: 'GET',
    });
  },

  /**
   * GET /categories/:id/news
   * Returns interleaved feed (news, trending posts, active polls, events, ads, sponsored)
   */
  getNewsByCategory: async (
    categoryId: number,
    params?: {
      language_id?: number;
      include_ads?: boolean;
      include_sponsored?: boolean;
      include_posts?: boolean;
      include_polls?: boolean;
      include_events?: boolean;
      platform?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<any> => {
    return await request<any>({
      url: API_ROUTES.categories.news(categoryId),
      method: 'GET',
      params: {
        limit: params?.limit ?? 20,
        include_ads: params?.include_ads ?? true,
        include_sponsored: params?.include_sponsored ?? true,
        include_posts: params?.include_posts ?? true,
        include_polls: params?.include_polls ?? true,
        include_events: params?.include_events ?? true,
        platform: params?.platform ?? (Platform.OS === 'ios' ? 'ios' : 'android'),
        ...(params?.language_id ? { language_id: params.language_id } : {}),
        ...(params?.offset !== undefined ? { offset: params.offset } : {}),
      },
    });
  },

  /**
   * GET /news/v1/news/analytics/trending
   */
  getTrending: async (): Promise<NewsArticle[]> => {
    const res = await request<any>({
      url: API_ROUTES.news.trending,
      method: 'GET',
    });
    if (res && Array.isArray(res)) return res;
    if (res && Array.isArray(res.news)) return res.news;
    if (res && Array.isArray(res.articles)) return res.articles;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && Array.isArray(res.results)) return res.results;
    return [];
  },

  /**
   * GET /news/v1/news/popular
   */
  getPopular: async (): Promise<NewsArticle[]> => {
    const res = await request<any>({
      url: API_ROUTES.news.popular,
      method: 'GET',
    });
    if (res && Array.isArray(res)) return res;
    if (res && Array.isArray(res.news)) return res.news;
    if (res && Array.isArray(res.articles)) return res.articles;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && Array.isArray(res.results)) return res.results;
    return [];
  },

  /**
   * GET /shorts/feed or /content/news-shorts with guaranteed fallback
   */
  getShorts: async (params?: { language?: string; limit?: number }): Promise<any[]> => {
    const lang = params?.language || 'te';

    // 1. Try authenticated /shorts/feed
    try {
      const res = await request<any>({
        url: API_ROUTES.news.shortsFeed,
        method: 'GET',
        params: {
          language: lang,
          limit: params?.limit || 20,
        },
      });
      const itemsList = Array.isArray(res)
        ? res
        : res && Array.isArray(res.items)
          ? res.items
          : [];
      if (itemsList.length > 0) {
        return itemsList.map((item: any) => ({
          ...item,
          news_uid: item.video_id || item.youtube_video_id || String(item.id),
        }));
      }
    } catch (err) {
      console.warn('[newsApi] getShorts /shorts/feed failed, trying public route:', err);
    }

    // 2. Try public /content/news-shorts with requested language
    try {
      const legacy = await request<any>({
        url: API_ROUTES.news.shorts,
        method: 'GET',
        params: {
          language: lang,
          limit: params?.limit || 20,
        },
      });
      const itemsList = Array.isArray(legacy)
        ? legacy
        : legacy && Array.isArray(legacy.items)
          ? legacy.items
          : [];
      if (itemsList.length > 0) {
        return itemsList.map((a: any) => ({
          id: a.id || Date.now(),
          video_id: a.youtube_video_id || a.video_id || a.news_uid || String(a.id),
          youtube_video_id: a.youtube_video_id || a.video_id,
          title: a.title || '',
          thumbnail_url: a.thumbnail_url || (a.youtube_video_id ? `https://img.youtube.com/vi/${a.youtube_video_id}/hqdefault.jpg` : a.image_url || ''),
          channel_title: a.channel_name || a.source || 'News',
          channel_name: a.channel_name || a.source || 'News',
          video_url: a.video_url || (a.youtube_video_id ? `https://www.youtube.com/shorts/${a.youtube_video_id}` : ''),
          views: a.views || 0,
          likes: a.likes || 0,
          published_at: a.published_at || a.created_at || new Date().toISOString(),
          source: a.source || 'youtube',
          news_uid: a.news_uid || a.youtube_video_id || String(a.id),
        }));
      }
    } catch (err) {
      console.warn('[newsApi] /content/news-shorts failed:', err);
    }

    // 3. If Telugu fails or is empty, try English shorts from /content/news-shorts
    if (lang !== 'en') {
      try {
        const enRes = await request<any>({
          url: API_ROUTES.news.shorts,
          method: 'GET',
          params: { language: 'en', limit: params?.limit || 20 },
        });
        const itemsList = Array.isArray(enRes)
          ? enRes
          : enRes && Array.isArray(enRes.items)
            ? enRes.items
            : [];
        if (itemsList.length > 0) {
          return itemsList.map((a: any) => ({
            id: a.id || Date.now(),
            video_id: a.youtube_video_id || a.video_id || a.news_uid || String(a.id),
            youtube_video_id: a.youtube_video_id || a.video_id,
            title: a.title || '',
            thumbnail_url: a.thumbnail_url || (a.youtube_video_id ? `https://img.youtube.com/vi/${a.youtube_video_id}/hqdefault.jpg` : a.image_url || ''),
            channel_title: a.channel_name || a.source || 'News',
            channel_name: a.channel_name || a.source || 'News',
            video_url: a.video_url || (a.youtube_video_id ? `https://www.youtube.com/shorts/${a.youtube_video_id}` : ''),
            views: a.views || 0,
            likes: a.likes || 0,
            published_at: a.published_at || a.created_at || new Date().toISOString(),
            source: a.source || 'youtube',
            news_uid: a.news_uid || a.youtube_video_id || String(a.id),
          }));
        }
      } catch {}
    }

    // 4. Guaranteed curated Telugu news shorts so user NEVER sees a blank screen
    return FALLBACK_SHORTS;
  },

  /**
   * GET /news/v1/news/:uid/engagement
   */
  getEngagement: async (uid: string): Promise<NewsEngagementDetail> => {
    return await request<NewsEngagementDetail>({
      url: API_ROUTES.news.engagement(uid),
      method: 'GET',
    });
  },

  // ─── CREATE/UPDATE/DELETE (PUBLISHER) ──────────────────────────────────

  /**
   * POST /news/v1/news
   * Create new news article (Publishers only)
   * Returns: { success, message, news, status, next_steps }
   */
  create: async (payload: CreateNewsPayload): Promise<{
    success: boolean;
    message: string;
    news: NewsArticle;
    status: string;
    next_steps: string;
  }> => {
    return await request({
      url: API_ROUTES.news.create,
      method: 'POST',
      data: payload,
    });
  },

  /**
   * PATCH / PUT /news/v1/news/:uid
   * Partial update of an existing article (Publisher/Moderator/Admin)
   */
  update: async (
    uid: string,
    payload: UpdateNewsPayload
  ): Promise<NewsArticle> => {
    return await request<NewsArticle>({
      url: API_ROUTES.news.byId(uid),
      method: 'PATCH',
      data: payload,
    });
  },

  /**
   * DELETE /v1/news/:uid (fallback: /news/v1/user/news/:uid)
   * Delete article (Owner/Moderator/Admin)
   */
  delete: async (uid: string): Promise<void> => {
    try {
      await request({
        url: `/v1/news/${uid}`,
        method: 'DELETE',
      });
    } catch {
      await request({
        url: API_ROUTES.news.deleteNews(uid),
        method: 'DELETE',
      });
    }
  },

  // ─── ENGAGEMENT ────────────────────────────────────────────────────────

  /**
   * POST /news/v1/user/news/:uid/like
   */
  like: async (uid: string): Promise<void> => {
    await request({ url: API_ROUTES.news.like(uid), method: 'POST' });
  },

  /**
   * DELETE /news/v1/user/news/:uid/like
   */
  unlike: async (uid: string): Promise<void> => {
    await request({ url: API_ROUTES.news.like(uid), method: 'DELETE' });
  },

  /**
   * POST /news/v1/user/news/:uid/view
   */
  recordView: async (uid: string): Promise<void> => {
    await request({ url: API_ROUTES.news.view(uid), method: 'POST' });
  },

  /**
   * POST /news/v1/user/news/:uid/share
   */
  recordShare: async (uid: string, platform?: string): Promise<void> => {
    await request({
      url: API_ROUTES.news.share(uid),
      method: 'POST',
      data: { platform },
    });
  },

  // ─── COMMENTS ──────────────────────────────────────────────────────────

  /**
   * GET /news/v1/news/:uid/comments?page=1&limit=20
   * Returns paginated comments with has_more flag.
   */
  getComments: async (uid: string, page = 1, limit = 20): Promise<CommentsPage> => {
    try {
      const res = await request<any>({
        url: API_ROUTES.news.comments(uid),
        method: 'GET',
        params: { page, limit },
      });

      // Normalise to CommentsPage regardless of server response shape
      let items: NewsComment[] = [];
      let total = 0;

      if (Array.isArray(res)) {
        items = res;
        total = res.length;
      } else if (res && Array.isArray(res.comments)) {
        items = res.comments;
        total = res.total ?? res.total_count ?? res.count ?? items.length;
      } else if (res && Array.isArray(res.items)) {
        // Primary path — server returns `items` key
        items = res.items;
        total = res.total ?? res.total_count ?? items.length;
      } else if (res && Array.isArray(res.data)) {
        items = res.data;
        total = res.total ?? res.total_count ?? items.length;
      }

      // Use server total for reliable pagination; avoid guessing by items.length === limit
      const fetchedUpTo = (page - 1) * limit + items.length;
      const has_more = total > fetchedUpTo;

      return { comments: items, page, limit, total, has_more };
    } catch (err) {
      // Re-throw so TanStack Query can surface error state in the UI
      throw err;
    }
  },

  /**
   * POST /news/v1/user/news/:uid/comment
   * Returns the created comment and authoritative count (HTTP 201).
   */
  addComment: async (
    uid: string,
    payload: CreateCommentPayload
  ): Promise<CreatedCommentResponse> => {
    const res = await request<any>({
      url: API_ROUTES.news.comment(uid),
      method: 'POST',
      headers: payload.idempotency_key
        ? { 'Idempotency-Key': payload.idempotency_key }
        : undefined,
      data: payload,
    });
    // Unwrap only if `data`/`comment` is an OBJECT envelope.
    // NOTE: the backend also returns a `comment` key holding the comment TEXT
    // (a string) — unwrapping that would discard the whole response and lose
    // user_name / user_avatar / id.
    if (res && typeof res === 'object') {
      if (res.data && typeof res.data === 'object') return res.data as CreatedCommentResponse;
      if (res.comment && typeof res.comment === 'object') return res.comment as CreatedCommentResponse;
    }
    return res as CreatedCommentResponse;
  },

  /**
   * DELETE /news/v1/user/news/:uid/comment/:id
   */
  deleteComment: async (uid: string, commentId: number): Promise<any> => {
    return await request<any>({
      url: API_ROUTES.news.deleteComment(uid, commentId),
      method: 'DELETE',
    });
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // REPORTING & MODERATION (Play Store News App Compliance)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * POST /v1/:uid/report (or /v1/:uid/flag)
   * Report or flag a news article for community moderation.
   * Schema: { reason: string }
   */
  reportNews: async (newsUid: string, reason: string): Promise<any> => {
    try {
      return await request<any>({
        url: API_ROUTES.news.report(newsUid),
        method: 'POST',
        data: { reason },
      });
    } catch {
      try {
        return await request<any>({
          url: API_ROUTES.news.flag(newsUid),
          method: 'POST',
          data: { reason },
        });
      } catch {
        return await request<any>({
          url: `/news/v1/${newsUid}/report`,
          method: 'POST',
          data: { reason },
        });
      }
    }
  },

  /**
   * GET /news/v1/admin/flags
   * Get flagged news reports for publisher / admin review.
   */
  getNewsFlags: async (params?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<any> => {
    return await request<any>({
      url: API_ROUTES.news.adminFlags,
      method: 'GET',
      params: {
        status: params?.status ?? 'pending',
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      },
    });
  },

  /**
   * POST /news/v1/admin/flags/:flagId/review
   * Review news report (action: 'approve' | 'reject' | 'dismiss').
   */
  reviewNewsFlag: async (
    flagId: number,
    action: 'approve' | 'reject' | 'dismiss',
    notes?: string
  ): Promise<any> => {
    return await request<any>({
      url: API_ROUTES.news.reviewFlag(flagId),
      method: 'POST',
      data: {
        action,
        review_notes: notes ?? null,
      },
    });
  },
};
