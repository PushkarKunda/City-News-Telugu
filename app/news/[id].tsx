import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform, ActivityIndicator } from 'react-native';
import { useArticleFullText } from '@/hooks/useArticleFullText';
import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/icons';
import { Spacing, BorderRadius } from '@/constants/Spacing';
import { useNewsArticle, useNewsEngagement, useRecordView, useRecordShare, newsKeys } from '@/hooks/useNews';
import type { NewsArticle } from '@/services/api/news';
import { usePostByUid, useSharePost } from '@/hooks/usePosts';
import { useCheckBookmark, useAddBookmark, useRemoveBookmark } from '@/hooks/useEngagement';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { contentApi, Advertisement } from '@/services/api/content';
import { formatDate, formatTimeAgo, getArticleTimestamp } from '@/utils/formatters';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { ArticleDetailSkeleton } from '@/components/ui/SkeletonScreens';
import { useTheme } from '@/hooks/useTheme';
import { useCommentCountStore } from '@/store/commentCountStore';
import { CommentsModal } from '@/components/CommentsModal';
import { PostCommentsModal } from '@/components/PostCommentsModal';
import { FontSizeModal } from '@/components/FontSizeModal';
import { ReportContentModal } from '@/components/ReportContentModal';
import { ShareSheet } from '@/components/ShareSheet';
import { makeReportKey, useReportedContentStore } from '@/store/reportedContentStore';
import BrandWatermark from '@/components/BrandWatermark';
import { useNewsDetailScreen } from '@/hooks/useScreens';
import { useArticleSpeech } from '@/hooks/useArticleSpeech';
import { useReaderFontStore } from '@/store/readerFontStore';
import {
  articleFromNews,
  useReadingLibraryStore,
} from '@/store/readingLibraryStore';
import { isValidWebUrl } from '@/utils/validators';
import * as WebBrowser from 'expo-web-browser';
import { buildShareUrl, type SharePlatform } from '@/utils/share';
import {
  resolveArticleImageUrl,
  resolveAdImageUrl,
  getCategoryFallbackImage,
  CURATED_FALLBACK_IMAGES,
  isInvalidOrMockImageUrl,
  BREAKING_NEWS_FALLBACK_ASSET,
  optimizeImageUrl,
} from '@/utils/imageResolver';

