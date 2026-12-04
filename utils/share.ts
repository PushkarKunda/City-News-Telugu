// utils/share.ts
//
// Clean-room sharing helpers for City News Telugu. The message format follows
// the pattern readers expect from vernacular news apps: headline, a short
// excerpt, the public story link, and a small app attribution line. No
// third-party app code, assets or branding are reused.

export type ShareContentType = 'news' | 'post';
export type SharePlatform =
  | 'whatsapp'
  | 'facebook'
  | 'telegram'
  | 'copy'
  | 'native'
  | 'image';

export const SHARE_BRAND = 'City News Telugu';
export const SHARE_SITE =
  (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://hypernews-production.up.railway.app').replace(/\/+$/, '');

/** Public web link for a story, used everywhere a share can leave the app. */
export function buildShareUrl(contentType: ShareContentType, contentId: string): string {
  const section = contentType === 'post' ? 'posts' : 'news';
  return `${SHARE_SITE}/${section}/${encodeURIComponent(contentId)}`;
}

/** Deep link that opens the installed app on the reader screen. */
export function buildAppDeepLink(contentType: ShareContentType, contentId: string): string {
  const type = contentType === 'post' ? '?type=post' : '';
  return `hyperlocalnews://news/${encodeURIComponent(contentId)}${type}`;
}

export interface ParsedShareDeepLink {
  pathname: '/news/[id]' | '/posts/[id]';
  params: { id: string; contentType?: 'post' };
}

/**
 * Parses an incoming universal link (https://citynewstelugu.com/news/<id>) or
 * custom-scheme deep link (hyperlocalnews://news/<id>) into an Expo Router target.
 */
export function parseShareDeepLink(rawUrl?: string | null): ParsedShareDeepLink | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    // Normalize custom schemes (hyperlocalnews://news/123 -> https://app.local/news/123)
    const normalized = trimmed.replace(
      /^(hyperlocalnews|com\.hypernews\.app|exp\+hyperlocal-news):\/\//i,
      'https://app.local/'
    );
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();

    const isKnownHost =
      host === 'app.local' ||
      host === 'hypernews-production.up.railway.app' ||
      host === 'citynewstelugu.com' ||
      host === 'www.citynewstelugu.com';
    if (!isKnownHost) return null;

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length < 2) return null;

    const section = segments[0].toLowerCase();
    const id = decodeURIComponent(segments[1]);
    if (!id) return null;

    const typeParam = parsed.searchParams.get('type')?.toLowerCase();
    if (section === 'posts' || section === 'post' || typeParam === 'post') {
      return {
        pathname: '/posts/[id]',
        params: { id },
      };
    }

    if (section === 'news' || section === 'v1') {
      return {
        pathname: '/news/[id]',
        params: { id },
      };
    }

    return null;
  } catch {
    return null;
  }
}

interface ShareMessageInput {
  title?: string | null;
  summary?: string | null;
  url: string;
}

/**
 * WhatsApp-friendly message. Kept close to the short-news style: the story
 * headline first, an optional one-paragraph excerpt, then the link and the
 * attribution line.
 */
export function buildShareMessage({ title, summary, url }: ShareMessageInput): string {
  const cleanTitle = title?.replace(/\s+/g, ' ').trim();
  const cleanSummary = summary?.replace(/\s+/g, ' ').trim();
  const excerpt =
    cleanSummary && cleanSummary !== cleanTitle
      ? cleanSummary.length > 160
        ? `${cleanSummary.slice(0, 157).trimEnd()}…`
        : cleanSummary
      : undefined;

  return [cleanTitle, excerpt, url, `Shared via ${SHARE_BRAND}`]
    .filter(Boolean)
    .join('\n\n');
}

export function whatsappShareUrl(message: string): string {
  return `whatsapp://send?text=${encodeURIComponent(message)}`;
}

/** Fallback that opens WhatsApp through the web when the app scheme is blocked. */
export function whatsappWebShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function facebookShareUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

export function telegramShareUrl(url: string, message: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(message)}`;
}

/** Compact counts in the same style as the rest of the app (1.2K, 3.4L). */
export function formatShareCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  if (count >= 10000000) return `${(count / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (count >= 100000) return `${(count / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(count));
}

const SHARE_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Short, neutral publication label used on generated share cards. */
export function formatShareDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()} ${SHARE_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Unique, filesystem-safe name for a captured story card. */
export function buildShareImageFileName(extension: 'jpg' | 'png' = 'jpg'): string {
  return `city-news-telugu-${Date.now()}.${extension}`;
}
