import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Pressable,
  Animated,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { haptics } from '@/utils/haptics';
import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { Icon } from '@/components/ui/icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppAlert } from '@/components/AppAlert';
import { ShareSheet } from '@/components/ShareSheet';
import { ReportContentModal } from '@/components/ReportContentModal';
import { makeReportKey, useReportedContentStore } from '@/store/reportedContentStore';
import {
  NewsArticle,
  FeedItem,
} from '@/services/api/news';
import { Advertisement, SponsoredPost } from '@/services/api/content';
import { useTheme } from '@/hooks/useTheme';
import {
  useLike,
  useUnlike,
  useRecordShare,
  useAddBookmark,
  useRemoveBookmark,
} from '@/hooks/useEngagement';
import { useLikePost, useSharePost } from '@/hooks/usePosts';
import { useShallow } from 'zustand/react/shallow';
import { getArticleTimestamp, formatDate } from '@/utils/formatters';
import { useRecordView } from '@/hooks/useNews';
import { useReaderFontStore } from '@/store/readerFontStore';
import { useCommentCountStore } from '@/store/commentCountStore';
import { useRelativeTime } from '@/hooks/useRelativeTime';
import { PollCard } from './PollCard';
import { SwipeHint } from './SwipeHint';
import BrandWatermark from './BrandWatermark';
import { TELUGU_FONT_STACK } from '@/constants/Typography';
import { buildShareUrl, type SharePlatform } from '@/utils/share';
import {
  articleFromNews,
  useReadingLibraryStore,
} from '@/store/readingLibraryStore';
import { isValidWebUrl } from '@/utils/validators';
import {
  resolveArticleImageUrl,
  resolveAdImageUrl,
  resolveSponsoredImageUrl,
  getCategoryFallbackImage,
  CURATED_FALLBACK_IMAGES,
  isInvalidOrMockImageUrl,
  BREAKING_NEWS_FALLBACK_ASSET,
} from '@/utils/imageResolver';

// ═══════════════════════════════════════════════════════════════════════════
// PROPS
// ═══════════════════════════════════════════════════════════════════════════

interface ImmersiveFeedCardProps {
  item: FeedItem;
  containerHeight: number;
  bookmarkedNewsUids?: Set<string>;
  isBookmarked?: boolean;
  isActive?: boolean;
  onOpenComments?: (uid: string) => void;
  onOpenArticle?: (uid: string, type: 'news' | 'post') => void;
  onToggleUI?: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// AD CARD
// ═══════════════════════════════════════════════════════════════════════════

const AdCard = React.memo(
  ({
    item,
    containerHeight,
    colors,
    isDark,
  }: {
    item: Advertisement;
    containerHeight: number;
    colors: any;
    isDark: boolean;
  }) => {
    const handleAdClick = () => {
      if (item.redirect_url) {
        WebBrowser.openBrowserAsync(item.redirect_url, {
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        });
      }
    };

    const resolvedAdImg = resolveAdImageUrl(item.image_url);
    const [adImg, setAdImg] = useState(resolvedAdImg);
    useEffect(() => {
      setAdImg(resolvedAdImg);
    }, [resolvedAdImg]);

    return (
      <TouchableOpacity
        style={[styles.cardContainer, { height: containerHeight }]}
        activeOpacity={0.95}
        delayPressIn={80}
        onPress={handleAdClick}
      >
        <Image
          source={{ uri: adImg, headers: { Accept: 'image/webp,image/*;q=0.8' } }}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          transition={200}
          cachePolicy="disk"
          onError={() => setAdImg(adImg === resolvedAdImg && item.original_image_url && item.original_image_url !== adImg
            ? item.original_image_url : CURATED_FALLBACK_IMAGES.ad_fallback)}
        />

        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.9)']}
          style={styles.adGradient}
        >
          <View style={styles.adBadge}>
            <Text style={styles.adBadgeText}>AD</Text>
          </View>

          <Text style={styles.adTitle} numberOfLines={2}>
            {item.title}
          </Text>

          <TouchableOpacity
            style={[
              styles.adCtaButton,
              {
                backgroundColor:
                  item.priority === 'premium' ? '#F59E0B' : '#6366F1',
              },
            ]}
            onPress={handleAdClick}
            activeOpacity={0.85}
          >
            <Text style={styles.adCtaText}>{item.cta_text}</Text>
            <Icon name="arrow-forward" size={14} color="#fff" />
          </TouchableOpacity>
        </LinearGradient>
      </TouchableOpacity>
    );
  }
);

AdCard.displayName = 'AdCard';

// ═══════════════════════════════════════════════════════════════════════════
// SPONSORED CARD
// ═══════════════════════════════════════════════════════════════════════════