// Ad Card Component for injecting inside the article
const AdCard = ({ ad, colors }: { ad: Advertisement; colors: any }) => {
  const [adImg, setAdImg] = useState(() => resolveAdImageUrl(ad.image_url));
  useEffect(() => {
    setAdImg(resolveAdImageUrl(ad.image_url));
  }, [ad.image_url]);

  return (
    <View style={[styles.adCardContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.adDisclaimer, { color: colors.textTertiary }]}>Sponsored</Text>
      <Image
        source={{ uri: adImg }}
        style={styles.adImage}
        contentFit="cover"
        onError={() => setAdImg(CURATED_FALLBACK_IMAGES.ad_fallback)}
      />
      <View style={styles.adContent}>
        <Text style={[styles.adTitle, { color: colors.text }]} numberOfLines={2}>{ad.title}</Text>
        {ad.redirect_url ? (
          <TouchableOpacity style={[styles.adCtaButton, { backgroundColor: colors.primary }]} onPress={() => WebBrowser.openBrowserAsync(ad.redirect_url!)}>
            <Text style={styles.adCtaText}>Learn More</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

export default function NewsDetailScreen() {
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();
  const segments = useSegments();
  const isPostRoute = (segments as string[]).includes('posts');
  const contentType: 'news' | 'post' = (type as string) === 'post' || isPostRoute ? 'post' : 'news';
  const router = useRouter();
  const { colors, isDark, scheme: colorScheme } = useTheme();
  const insets = useSafeAreaInsets();

  // Reader preferences — applied to the article body below.
  const headlineSize = useReaderFontStore((s) => s.headlineSize);
  const bodySize = useReaderFontStore((s) => s.bodySize);
  const headlineLineHeight = useReaderFontStore((s) => s.headlineLineHeight);
  const bodyLineHeight = useReaderFontStore((s) => s.bodyLineHeight);

  // Local reading library (history + offline saves).
  const recordRead = useReadingLibraryStore((s) => s.recordRead);
  const saveOffline = useReadingLibraryStore((s) => s.saveOffline);
  const removeOffline = useReadingLibraryStore((s) => s.removeOffline);
  const offlineItems = useReadingLibraryStore((s) => s.offline);

  const { isSpeaking, toggle: toggleSpeech, lastError } = useArticleSpeech();
  const [isFontModalOpen, setIsFontModalOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const recordedRef = useRef<string | null>(null);

  const queryClient = useQueryClient();
  const isPostType = contentType === 'post';
  const isReported = useReportedContentStore((s) =>
    Boolean(id && s.reportedByKey[makeReportKey(isPostType ? 'post' : 'news', String(id))])
  );

  const detail = useNewsDetailScreen(!isPostType ? (id as string) : null);
  const {
    data: newsArticleData,
    isLoading: isLoadingArticle,
    refetch: refetchArticle,
  } = useNewsArticle(!isPostType ? (id as string) : null, !isPostType);
  const { data: postData, isLoading: isLoadingPost } = usePostByUid(isPostType ? (id as string) : null);

  const isLoading = isPostType ? isLoadingPost : detail.isLoading && isLoadingArticle && !newsArticleData;

  // A locally saved copy makes the reader usable without a connection. It also
  // gives the screen something to render while the live article loads.
  const offlineItem = useMemo(
    () => (id ? offlineItems.find((item) => item.id === String(id)) ?? null : null),
    [offlineItems, id]
  );

  const article = useMemo<NewsArticle | undefined>(() => {
    if (isPostType && postData) {
      const p = postData as any;
      return {
        news_uid: p.post_uid,
        title: p.title || (p.content ? (p.content.length > 80 ? p.content.substring(0, 80) + '...' : p.content) : 'Community Post'),
        summary: p.content || '',
        image_url: p.image_url || p.images?.[0]?.image_url || undefined,
        created_at: p.created_at,
        views: p.views || 0,
        likes: p.like_count || p.likes || 0,
        comments: p.comment_count || p.comments || 0,
        shares: p.share_count || p.shares || 0,
        is_breaking: false,
        category_names: ['Community'],
        location: { district: p.location?.district || '' },
        source: p.user_display_name || p.user_name || 'Community Member',
        source_url: undefined,
      };
    }
    if (detail.data?.article) return detail.data.article;
    if (newsArticleData) return newsArticleData;
    if (id) {
      const cached = queryClient.getQueryData<NewsArticle>(newsKeys.single(String(id)));
      if (cached) return cached;
    }
    if (offlineItem) {
      return {
        news_uid: offlineItem.id,
        title: offlineItem.title,
        summary: offlineItem.summary,
        image_url: offlineItem.imageUrl,
        created_at: offlineItem.publishedAt ?? '',
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        is_breaking: false,
        category_names: offlineItem.category ? [offlineItem.category] : [],
        location: { district: '' },
        source: offlineItem.source || 'Saved offline',
      } as NewsArticle;
    }
    return undefined;
  }, [isPostType, postData, detail.data?.article, newsArticleData, id, queryClient, offlineItem]);

  const isOfflineSnapshot =
    !isPostType && !newsArticleData && Boolean(offlineItem) && Boolean(article);
  const { data: engagement } = useNewsEngagement(!isPostType ? (id as string) : null, false);
  const { data: bookmarkCheck } = useCheckBookmark(id as string, contentType, isPostType);

  // Fetch Ads
  const { data: postAds = [] } = useQuery({
    queryKey: ['active-ads', 'detail'],
    queryFn: () => contentApi.getActiveAdvertisements(),
    enabled: isPostType,
  });
  const ads = isPostType ? postAds : detail.data?.ads ?? [];

  // Engagement Mutations
  const { mutate: recordView } = useRecordView();
  const { mutate: sharePostMutation } = useSharePost();
  const { mutate: addBookmark } = useAddBookmark();
  const { mutate: removeBookmark } = useRemoveBookmark();
  const { mutate: recordShare } = useRecordShare();

  const [, setIsLiked] = useState(false);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  useEffect(() => {
    setIsLiked(isPostType ? Boolean(postData?.is_liked) : Boolean(engagement?.user_liked));
  }, [isPostType, id, postData?.is_liked, engagement?.user_liked]);

  const liveCommentCount = useCommentCountStore((s) => (id ? s.counts[id as string] : undefined));
  const commentCount =
    liveCommentCount !== undefined
      ? liveCommentCount
      : engagement?.comments || engagement?.total_comments || article?.comments || 0;

  useEffect(() => {
    if (id) {
      const initial = engagement?.comments || engagement?.total_comments || article?.comments;
      if (typeof initial === 'number') {
        useCommentCountStore.getState().setInitialCount(id as string, initial);
      }
    }
  }, [id, engagement?.comments, engagement?.total_comments, article?.comments]);

  // Record view on mount
  useEffect(() => {
    if (id && !isPostType) {
      recordView(id as string);
    }
  }, [id, isPostType, recordView]);

  const hasWebPage = isValidWebUrl(article?.source_url);

  const { data: fullArticleParagraphs = [], isLoading: isLoadingFullText } = useArticleFullText(
    !isPostType && hasWebPage ? article?.source_url : null
  );

  const articleContent = (article as any)?.content as string | undefined;
  // Full article text, when the API supplies it. The current backend only
  // returns `summary`; this keeps the reader ready for the richer field and
  // avoids rendering the same text twice when content === summary.
  const articleBody = useMemo(() => {
    const raw =
      (article as any)?.content ??
      (article as any)?.full_text ??
      (article as any)?.body ??
      (article as any)?.description;
    if (typeof raw !== 'string') return '';
    // Strip simple HTML tags if present (e.g. <p>, <br/>, <div>) for clean reading
    return raw
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]*>/g, '')
      .trim();
  }, [article]);
  const hasFullBody = Boolean(articleBody) && articleBody !== (article?.summary || '').trim();

  const allParagraphs = useMemo(() => {
    if (fullArticleParagraphs.length > 0) {
      return fullArticleParagraphs;
    }
    if (articleBody && hasFullBody) {
      return articleBody
        .split(/\n\s*\n|\n/)
        .map((paragraph) => paragraph.trim())
        .filter((p) => p.length > 0);
    }
    return [];
  }, [fullArticleParagraphs, articleBody, hasFullBody]);

  const speechText = useMemo(() => {
    const bodyContent =
      allParagraphs.length > 0
        ? allParagraphs.join('. ')
        : articleBody || article?.summary || articleContent;
    return [article?.title, bodyContent].filter(Boolean).join('. ');
  }, [article?.title, allParagraphs, articleBody, article?.summary, articleContent]);

  const isSavedOffline = useMemo(
    () => Boolean(id) && offlineItems.some((item) => item.id === String(id)),
    [offlineItems, id]
  );

  // Keep one local snapshot per opened article for the history screen.
  useEffect(() => {
    if (!id || !article) return;
    const key = `${contentType}:${id}`;
    if (recordedRef.current === key) return;
    recordedRef.current = key;
    recordRead(
      articleFromNews(
        { ...(article as any), news_uid: String(id), post_uid: String(id) },
        isPostType ? 'post' : 'news'
      )
    );
  }, [article, contentType, id, isPostType, recordRead]);

  useEffect(() => {
    if (lastError) {
      Alert.alert('Listen to story', lastError);
    }
  }, [lastError]);

  const handleToggleOffline = () => {
    if (!id || !article) return;
    if (isSavedOffline) {
      removeOffline(String(id));
    } else {
      saveOffline(
        articleFromNews(
          { ...(article as any), news_uid: String(id), post_uid: String(id) },
          isPostType ? 'post' : 'news'
        )
      );
      // Warm the disk cache so the image is still available offline.
      if (heroImageUri && !isInvalidOrMockImageUrl(heroImageUri)) {
        void Image.prefetch(heroImageUri).catch(() => {});
      }
    }
  };

  const handleToggleBookmark = () => {
    if (!id) return;
    if (bookmarkCheck?.is_bookmarked) {
      removeBookmark({ contentUid: id as string, contentType });
    } else {
      addBookmark({ contentUid: id as string, contentType });
    }
  };

  const handleShared = (platform: SharePlatform) => {
    if (!id) return;
    // The API historically accepts a free-form platform label. Keep the
    // existing "general" value for the system share sheet so analytics
    // dashboards remain compatible.
    const analyticsPlatform = platform === 'native' ? 'general' : platform;
    if (isPostType) {
      sharePostMutation({ postUid: id as string, platform: analyticsPlatform });
    } else {
      recordShare({ uid: id as string, platform: analyticsPlatform });
    }
  };

  const handleOpenShare = () => {
    if (!article) return;
    setIsShareOpen(true);
  };

  const handleOpenSource = () => {
    if (hasWebPage && article?.source_url) {
      router.push({
        pathname: '/webview',
        params: {
          url: article.source_url.trim(),
          title: article?.title || '',
          source: article?.source || '',
          articleId: String(id || ''),
          articleType: contentType,
        },
      });
    }
  };

  // Hooks must run on loading/error renders too.
  const categoryName = article?.category_names?.[0] || 'News';
  const articleShareCount = Number(
    engagement?.total_shares ?? engagement?.shares ?? article?.shares ?? 0
  );
  const resolvedHeroImage = useMemo(() => resolveArticleImageUrl({
    imageUrl: article?.image_url,
    categoryNames: article?.category_names,
    categoryName,
    title: article?.title,
    isBreaking: article?.is_breaking,
    itemType: contentType,
  }), [article?.image_url, article?.category_names, categoryName, article?.title, article?.is_breaking, contentType]);
  // Load a compressed CDN variant (~360 px wide WebP) for the hero so the
  // article opens fast on mobile data; the full-size URL is the fallback.
  const optimizedHeroImage = useMemo(
    () => (isInvalidOrMockImageUrl(resolvedHeroImage) ? resolvedHeroImage : optimizeImageUrl(resolvedHeroImage)),
    [resolvedHeroImage]
  );
  const [heroImageUri, setHeroImageUri] = useState<string>(optimizedHeroImage);
  useEffect(() => { setHeroImageUri(optimizedHeroImage); }, [optimizedHeroImage]);

  if (isLoading && !article) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} translucent backgroundColor="transparent" />
        <ArticleDetailSkeleton colorScheme={colorScheme ?? 'light'} />
      </View>
    );
  }

  if (!article) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} translucent backgroundColor="transparent" />
        <Text style={{ color: colors.text, fontFamily: 'Poppins_500Medium', fontSize: 16 }}>
          {detail.isError || detail.data?.errors.article ? 'Could not load this story' : 'Article not found'}
        </Text>
        {!isPostType && (
          <TouchableOpacity
            onPress={() => {
              detail.refetch();
              refetchArticle();
            }}
          >
            <Text style={{ color: colors.primary }}>Retry</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}
          style={styles.backButton}
        >
          <Text style={{ color: colors.primary, fontFamily: 'Poppins_600SemiBold' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const adToInject = ads.length > 0 ? ads[0] : null;
  const hasSourceUrl = Boolean(article?.source_url);

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <StatusBar style="light" translucent backgroundColor="transparent" />

      {/* Immersive Top Bar */}
      <View style={[styles.topBar, { top: Math.max(insets.top, 20) }]}>
        <TouchableOpacity
          style={styles.circularButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}
        >
          <BlurView intensity={Platform.OS === 'ios' ? 40 : 100} tint="dark" style={styles.blur}>
            <Icon name="arrow-back" size={24} color="#FFF" />
          </BlurView>
        </TouchableOpacity>

        <View style={styles.rightActions}>
          <TouchableOpacity
            style={[styles.circularButton, { marginRight: Spacing.sm }]}
            onPress={() => void toggleSpeech(speechText)}
            disabled={!speechText}
            accessibilityLabel={isSpeaking ? 'Stop listening' : 'Listen to this story'}
            accessibilityRole="button"
          >
            <BlurView intensity={Platform.OS === 'ios' ? 40 : 100} tint="dark" style={styles.blur}>
              <Icon
                name={isSpeaking ? 'stop' : 'volume-high'}
                size={20}
                color={isSpeaking ? '#FBBF24' : '#FFF'}
              />
            </BlurView>
          </TouchableOpacity>
          <TouchableOpacity style={styles.circularButton} onPress={handleOpenShare} accessibilityLabel="Share story">
            <BlurView intensity={Platform.OS === 'ios' ? 40 : 100} tint="dark" style={styles.blur}>
              <Icon name="share" size={20} color="#FFF" />
            </BlurView>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={true}
        scrollEventThrottle={16}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}
      >
        {/* Immersive Hero Image */}
        <View style={styles.heroContainer}>
          <Image
            source={
              isInvalidOrMockImageUrl(heroImageUri)
                ? BREAKING_NEWS_FALLBACK_ASSET
                : { uri: heroImageUri }
            }
            style={styles.heroImage}
            contentFit="cover"
            transition={500}
            cachePolicy="disk"
            onError={() => {
              // A CDN transform may be disabled for this project — retry the
              // original full-size URL before giving up on the photo.
              if (heroImageUri !== resolvedHeroImage && !isInvalidOrMockImageUrl(resolvedHeroImage)) {
                setHeroImageUri(resolvedHeroImage);
                return;
              }
              const origImg = (article as any)?.original_image_url;
              if (
                heroImageUri === resolvedHeroImage &&
                origImg &&
                origImg !== heroImageUri &&
                !isInvalidOrMockImageUrl(origImg)
              ) {
                setHeroImageUri(origImg);
                return;
              }
              const fallback = getCategoryFallbackImage(categoryName, article.is_breaking);
              if (heroImageUri !== fallback) {
                setHeroImageUri(fallback);
              }
            }}
          />
          <LinearGradient
            colors={['transparent', colors.surface]}
            style={styles.heroGradient}
          />

          {/* Brand watermark — 2 cm stamp, bottom-right corner of the photo */}
          {!isInvalidOrMockImageUrl(heroImageUri) && (
            <BrandWatermark corner="bottom-right" style={{ bottom: 16, right: 16 }} />
          )}
        </View>

        <View style={[styles.content, { backgroundColor: colors.surface }]}>
          {/* Metadata Row */}
          <View style={styles.categoryRow}>
            <View style={[styles.categoryBadge, { backgroundColor: colors.primary + '18' }]}>
              <Text style={[styles.categoryBadgeText, { color: colors.primary }]}>{categoryName}</Text>
            </View>
            {isOfflineSnapshot && (
              <View style={[styles.offlineBadge, { backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5' }]}>
                <Icon name="cloud-done" size={11} color="#10B981" />
                <Text style={styles.offlineBadgeText}>Offline copy</Text>
              </View>
            )}
          </View>

          {/* Premium Headline */}
          {!isPostType && Object.keys(detail.data?.errors ?? {}).length > 0 && (
            <TouchableOpacity onPress={() => detail.refetch()}>
              <Text style={{ color: colors.textSecondary }}>Some sections are unavailable. Tap to retry.</Text>
            </TouchableOpacity>
          )}
          <Text
            style={[
              styles.headline,
              {
                color: colors.text,
                fontSize: headlineSize + 5,
                lineHeight: headlineLineHeight + 6,
              },
            ]}
          >
            {article.title}
          </Text>

          {/* Refined Byline */}
          <View style={[styles.byline, { borderBottomColor: colors.divider }]}>
            <View style={styles.authorInfo}>
              <Text style={[styles.authorName, { color: colors.text }]}>
                {article.source || 'Editorial Team'}
              </Text>
              <Text style={[styles.publishedDate, { color: colors.textSecondary }]}>
                {(() => {
                  const ts = getArticleTimestamp(article);
                  const rel = formatTimeAgo(ts);
                  const dt = formatDate(ts);
                  const views = Number(
                    (article as any)?.views_count ??
                    (article as any)?.view_count ??
                    engagement?.views ??
                    engagement?.total_views ??
                    article?.views ??
                    0
                  ) || 0;
                  const viewsStr = `${views.toLocaleString()} ${views === 1 ? 'view' : 'views'}`;
                  const timeStr = rel && dt ? `${rel} · ${dt}` : rel || dt || '';
                  return timeStr ? `${timeStr} · ${viewsStr}` : viewsStr;
                })()}
              </Text>
            </View>
          </View>

          {/* Article Body */}
          <View style={styles.articleBody}>
            <Text
              style={[
                styles.leadIn,
                {
                  color: colors.text,
                  fontSize: bodySize + 3,
                  lineHeight: bodyLineHeight + 6,
                },
              ]}
            >
              {article.summary}
            </Text>

            {/* Full News Story Paragraphs */}
            {allParagraphs.map((paragraph, index) => (
              <Text
                key={`body-${index}`}
                style={[
                  styles.bodyParagraph,
                  {
                    color: colors.text,
                    fontSize: bodySize,
                    lineHeight: bodyLineHeight,
                  },
                ]}
              >
                {paragraph}
              </Text>
            ))}

            {isLoadingFullText && allParagraphs.length === 0 && (
              <View style={styles.loadingMoreWrapper}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.loadingMoreText, { color: colors.textSecondary }]}>
                  పూర్తి వార్త లోడ్ అవుతోంది...
                </Text>
              </View>
            )}

            {/* Injected Full-Screen Ad Placeholder */}
            {adToInject && (
              <View style={{ marginVertical: Spacing.lg }}>
                <AdCard ad={adToInject} colors={colors} />
              </View>
            )}
          </View>

          {/* Source Publisher Attribution */}
          {Boolean(article.source || (hasWebPage && article.source_url)) && (
            hasWebPage ? (
              <TouchableOpacity
                style={[styles.sourceFooter, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={handleOpenSource}
                activeOpacity={0.75}
                accessibilityRole="link"
                accessibilityLabel="Open original article webpage"
              >
                <Icon name="newspaper-outline" size={18} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.sourceFooterText, { color: colors.primary }]}>
                  మూలం: {article.source || 'Original Publisher'}
                </Text>
                <Icon name="open-outline" size={16} color={colors.primary} style={{ marginLeft: 'auto' }} />
              </TouchableOpacity>
            ) : (
              <View
                style={[styles.sourceFooter, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Icon name="newspaper-outline" size={18} color={colors.textSecondary} style={{ marginRight: 8 }} />
                <Text style={[styles.sourceFooterText, { color: colors.textSecondary }]}>
                  మూలం: {article.source || 'Editorial Team'}
                </Text>
              </View>
            )
          )}

          <TouchableOpacity
            style={styles.reportLink}
            onPress={() => setIsReportOpen(true)}
            activeOpacity={0.7}
            accessibilityLabel={isReported ? 'Story already reported' : 'Report this story'}
          >
            <Icon
              name={isReported ? 'checkmark-circle' : 'flag-outline'}
              size={14}
              color={isReported ? '#10B981' : colors.textTertiary}
            />
            <Text style={[styles.reportLinkText, { color: isReported ? '#10B981' : colors.textTertiary }]}>
              {isReported
                ? 'Already reported — under editorial review'
                : 'Report a mistake or inappropriate content'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Floating Bottom Engagement Bar */}
      <View style={[styles.engagementBar, { backgroundColor: colors.surfaceGlass, borderTopColor: colors.border, paddingBottom: insets.bottom || 12 }]}>
        {/* Comments */}
        <TouchableOpacity
          style={styles.engagementItem}
          onPress={() => setIsCommentsOpen(true)}
          activeOpacity={0.7}
          accessibilityLabel="Comments"
          accessibilityRole="button"
        >
          <Icon name="chatbubble-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.engagementText, { color: colors.textSecondary }]}>
            {commentCount}
          </Text>
        </TouchableOpacity>

        {/* Save for offline reading */}
        <TouchableOpacity
          style={styles.engagementItem}
          onPress={handleToggleOffline}
          activeOpacity={0.7}
          accessibilityLabel={isSavedOffline ? 'Remove offline copy' : 'Save for offline reading'}
          accessibilityRole="button"
        >
          <Icon
            name={isSavedOffline ? 'cloud-done' : 'cloud-download-outline'}
            size={22}
            color={isSavedOffline ? '#10B981' : colors.textSecondary}
          />
          <Text style={[styles.engagementText, { color: isSavedOffline ? '#10B981' : colors.textSecondary }]}>
            {isSavedOffline ? 'Saved' : 'Offline'}
          </Text>
        </TouchableOpacity>

        {/* Reading font size */}
        <TouchableOpacity
          style={styles.engagementItem}
          onPress={() => setIsFontModalOpen(true)}
          activeOpacity={0.7}
          accessibilityLabel="Text size"
          accessibilityRole="button"
        >
          <Text style={[styles.fontAaText, { color: colors.textSecondary }]}>Aa</Text>
        </TouchableOpacity>

        {/* Bookmark */}
        <TouchableOpacity
          style={styles.engagementItem}
          onPress={handleToggleBookmark}
          activeOpacity={0.7}
          accessibilityLabel={bookmarkCheck?.is_bookmarked ? 'Remove bookmark' : 'Bookmark story'}
          accessibilityRole="button"
        >
          <Icon name={bookmarkCheck?.is_bookmarked ? "bookmark" : "bookmark-outline"} size={24} color={bookmarkCheck?.is_bookmarked ? colors.primary : colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {Boolean(isCommentsOpen && id) && (isPostType ? (
        <PostCommentsModal visible={isCommentsOpen} onClose={() => setIsCommentsOpen(false)} postUid={id as string} />
      ) : (
        <CommentsModal
          visible={isCommentsOpen}
          onClose={() => setIsCommentsOpen(false)}
          newsUid={id as string}
        />
      ))}

      <FontSizeModal visible={isFontModalOpen} onClose={() => setIsFontModalOpen(false)} />
      <ReportContentModal
        visible={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        contentType={isPostType ? 'post' : 'news'}
        contentId={String(id || '')}
      />
      <ShareSheet
        visible={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        title={article?.title || article?.summary || 'City News Telugu story'}
        summary={article?.summary}
        url={id ? buildShareUrl(contentType, String(id)) : ''}
        imageUrl={
          heroImageUri && !isInvalidOrMockImageUrl(heroImageUri) ? heroImageUri : undefined
        }
        category={categoryName}
        source={article?.source}
        publishedAt={article?.created_at}
        shareCount={articleShareCount}
        onShared={handleShared}
        onReport={() => setIsReportOpen(true)}
        isReported={isReported}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    zIndex: 100,
  },
  loadingMoreWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: Spacing.md,
    padding: Spacing.sm,
  },
  loadingMoreText: {
    fontSize: 13,
    fontFamily: 'Poppins_500Medium',
  },
  circularButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  blur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rightActions: {
    flexDirection: 'row',
  },
  heroContainer: {
    width: '100%',
    height: 420,
  },
  heroImage: {
    flex: 1,
  },
  heroGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 180,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 40,
    backgroundColor: 'inherit',
    borderTopLeftRadius: BorderRadius['2xl'],
    borderTopRightRadius: BorderRadius['2xl'],
    paddingTop: Spacing.sm,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 0,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  offlineBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    color: '#10B981',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginHorizontal: Spacing.sm,
  },
  readTime: {
    fontSize: 14,
    fontFamily: 'Poppins_500Medium',
  },
  headline: {
    fontSize: 24,
    fontFamily: 'Poppins_700Bold',
    lineHeight: 32,
    marginBottom: 10,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  byline: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    marginBottom: 10,
  },
  authorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
  },
  publishedDate: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    marginTop: 0,
  },
  followBtn: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  followBtnText: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  articleBody: {
    flexGrow: 1,
    marginTop: 0,
  },
  leadIn: {
    fontSize: 18,
    fontFamily: 'Poppins_600SemiBold',
    lineHeight: 32,
    marginBottom: Spacing.lg,
    opacity: 0.9,
  },
  bodyParagraph: {
    fontFamily: 'Poppins_400Regular',
    marginBottom: Spacing.md,
  },
  bodyText: {
    fontSize: 17,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 30,
    paddingVertical: 4,
    letterSpacing: 0.3,
    marginBottom: Spacing.lg,
  },
  backButton: {
    marginTop: Spacing.md,
    padding: Spacing.sm,
  },
  adCardContainer: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  adDisclaimer: {
    fontSize: 10,
    fontFamily: 'Poppins_600SemiBold',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  adImage: {
    width: '100%',
    height: 200,
  },
  adContent: {
    padding: 16,
  },
  adTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    marginBottom: 12,
    lineHeight: 22,
  },
  adCtaButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 9999,
    alignSelf: 'flex-start',
  },
  adCtaText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
  },
  sourceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xl,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: 12,
    borderWidth: 1,
  },
  sourceFooterText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Poppins_600SemiBold',
  },
  reportLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 16,
    paddingVertical: 6,
  },
  reportLinkText: {
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
  fontAaText: {
    fontSize: 18,
    fontFamily: 'Poppins_700Bold',
    lineHeight: 22,
  },
  engagementBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    zIndex: 50,
  },
  engagementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  engagementText: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Poppins_500Medium',
  },
});