const SponsoredCard = React.memo(
  ({
    item,
    containerHeight,
    colors,
    isDark,
    onToggleUI,
  }: {
    item: SponsoredPost;
    containerHeight: number;
    colors: any;
    isDark: boolean;
    onToggleUI?: () => void;
  }) => {
    const handleSponsoredClick = () => {
      if (item.cta_url) {
        WebBrowser.openBrowserAsync(item.cta_url, {
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        });
      }
    };

    const resolvedSponsoredImg = resolveSponsoredImageUrl(item.image_url);
    const [sponsoredImg, setSponsoredImg] = useState(resolvedSponsoredImg);
    useEffect(() => {
      setSponsoredImg(resolvedSponsoredImg);
    }, [resolvedSponsoredImg]);

    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const isNarrow = screenWidth < 400;
    const isShortScreen = screenHeight < 700 || containerHeight < 700;
    const sidePadding = isNarrow ? 14 : 16;
    const imageHeight = Math.round(containerHeight * 0.45);

    return (
      <Pressable
        onPress={onToggleUI}
        accessible={false}
        style={[
          styles.cardContainer,
          { height: containerHeight, backgroundColor: colors.background },
        ]}
      >
        <TouchableOpacity
          style={[styles.imageContainer, { height: imageHeight }]}
          activeOpacity={0.95}
          delayPressIn={80}
          onPress={onToggleUI}
        >
          {Boolean(sponsoredImg) && (
            <Image
              source={{ uri: sponsoredImg, headers: { Accept: 'image/webp,image/*;q=0.8' } }}
              style={StyleSheet.absoluteFillObject}
              contentFit="cover"
              blurRadius={28}
              cachePolicy="disk"
            />
          )}
          <View
            style={[
              StyleSheet.absoluteFillObject,
              { backgroundColor: isDark ? 'rgba(15, 23, 42, 0.45)' : 'rgba(0, 0, 0, 0.25)' },
            ]}
          />
          <Image
            source={{ uri: sponsoredImg, headers: { Accept: 'image/webp,image/*;q=0.8' } }}
            style={styles.image}
            contentFit="contain"
            contentPosition="center"
            transition={200}
            cachePolicy="disk"
            onError={() => setSponsoredImg(sponsoredImg === resolvedSponsoredImg && item.original_image_url && item.original_image_url !== sponsoredImg
              ? item.original_image_url : CURATED_FALLBACK_IMAGES.sponsored_fallback)}
          />
          <View style={styles.sponsoredBadge}>
            <Icon name="campaign" size={12} color="#fff" />
            <Text style={styles.sponsoredBadgeText}>Sponsored</Text>
          </View>
        </TouchableOpacity>

        <View
          style={[
            styles.contentContainer,
            {
              backgroundColor: colors.background,
              paddingHorizontal: sidePadding,
              paddingTop: isShortScreen ? 12 : 16,
              paddingBottom: Math.max(insets.bottom, 10) + (isShortScreen ? 4 : 8),
            },
          ]}
        >
          <View style={styles.textWrapper}>
            <Text style={[styles.sponsorName, { color: colors.primary }]}>
              {item.sponsor_name || 'Sponsored'}
            </Text>
            <Text
              style={[styles.headline, { color: colors.text }]}
              numberOfLines={3}
            >
              {item.title}
            </Text>
            <Text
              style={[styles.summaryText, { color: colors.textSecondary }]}
              numberOfLines={5}
            >
              {item.content}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.sponsoredCtaButton,
              { backgroundColor: colors.primary },
            ]}
            onPress={handleSponsoredClick}
            activeOpacity={0.85}
          >
            <Text style={styles.sponsoredCtaText}>{item.cta_text}</Text>
            <Icon name="open-outline" size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      </Pressable>
    );
  }
);

SponsoredCard.displayName = 'SponsoredCard';

// ═══════════════════════════════════════════════════════════════════════════
// NEWS CARD
// ═══════════════════════════════════════════════════════════════════════════

const NewsCard = React.memo(
  ({
    item,
    itemType,
    containerHeight,
    isBookmarked,
    isActive = false,
    colors,
    isDark,
    commentCount: propCommentCount,
    onOpenComments,
    onOpenArticle,
    onToggleUI,
  }: {
    item: NewsArticle;
    itemType: 'news' | 'post';
    containerHeight: number;
    isBookmarked: boolean;
    isActive?: boolean;
    colors: any;
    isDark: boolean;
    commentCount?: number;
    onOpenComments?: (uid: string) => void;
    onOpenArticle?: (uid: string, type: 'news' | 'post') => void;
    onToggleUI?: () => void;
  }) => {
    const { AlertComponent } = useAppAlert();
    const {
      fontSizeLevel,
      headlineSize,
      bodySize,
      headlineLineHeight,
      bodyLineHeight,
      openModal,
    } = useReaderFontStore(
      useShallow((s) => ({
        fontSizeLevel: s.fontSizeLevel,
        headlineSize: s.headlineSize,
        bodySize: s.bodySize,
        headlineLineHeight: s.headlineLineHeight,
        bodyLineHeight: s.bodyLineHeight,
        openModal: s.openModal,
      }))
    );

    const router = useRouter();
    const contentUid = item.news_uid || (item as any).post_uid || (item as any).id || (item as any).uid;
    const hasWebPage = isValidWebUrl(item.source_url);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isReportOpen, setIsReportOpen] = useState(false);
    const isReported = useReportedContentStore((s) =>
      Boolean(contentUid && s.reportedByKey[makeReportKey(itemType, String(contentUid))])
    );
    // Measured heights let the summary use every line that fits between the
    // headline and the footer (where the published time is shown) instead of
    // stopping at a fixed 4-line clamp.
    const [textBlockHeight, setTextBlockHeight] = useState(0);
    const [headlineBlockHeight, setHeadlineBlockHeight] = useState(0);

    const { mutate: like } = useLike();
    const { mutate: unlike } = useUnlike();
    const { mutate: togglePostLike } = useLikePost();
    const { mutate: sharePostMutation } = useSharePost();
    const { mutate: addBookmark } = useAddBookmark();
    const { mutate: removeBookmark } = useRemoveBookmark();
    const { mutate: recordShare } = useRecordShare();
    const { mutate: recordView } = useRecordView();

    // Start from the server-provided state so a refresh does not make an
    // already-liked story appear unliked.
    const serverLiked = Boolean(
      (item as any).user_liked ??
      (item as any).is_liked ??
      item.engagement?.user_liked
    );
    const [liked, setLiked] = React.useState(serverLiked);
    const [, setLikeCount] = React.useState(item.likes ?? 0);
    const likeRequestRef = React.useRef(false);

    const serverViews = Number(
      (item as any).views_count ??
      (item as any).view_count ??
      item.engagement?.views ??
      item.engagement?.total_views ??
      item.views ??
      0
    ) || 0;
    const [viewCount, setViewCount] = React.useState(serverViews);

    React.useEffect(() => {
      if (likeRequestRef.current) return;
      setLiked(serverLiked);
      setLikeCount(item.likes ?? 0);
      setViewCount(serverViews);
    }, [serverLiked, item.likes, serverViews, contentUid]);

    // Micro-animation spring values
    const likeScale = useRef(new Animated.Value(1)).current;
    const bookmarkScale = useRef(new Animated.Value(1)).current;

    const triggerSpring = (anim: Animated.Value, peak = 1.35) => {
      Animated.sequence([
        Animated.spring(anim, { toValue: peak, speed: 50, bounciness: 12, useNativeDriver: false }),
        Animated.spring(anim, { toValue: 1, speed: 40, bounciness: 8, useNativeDriver: false }),
      ]).start();
    };

    const hasRecordedViewRef = React.useRef(false);

    React.useEffect(() => {
      // Record view only when the card is actively in view (lazy view recording)
      if (isActive && contentUid && itemType === 'news' && !hasRecordedViewRef.current) {
        hasRecordedViewRef.current = true;
        setViewCount((prev) => prev + 1);
        recordView(contentUid);
      }
    }, [isActive, contentUid, itemType, recordView]);

    const handleToggleLike = () => {
      if (!contentUid) return;
      if (likeRequestRef.current) return;
      likeRequestRef.current = true;
      haptics.press();
      const nextLiked = !liked;
      setLiked(nextLiked);
      setLikeCount((c) => (nextLiked ? c + 1 : Math.max(0, c - 1)));
      triggerSpring(likeScale, 1.4);

      if (itemType === 'post') {
        togglePostLike(contentUid, {
          onSuccess: () => { likeRequestRef.current = false; },
          onError: () => {
            likeRequestRef.current = false;
            setLiked(!nextLiked);
            setLikeCount((c) => (!nextLiked ? c + 1 : Math.max(0, c - 1)));
          },
        });
      } else {
        if (nextLiked) {
          like(contentUid, {
            onSuccess: () => { likeRequestRef.current = false; },
            onError: () => {
              likeRequestRef.current = false;
              setLiked(false);
              setLikeCount((c) => Math.max(0, c - 1));
            },
          });
        } else {
          unlike(contentUid, {
            onSuccess: () => { likeRequestRef.current = false; },
            onError: () => {
              likeRequestRef.current = false;
              setLiked(true);
              setLikeCount((c) => c + 1);
            },
          });
        }
      }
    };

    const handleToggleBookmark = () => {
      if (!contentUid) return;
      haptics.tap();
      triggerSpring(bookmarkScale, 1.35);
      if (isBookmarked) {
        removeBookmark({ contentUid, contentType: itemType });
      } else {
        addBookmark({ contentUid, contentType: itemType });
      }
    };

    const handleShareOpen = () => {
      if (!contentUid) return;
      setIsShareOpen(true);
    };

    const handleShared = (platform: SharePlatform) => {
      if (!contentUid) return;
      // "general" keeps existing analytics dashboards working for the system
      // share sheet; the new destinations are reported by name.
      const analyticsPlatform = platform === 'native' ? 'general' : platform;
      if (itemType === 'post') {
        sharePostMutation({ postUid: contentUid, platform: analyticsPlatform });
      } else {
        recordShare({ newsUid: contentUid, platform: analyticsPlatform });
      }
    };

    const categoryName = item.category_names?.[0] || (itemType === 'post' ? 'Community' : 'News');
    const displayTitle = item.title || (item as any).content || 'Community Post';
    const displaySummary = item.summary || ((item as any).content && (item as any).content !== displayTitle ? (item as any).content : '') || '';
    const imageCandidates = [
      item.image_url,
      (item as any).images?.[0]?.image_url,
      (item as any).imageUrl,
      item.thumbnail_url,
      item.original_image_url,
    ];
    const rawImage =
      imageCandidates.find((source) => !isInvalidOrMockImageUrl(source)) ||
      imageCandidates.find(Boolean);

    const resolvedImage = useMemo(() => {
      return resolveArticleImageUrl({
        imageUrl: rawImage,
        categoryNames: item.category_names,
        categoryName,
        title: displayTitle,
        isBreaking: item.is_breaking,
        itemType,
      });
    }, [rawImage, item.category_names, categoryName, displayTitle, item.is_breaking, itemType]);

    const [imgSrc, setImgSrc] = useState(resolvedImage);
    const [isErrorFallback, setIsErrorFallback] = useState(false);

    useEffect(() => {
      setImgSrc(resolvedImage);
      setIsErrorFallback(false);
    }, [resolvedImage]);

    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();

    const isUnder360 = screenWidth < 360;
    const isNarrow = screenWidth < 400;
    const isShortScreen = screenHeight < 700 || containerHeight < 700;
    const sidePadding = isNarrow ? 14 : 16;

    // Image portion occupies exactly 45% of the news card
    const imageHeight = Math.round(containerHeight * 0.45);

    // Telugu breathing room: tuned for compact vertical rhythm
    const adjustedHeadlineSize = isUnder360 ? Math.max(16, headlineSize - 2) : headlineSize;
    const adjustedHeadlineLineHeight = Math.max(
      headlineLineHeight,
      Math.round(adjustedHeadlineSize * (isUnder360 ? 1.42 : 1.48))
    );
    const headlineLines = isShortScreen ? 2 : (fontSizeLevel === 'xlarge' ? 2 : 3);

    const adjustedBodySize = isUnder360 ? Math.max(12.5, bodySize - 2) : bodySize;
    const adjustedBodyLineHeight = Math.max(
      bodyLineHeight,
      Math.round(adjustedBodySize * (isUnder360 ? 1.5 : 1.55))
    );
    const summaryLines = (() => {
      const fitted =
        textBlockHeight > 0 && headlineBlockHeight > 0
          ? Math.floor((textBlockHeight - headlineBlockHeight - 6) / adjustedBodyLineHeight)
          : 0;
      if (fitted >= 2) return Math.min(fitted, 24);
      return isShortScreen
        ? (fontSizeLevel === 'xlarge' ? 4 : 5)
        : (fontSizeLevel === 'xlarge' ? 5 : fontSizeLevel === 'small' ? 7 : 6);
    })();

    // View count formatting: compact numbers (63K, 1.2M) under 360px or > 5 digits. Add "views" only if there is room.
    const hasViews = itemType === 'news' || viewCount > 0;
    const formatViewsCount = (count: number, isSmall: boolean): string => {
      let countStr: string;
      if (count >= 1000000) {
        countStr = (count / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
      } else if (isSmall || count >= 100000) {
        if (count >= 1000) {
          countStr = (count / 1000).toFixed(count >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K';
        } else {
          countStr = count.toString();
        }
      } else {
        countStr = count.toLocaleString();
      }

      // Add the "view" / "views" word only if there is room (screen >= 360px)
      const label = count === 1 ? 'view' : 'views';
      return isSmall ? countStr : `${countStr} ${label}`;
    };
    const formattedViews = formatViewsCount(viewCount, isUnder360);

    // Relative time and date label placed directly above the bookmark button
    // Calculated strictly from the article's published timestamp (published_at, pubDate, created_at, etc.)
    const articleTimestamp = getArticleTimestamp(item);
    const relativeTime = useRelativeTime(articleTimestamp, { isActive });
    const formattedDate = useMemo(() => formatDate(articleTimestamp), [articleTimestamp]);
    const timeLabelContent = useMemo(() => {
      if (!articleTimestamp) return '';
      if (relativeTime && formattedDate) {
        if (relativeTime.includes(formattedDate) || formattedDate.includes(relativeTime)) {
          return formattedDate;
        }
        return `${relativeTime} · ${formattedDate}`;
      }
      return relativeTime || formattedDate || '';
    }, [relativeTime, formattedDate, articleTimestamp]);

    // Action buttons sizing & touch targets (smaller buttons on screens under 360px)
    const btnSize = isUnder360 ? 36 : (isNarrow ? 40 : 44);
    const iconSize = isUnder360 ? 17 : 20;
    const actionGap = isUnder360 ? 6 : 8;
    const hitSlopValue = { top: 6, bottom: 6, left: 4, right: 4 };

    const liveCommentCount = useCommentCountStore((s) => (contentUid ? s.counts[contentUid] : undefined));
    const effectiveCommentCount = propCommentCount !== undefined
      ? propCommentCount
      : (liveCommentCount !== undefined
          ? liveCommentCount
          : (item.engagement?.total_comments ?? item.comments ?? 0));

    useEffect(() => {
      if (contentUid) {
        const initial = item.engagement?.total_comments ?? item.comments;
        if (typeof initial === 'number') {
          useCommentCountStore.getState().setInitialCount(contentUid, initial);
        }
      }
    }, [contentUid, item.engagement?.total_comments, item.comments]);

    const showCommentCount =
      !isUnder360 &&
      (!isNarrow ||
        (typeof effectiveCommentCount === 'number'
          ? effectiveCommentCount > 0
          : Boolean(effectiveCommentCount && effectiveCommentCount !== '0')));

    const actionIconColor = isDark ? '#A5B4FC' : '#464554';
    const actionBg = isDark ? 'rgba(24, 23, 54, 0.88)' : '#E5EEFF';
    const actionBorder = isDark ? { borderWidth: 1, borderColor: colors.border } : {};

    // "Read More" button handler:
    // • If the news contains a valid external web page URL -> open inside the in-app Web Reader (/webview)
    // • If the news does NOT contain a web page (or is a community post) -> show the full news story in the app (/news/[id])
    const handleOpenArticle = () => {
      haptics.select();

      // Record in local reading library so the article is remembered in Reading History
      try {
        useReadingLibraryStore.getState().recordRead(articleFromNews(item, itemType));
      } catch {
        // non-blocking
      }

      // Edge case 1: Valid web page URL present -> open directly in the in-app Web Reader
      if (hasWebPage && item.source_url) {
        router.push({
          pathname: '/webview',
          params: {
            url: item.source_url.trim(),
            title: displayTitle,
            source: item.source_name || item.source || '',
            articleId: contentUid ? String(contentUid) : '',
            articleType: itemType,
          },
        });
        return;
      }

      // Edge case 2: News does NOT contain a web page -> show full news in the app
      if (contentUid && onOpenArticle) {
        onOpenArticle(String(contentUid), itemType);
      } else if (contentUid) {
        router.push({
          pathname: itemType === 'post' ? '/posts/[id]' : '/news/[id]',
          params: { id: String(contentUid), type: itemType },
        });
      } else {
        onToggleUI?.();
      }
    };

    const isFallbackImage = isInvalidOrMockImageUrl(imgSrc) || isErrorFallback;

    return (
      <Pressable
        onPress={onToggleUI}
        accessible={false}
        style={[
          styles.cardContainer,
          { height: containerHeight, backgroundColor: colors.background },
        ]}
      >
        {/* Top Hero Image — occupies 45% of card, image shown in natural uncropped size */}
        <TouchableWithoutFeedback onPress={onToggleUI}>
          <View style={[styles.imageContainer, { height: imageHeight }]}>
            {/* Ambient blurred backdrop for letterboxing so the 45% container looks premium */}
            {!isFallbackImage && Boolean(imgSrc) && (
              <Image
                source={{ uri: imgSrc, headers: { Accept: 'image/webp,image/*;q=0.8' } }}
                style={StyleSheet.absoluteFillObject}
                contentFit="cover"
                blurRadius={28}
                priority="low"
                cachePolicy="disk"
              />
            )}
            {!isFallbackImage && (
              <View
                style={[
                  StyleSheet.absoluteFillObject,
                  { backgroundColor: isDark ? 'rgba(15, 23, 42, 0.45)' : 'rgba(0, 0, 0, 0.25)' },
                ]}
              />
            )}
            <Image
              source={
                isFallbackImage
                  ? BREAKING_NEWS_FALLBACK_ASSET
                  : { uri: imgSrc, headers: { Accept: 'image/webp,image/*;q=0.8' } }
              }
              style={styles.image}
              contentFit="contain"
              contentPosition="center"
              transition={150}
              cachePolicy="disk"
              recyclingKey={isFallbackImage ? 'breaking-fallback' : imgSrc}
              priority={isActive ? 'high' : 'normal'}
              onError={() => {
                setIsErrorFallback(true);
                if (
                  imgSrc === resolvedImage &&
                  item.original_image_url &&
                  item.original_image_url !== imgSrc &&
                  !isInvalidOrMockImageUrl(item.original_image_url)
                ) {
                  setIsErrorFallback(false);
                  setImgSrc(item.original_image_url);
                  return;
                }
                const fallback = getCategoryFallbackImage(categoryName, item.is_breaking);
                if (imgSrc !== fallback) {
                  setImgSrc(fallback);
                }
              }}
            />

            {Boolean(imgSrc) && !isFallbackImage && (
              <BrandWatermark corner="bottom-left" size={84} style={{ bottom: 10, left: 12 }} />
            )}

            {/* Controls on bottom right of hero image: Report Story + Aa Font Size */}
            <View style={styles.imageBottomControls}>
              {Boolean(contentUid) && (
                <TouchableOpacity
                  style={[
                    styles.reportToggleBtn,
                    {
                      backgroundColor: isDark ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.92)',
                      borderColor: isReported
                        ? isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.3)'
                        : isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.22)',
                    },
                  ]}
                  onPress={() => {
                    haptics.tap();
                    setIsReportOpen(true);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.8}
                  accessibilityLabel={isReported ? 'Story already reported' : 'Report this story'}
                  accessibilityRole="button"
                >
                  <Icon
                    name={isReported ? 'checkmark-circle' : 'flag-outline'}
                    size={13}
                    color={isReported ? '#10B981' : isDark ? '#FCA5A5' : '#EF4444'}
                  />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.fontToggleBtn,
                  {
                    backgroundColor: isDark ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.92)',
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.1)',
                  },
                ]}
                onPress={() => {
                  haptics.tap();
                  openModal();
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.8}
                accessibilityLabel="Text size settings"
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.fontToggleText,
                    { color: fontSizeLevel !== 'large' ? colors.primary : colors.text },
                  ]}
                >
                  {fontSizeLevel === 'small' ? 'A-' : fontSizeLevel === 'medium' ? 'A' : fontSizeLevel === 'xlarge' ? 'XL' : 'Aa'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Breaking badge */}
            {item.is_breaking && (
              <View
                style={[
                  styles.breakingBadge,
                  { top: Math.max(insets.top + 6, 20) },
                ]}
              >
                <View style={styles.breakingDot} />
                <Text style={styles.breakingText}>BREAKING</Text>
              </View>
            )}
          </View>
        </TouchableWithoutFeedback>

        {/* Content Container (flex: 1, pinned footer) */}
        <View
          style={[
            styles.contentContainer,
            {
              backgroundColor: colors.background,
              paddingHorizontal: sidePadding,
              paddingTop: isShortScreen ? 8 : 10,
              paddingBottom: (insets.bottom || 0) + (isShortScreen ? 8 : 10),
            },
          ]}
        >
          {/* Middle Text Area: flex: 1, minHeight: 0, overflow: hidden */}
          <TouchableWithoutFeedback onPress={onToggleUI}>
            <View
              style={styles.textWrapper}
              onLayout={(event) => setTextBlockHeight(event.nativeEvent.layout.height)}
            >
              <Text
                style={[
                  styles.headline,
                  {
                    color: colors.text,
                    fontSize: adjustedHeadlineSize,
                    lineHeight: adjustedHeadlineLineHeight,
                    marginBottom: isShortScreen ? 4 : 5,
                  },
                ]}
                numberOfLines={headlineLines}
                ellipsizeMode="tail"
                maxFontSizeMultiplier={1.25}
                onLayout={(event) => setHeadlineBlockHeight(event.nativeEvent.layout.height)}
              >
                {displayTitle}
              </Text>
              <Text
                style={[
                  styles.summaryText,
                  {
                    color: colors.textSecondary,
                    fontSize: adjustedBodySize,
                    lineHeight: adjustedBodyLineHeight,
                  },
                ]}
                numberOfLines={summaryLines}
                ellipsizeMode="tail"
                maxFontSizeMultiplier={1.25}
              >
                {displaySummary}
              </Text>
            </View>
          </TouchableWithoutFeedback>

          {/* First Launch Animated Swipe Hint - positioned cleanly above footer text and buttons */}
          {isActive && itemType === 'news' && (
            <SwipeHint bottomOffset={isShortScreen ? 70 : 80} />
          )}

          {/* Footer pinned at bottom */}
          <View style={styles.footerWrapper}>
            {/* Time label & Read More row directly above action buttons */}
            <View
              style={[
                styles.timeLabelRow,
                { justifyContent: contentUid || hasWebPage ? 'space-between' : 'flex-end' },
              ]}
            >
              {(Boolean(contentUid) || hasWebPage) && (
                <TouchableOpacity
                  style={[
                    styles.readMoreBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(99, 102, 241, 0.16)'
                        : 'rgba(79, 70, 229, 0.08)',
                      borderColor: isDark
                        ? 'rgba(99, 102, 241, 0.35)'
                        : 'rgba(79, 70, 229, 0.22)',
                    },
                  ]}
                  onPress={handleOpenArticle}
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={hasWebPage ? 'Read story on website' : 'Read full news'}
                >
                  <Text
                    style={[
                      styles.readMoreText,
                      {
                        color: colors.primary,
                        fontSize: isUnder360 ? 11 : 12,
                      },
                    ]}
                  >
                    Read More
                  </Text>
                  <Icon
                    name={hasWebPage ? 'open-outline' : 'chevron-forward'}
                    size={isUnder360 ? 12 : 13}
                    color={colors.primary}
                    style={styles.readMoreIcon}
                  />
                </TouchableOpacity>
              )}

              {Boolean(timeLabelContent) && (
                <Text
                  style={[
                    styles.timeLabelText,
                    {
                      color: colors.textTertiary,
                      fontSize: isUnder360 ? 11 : 12,
                    },
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  maxFontSizeMultiplier={1.2}
                >
                  {timeLabelContent}
                </Text>
              )}
            </View>

            {/* Single thin divider line between date label and action row */}
            <View
              style={[
                styles.footerDivider,
                {
                  backgroundColor: colors.divider,
                  marginTop: Boolean(timeLabelContent) ? 4 : 0,
                  marginBottom: 8,
                },
              ]}
            />

            {/* Action row (bottom footer): display flex, space-between, 100% width */}
            <View
              style={[
                styles.actionRow,
                !hasViews && { justifyContent: 'flex-end' },
              ]}
            >
              {/* Left: small eye icon (16px, muted) + view count plain text */}
              {hasViews && (
                <View style={styles.viewsContainer}>
                  <Icon
                    name="eye-outline"
                    size={16}
                    color={colors.textTertiary}
                    style={styles.eyeIcon}
                  />
                  <Text
                    style={[
                      styles.viewsText,
                      {
                        color: colors.textSecondary,
                        fontSize: isUnder360 ? 11 : 12,
                      },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    maxFontSizeMultiplier={1.2}
                  >
                    {formattedViews}
                  </Text>
                </View>
              )}

              {/* Right: comment, like, share, bookmark buttons in that order, 8px gap */}
              <View
                style={[
                  styles.actionsRow,
                  { gap: actionGap },
                ]}
              >
                  {/* Comment */}
                  <TouchableOpacity
                    style={styles.actionBtnWrapper}
                    onPress={() => contentUid && onOpenComments?.(contentUid)}
                    activeOpacity={0.7}
                    hitSlop={hitSlopValue}
                    accessibilityLabel="Comments"
                    accessibilityRole="button"
                  >
                    <View
                      style={[
                        styles.actionBtn,
                        {
                          width: btnSize,
                          height: btnSize,
                          borderRadius: btnSize / 2,
                          backgroundColor: actionBg,
                        },
                        actionBorder,
                      ]}
                    >
                      <Icon
                        name="chatbubble-outline"
                        size={iconSize}
                        color={actionIconColor}
                      />
                    </View>
                    {showCommentCount && (
                      <Text
                        style={[
                          styles.actionCount,
                          {
                            color: colors.textSecondary,
                            fontSize: isUnder360 ? 10 : 11,
                          },
                        ]}
                        maxFontSizeMultiplier={1.2}
                      >
                        {typeof effectiveCommentCount === 'number'
                          ? effectiveCommentCount.toLocaleString()
                          : effectiveCommentCount}
                      </Text>
                    )}
                  </TouchableOpacity>

                  {/* Like */}
                  <TouchableOpacity
                    style={styles.actionBtnWrapper}
                    onPress={handleToggleLike}
                    activeOpacity={0.7}
                    hitSlop={hitSlopValue}
                    accessibilityLabel="Like"
                    accessibilityRole="button"
                  >
                    <Animated.View
                      style={[{ transform: [{ scale: likeScale }] }]}
                    >
                      <View
                        style={[
                          styles.actionBtn,
                          {
                            width: btnSize,
                            height: btnSize,
                            borderRadius: btnSize / 2,
                            backgroundColor: actionBg,
                          },
                          actionBorder,
                        ]}
                      >
                        <Icon
                          name={liked ? 'heart' : 'heart-outline'}
                          size={iconSize}
                          color={liked ? '#EF4444' : actionIconColor}
                        />
                      </View>
                    </Animated.View>
                  </TouchableOpacity>

                  {/* General Share */}
                  <TouchableOpacity
                    style={styles.actionBtnWrapper}
                    onPress={handleShareOpen}
                    activeOpacity={0.7}
                    hitSlop={hitSlopValue}
                    accessibilityLabel="Share"
                    accessibilityRole="button"
                  >
                    <View
                      style={[
                        styles.actionBtn,
                        {
                          width: btnSize,
                          height: btnSize,
                          borderRadius: btnSize / 2,
                          backgroundColor: actionBg,
                        },
                        actionBorder,
                      ]}
                    >
                      <Icon
                        name="share-social-outline"
                        size={iconSize}
                        color={actionIconColor}
                      />
                    </View>
                  </TouchableOpacity>

                  {/* Bookmark */}
                  <TouchableOpacity
                    style={styles.actionBtnWrapper}
                    onPress={handleToggleBookmark}
                    activeOpacity={0.7}
                    hitSlop={hitSlopValue}
                    accessibilityLabel="Bookmark"
                    accessibilityRole="button"
                  >
                    <Animated.View
                      style={[{ transform: [{ scale: bookmarkScale }] }]}
                    >
                      <View
                        style={[
                          styles.actionBtn,
                          {
                            width: btnSize,
                            height: btnSize,
                            borderRadius: btnSize / 2,
                            backgroundColor: actionBg,
                          },
                          actionBorder,
                        ]}
                      >
                        <Icon
                          name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                          size={iconSize}
                          color={isBookmarked ? '#FFAC33' : actionIconColor}
                        />
                      </View>
                    </Animated.View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
          {AlertComponent}
          {isShareOpen && (
            <ShareSheet
              visible={isShareOpen}
              onClose={() => setIsShareOpen(false)}
              title={displayTitle}
              summary={displaySummary}
              url={item.source_url || buildShareUrl(itemType, String(contentUid))}
              imageUrl={
                typeof imgSrc === 'string' && !isInvalidOrMockImageUrl(imgSrc) ? imgSrc : undefined
              }
              category={categoryName}
              source={item.source}
              publishedAt={item.created_at}
              shareCount={Number(item.engagement?.total_shares ?? item.shares ?? 0)}
              onShared={handleShared}
              onReport={() => setIsReportOpen(true)}
              isReported={isReported}
            />
          )}
          {isReportOpen && (
            <ReportContentModal
              visible={isReportOpen}
              onClose={() => setIsReportOpen(false)}
              contentType={itemType}
              contentId={String(contentUid || '')}
            />
          )}
      </Pressable>
    );
  },
  (prev, next) =>
    prev.containerHeight === next.containerHeight &&
    prev.isBookmarked === next.isBookmarked &&
    prev.isActive === next.isActive &&
    prev.isDark === next.isDark &&
    prev.onToggleUI === next.onToggleUI &&
    prev.onOpenArticle === next.onOpenArticle &&
    prev.commentCount === next.commentCount &&
    (prev.item.news_uid || (prev.item as any).post_uid || (prev.item as any).id) ===
      (next.item.news_uid || (next.item as any).post_uid || (next.item as any).id)
);

NewsCard.displayName = 'NewsCard';

// ═══════════════════════════════════════════════════════════════════════════
// MAIN EXPORT - Routes to correct card based on type
// ═══════════════════════════════════════════════════════════════════════════

export const ImmersiveFeedCard = React.memo(
  ({
    item,
    containerHeight,
    bookmarkedNewsUids,
    isBookmarked: explicitIsBookmarked,
    isActive = false,
    onOpenComments,
    onOpenArticle,
    onToggleUI,
  }: ImmersiveFeedCardProps) => {
    const { colors, isDark } = useTheme();

    // Hooks must run unconditionally (before any early return) — see rules-of-hooks.
    const rawItemData = item.data as Partial<NewsArticle> & Record<string, any>;
    const itemUid = rawItemData?.news_uid || rawItemData?.post_uid || rawItemData?.id;
    const cardCommentCount = useCommentCountStore((s) => (itemUid ? s.counts[itemUid] : undefined));

    if (item.type === 'ad') {
      return (
        <AdCard
          item={item.data as Advertisement}
          containerHeight={containerHeight}
          colors={colors}
          isDark={isDark}
        />
      );
    }

    if (item.type === 'sponsored') {
      return (
        <SponsoredCard
          item={item.data as SponsoredPost}
          containerHeight={containerHeight}
          colors={colors}
          isDark={isDark}
          onToggleUI={onToggleUI}
        />
      );
    }

    if (item.type === 'poll') {
      return (
        <PollCard
          item={item.data as any}
          containerHeight={containerHeight}
          onToggleUI={onToggleUI}
        />
      );
    }

    const newsItem = item.data as NewsArticle;
    const isBookmarked =
      explicitIsBookmarked !== undefined
        ? explicitIsBookmarked
        : bookmarkedNewsUids
          ? bookmarkedNewsUids.has(String(itemUid))
          : false;

    return (
      <NewsCard
        item={newsItem}
        itemType={item.type === 'post' ? 'post' : 'news'}
        containerHeight={containerHeight}
        isBookmarked={isBookmarked}
        isActive={isActive}
        colors={colors}
        isDark={isDark}
        commentCount={cardCommentCount}
        onOpenComments={onOpenComments}
        onOpenArticle={onOpenArticle}
        onToggleUI={onToggleUI}
      />
    );
  },
  (prev, next) => {
    if (prev.item.type !== next.item.type) return false;
    if (prev.containerHeight !== next.containerHeight) return false;
    if (prev.isActive !== next.isActive) return false;
    if (prev.isBookmarked !== next.isBookmarked) return false;
    if (prev.bookmarkedNewsUids !== next.bookmarkedNewsUids) return false;
    if (prev.onOpenArticle !== next.onOpenArticle) return false;
    if (prev.onToggleUI !== next.onToggleUI) return false;
    const prevUid =
      (prev.item.data as any)?.news_uid ||
      (prev.item.data as any)?.post_uid ||
      (prev.item.data as any)?.poll_uid ||
      (prev.item.data as any)?.id;
    const nextUid =
      (next.item.data as any)?.news_uid ||
      (next.item.data as any)?.post_uid ||
      (next.item.data as any)?.poll_uid ||
      (next.item.data as any)?.id;
    if (prevUid !== nextUid) return false;
    if (prevUid) {
      const counts = useCommentCountStore.getState().counts;
      if (counts[prevUid] !== undefined) {
        const itemComments = (prev.item.data as any)?.engagement?.total_comments ?? (prev.item.data as any)?.comments;
        if (counts[prevUid] !== itemComments) {
          return false;
        }
      }
    }
    return prev.item.data === next.item.data;
  }
);

ImmersiveFeedCard.displayName = 'ImmersiveFeedCard';

// ═══════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  cardContainer: {
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
  },
  imageContainer: {
    width: '100%',
    maxWidth: '100%',
    position: 'relative',
    backgroundColor: '#0F172A',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },

  // ── Ad ──────────────────────────────────────────────────────────────────
  adGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '75%',
    justifyContent: 'flex-end',
    padding: 24,
    gap: 12,
  },
  adBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  adBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: 1.5,
  },
  adTitle: {
    color: '#fff',
    fontSize: 24,
    fontFamily: 'Poppins_700Bold',
    lineHeight: 30,
  },
  adCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
  },
  adCtaText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },

  // ── Sponsored ───────────────────────────────────────────────────────────
  sponsoredBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  sponsoredBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
  },
  sponsorName: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
    marginBottom: 6,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  sponsoredCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 16,
  },
  sponsoredCtaText: {
    color: '#fff',
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },

  // ── News ────────────────────────────────────────────────────────────────
  imageBottomControls: {
    position: 'absolute',
    bottom: 10,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reportToggleBtn: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontToggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontToggleText: {
    fontSize: 12,
    fontFamily: 'Poppins_700Bold',
  },
  breakingBadge: {
    position: 'absolute',
    top: 36,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
  },
  breakingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
  },
  breakingText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: 1,
  },
  contentContainer: {
    flex: 1,
    width: '100%',
    maxWidth: '100%',
    justifyContent: 'space-between',
  },
  textWrapper: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    overflow: 'hidden',
  },
  headline: {
    fontFamily: TELUGU_FONT_STACK.bold,
    fontWeight: 'normal',
    paddingVertical: 1,
    marginBottom: 4,
    ...(Platform.OS === 'web'
      ? {
          display: '-webkit-box' as any,
          WebkitBoxOrient: 'vertical' as any,
          overflow: 'hidden' as any,
        }
      : {}),
  },
  summaryText: {
    fontFamily: TELUGU_FONT_STACK.regular,
    fontWeight: 'normal',
    paddingVertical: 1,
    ...(Platform.OS === 'web'
      ? {
          display: '-webkit-box' as any,
          WebkitBoxOrient: 'vertical' as any,
          overflow: 'hidden' as any,
        }
      : {}),
  },
  footerWrapper: {
    marginTop: 'auto',
    width: '100%',
  },
  footerDivider: {
    width: '100%',
    height: StyleSheet.hairlineWidth,
  },
  timeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    minHeight: 24,
  },
  timeLabelText: {
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'right',
    ...(Platform.OS === 'web'
      ? {
          whiteSpace: 'nowrap' as any,
        }
      : {}),
  },
  readMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  readMoreText: {
    fontFamily: 'Poppins_600SemiBold',
    fontWeight: '600',
  },
  readMoreIcon: {
    marginLeft: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  viewsContainer: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    overflow: 'hidden',
  },
  eyeIcon: {
    flexShrink: 0,
  },
  viewsText: {
    fontSize: 12,
    fontFamily: 'Poppins_500Medium',
    flexShrink: 1,
    ...(Platform.OS === 'web'
      ? {
          whiteSpace: 'nowrap' as any,
          overflow: 'hidden' as any,
          textOverflow: 'ellipsis' as any,
        }
      : {}),
  },
  actionsRow: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtnWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  actionBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionCount: {
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
    marginLeft: 2,
  },
});
