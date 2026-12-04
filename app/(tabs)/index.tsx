import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, useWindowDimensions, Animated, ViewToken, ActivityIndicator } from 'react-native';
import { haptics } from '@/utils/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Icon } from '@/components/ui/icons';
import { useCategoryNews } from '@/hooks/useNews';
import { useBookmarks } from '@/hooks/useEngagement';
import { FeedItem } from '@/services/api/news';
import { ImmersiveFeedCard } from '@/components/ImmersiveNewsCard';
import { FeedSkeleton } from '@/components/ui/SkeletonScreens';
import { useTheme } from '@/hooks/useTheme';
import { useImmersiveChrome } from '@/hooks/useImmersiveChrome';
import { useAuthStore } from '@/store/authStore';
import { useShallow } from 'zustand/react/shallow';
import { useReaderFontStore } from '@/store/readerFontStore';
import { CommentsModal } from '@/components/CommentsModal';
import { DistrictPickerModal, SelectedDistrictPayload } from '@/components/DistrictPickerModal';
import { CategoryExplorerModal } from '@/components/CategoryExplorerModal';
import { FontSizeModal } from '@/components/FontSizeModal';
import { useHomeScreen } from '@/hooks/useScreens';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useHomeRefreshStore } from '@/store/homeRefreshStore';
import { useAppAlert } from '@/components/AppAlert';
import { usersApi } from '@/services/api/users';
import { PollItem, normalizePolls } from '@/services/api/polls';
import { interleaveFeed } from '@/utils/feedInterleaver';

const FOR_YOU_ID = 'for-you' as const;
type CategoryId = typeof FOR_YOU_ID | number;

const HOME_SCREEN_PARAMS = { limit: 50 };

export default function HomeScreen() {
  const { colors, isDark, scheme: colorScheme } = useTheme();
  const { featureFlags } = useAppConfig();
  const router = useRouter();

  // Fine-grained primitive & shallow selectors to prevent unnecessary re-renders
  const userDistrict = useAuthStore((s) => s.user?.district);
  const userState = useAuthStore((s) => s.user?.state);
  const userCity = useAuthStore((s) => s.user?.city_name || (s.user as any)?.city);
  const prefDistrictName = useAuthStore((s) => s.cachedPreferences?.district_name);
  const prefStateName = useAuthStore((s) => s.cachedPreferences?.state_name);
  const prefCityName = useAuthStore((s) => s.cachedPreferences?.city_name);
  const prefStateId = useAuthStore((s) => s.cachedPreferences?.state_id ?? s.user?.state_id ?? 1);
  const prefLanguageId = useAuthStore((s) => s.cachedPreferences?.language_id ?? s.user?.language_id ?? 1);
  const updateCachedPreferences = useAuthStore((s) => s.updateCachedPreferences);
  const updateProfileLocal = useAuthStore((s) => s.updateProfileLocal);

  const currentDistrictName = prefDistrictName || userDistrict;
  const currentStateName = prefStateName || userState;
  const currentCityName = prefCityName !== undefined ? prefCityName : (userCity || null);

  const { height: screenHeight } = useWindowDimensions();

  const [isDistrictModalVisible, setIsDistrictModalVisible] = useState(false);
  const [isCategoryModalVisible, setIsCategoryModalVisible] = useState(false);

  const insets = useSafeAreaInsets();
  const isFontModalOpen = useReaderFontStore((s) => s.isModalOpen);
  const closeFontModal = useReaderFontStore((s) => s.closeModal);

  const topBarHeight = 60;
  const categoriesHeight = 46;
  const totalHeaderHeight = insets.top + topBarHeight + categoriesHeight;

  // ─── State ────────────────────────────────────────────────────────────
  const [scrollHeight, setScrollHeight] = useState(screenHeight);
  const [activeCategory, setActiveCategory] = useState<CategoryId>(FOR_YOU_ID);
  const [activeCommentUid, setActiveCommentUid] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  // ─── Home refresh coordination ────────────────────────────────────────
  // The tab bar bumps this id when Home is tapped while already focused.
  const refreshRequestId = useHomeRefreshStore((s) => s.refreshRequestId);
  const { alert, AlertComponent } = useAppAlert();
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  // Ref mutation is synchronous, so a second tap in the same frame cannot
  // start a duplicate refresh before React re-renders.
  const refreshInFlightRef = useRef(false);
  const handleRefreshRef = useRef<() => Promise<void>>(async () => {});

  const params = useLocalSearchParams<{ categoryId?: string }>();

  useEffect(() => {
    if (params.categoryId) {
      const catId = Number(params.categoryId);
      if (!isNaN(catId)) {
        setActiveCategory(catId);
      }
    }
  }, [params.categoryId]);

  useEffect(() => {
    setActiveIndex(0);
    flatListRef.current?.scrollToOffset?.({ offset: 0, animated: false });
  }, [activeCategory]);

  // ─── Data ─────────────────────────────────────────────────────────────
  // Single aggregate endpoint for Home Screen: seeds categories, polls, feed, bookmarks & prefs
  const {
    data: homeScreenData,
    isLoading: isLoadingHomeScreen,
    isError: isErrorHomeScreen,
    refetch: refetchHomeScreen,
    isRefetching: isRefetchingHomeScreen,
  } = useHomeScreen(HOME_SCREEN_PARAMS);

  const categoriesData = useMemo(() => (homeScreenData?.categories ?? [])
    .filter((category) => category.is_active)
    .sort((a, b) => a.display_order - b.display_order), [homeScreenData?.categories]);
  const activePolls = useMemo(
    () => normalizePolls(homeScreenData?.active_polls),
    [homeScreenData?.active_polls]
  );
  const forYouFeed = homeScreenData?.feed;

  // If a refresh removes or deactivates the open category, fall back to the
  // For You tab instead of leaving the header without a selected tab.
  useEffect(() => {
    if (typeof activeCategory !== 'number' || !homeScreenData?.categories) return;
    const stillAvailable = homeScreenData.categories.some(
      (category) => category.id === activeCategory && category.is_active
    );
    if (!stillAvailable) setActiveCategory(FOR_YOU_ID);
  }, [activeCategory, homeScreenData?.categories]);

  // Category tab feed (news + interleaved posts, polls, events, ads, sponsored)
  const {
    data: categoryNewsData = [],
    isLoading: isLoadingCategoryNews,
    isError: isErrorCategoryNews,
    refetch: refetchCategoryNews,
    isRefetching: isRefetchingCategoryNews,
  } = useCategoryNews(
    typeof activeCategory === 'number' ? activeCategory : null,
    prefLanguageId
  );

  const isRefreshing =
    isManualRefreshing || isRefetchingHomeScreen || isRefetchingCategoryNews;

  /**
   * Reloads everything the Home screen renders.
   *
   * The aggregate `/screens/home` query already returns categories, active
   * polls, the For You feed, bookmarks and preferences, and `useHomeScreen`
   * re-seeds each of those caches when the response arrives. When a category
   * tab is open we also refresh that tab's articles so the visible feed
   * updates immediately.
   *
   * The in-flight ref makes this safe to call from repeated taps (or a tap
   * during a pull-to-refresh): concurrent callers are ignored, never queued,
   * so no duplicate API calls are made.
   */
  const handleRefresh = useCallback(async () => {
    if (refreshInFlightRef.current) return;

    refreshInFlightRef.current = true;
    setIsManualRefreshing(true);

    const showFailureAlert = () => {
      alert.error('Refresh failed', 'Unable to load the latest news. Please check your connection and try again.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => { void handleRefreshRef.current(); } },
        ]);
    };

    try {
      // `cancelRefetch: false` reuses an already-running request instead of
      // cancelling and restarting it, so a focus-triggered background fetch
      // cannot turn one refresh into two network calls.
      const [homeResult, categoryResult] = await Promise.all([
        refetchHomeScreen({ cancelRefetch: false }),
        activeCategory === FOR_YOU_ID
          ? Promise.resolve(null)
          : refetchCategoryNews({ cancelRefetch: false }),
      ]);

      const sectionErrors = Object.keys(homeResult.data?.errors ?? {});
      const homeFailed =
        homeResult.isError || Boolean(homeResult.data?.errors?.feed);
      const categoryFailed = Boolean(categoryResult?.isError);

      if (homeFailed || categoryFailed) {
        showFailureAlert();
      } else if (sectionErrors.length > 0) {
        alert.warning('Partly updated', 'Some sections could not be refreshed. Pull down to try again.');
      }
    } catch (error) {
      console.warn('[Home] Refresh failed:', error);
      showFailureAlert();
    } finally {
      refreshInFlightRef.current = false;
      setIsManualRefreshing(false);
    }
  }, [activeCategory, refetchHomeScreen, refetchCategoryNews, alert]);

  // Keep the latest callback reachable from effects, list handlers and the
  // alert's Retry button without re-triggering refreshes on re-render.
  handleRefreshRef.current = handleRefresh;

  // A double tap on the Home tab while already on Home asks for a refresh.
  // Requests raised before this screen mounted are skipped by seeding the ref.
  const lastHandledRefreshRequestRef = useRef(refreshRequestId);
  useEffect(() => {
    if (refreshRequestId === lastHandledRefreshRequestRef.current) return;
    lastHandledRefreshRequestRef.current = refreshRequestId;
    void handleRefreshRef.current();
  }, [refreshRequestId]);

  // Bookmarks - used to show filled/outline bookmark icon
  const { data: rawNewsBookmarks = [] } = useBookmarks('news', false);
  const { data: rawPostBookmarks = [] } = useBookmarks('post', false);

  // ─── Animation & Visibility (via shared useImmersiveChrome hook) ─────────
  const categoryTabRef = useRef<FlatList>(null);
  const isModalOpen = Boolean(activeCommentUid);
  const {
    isShown: isHeaderShown,
    show: showHeader,
    hide: hideHeader,
    toggle: handleToggleUI,
    headerAnim,
    headerOpacity,
    markUserScroll,
    hideOnUserScroll,
  } = useImmersiveChrome({
    autoHideDelayMs: 2500,
    isModalOpen,
    disabled: isLoadingHomeScreen,
  });

  const hideHeaderRef = useRef(hideHeader);
  hideHeaderRef.current = hideHeader;
  const showHeaderRef = useRef(showHeader);
  showHeaderRef.current = showHeader;
  const hideOnUserScrollRef = useRef(hideOnUserScroll);
  hideOnUserScrollRef.current = hideOnUserScroll;

  // A swipe should hide the chrome immediately (same feel as Posts). The
  // timestamp is also what lets onViewableItemsChanged tell a real swipe apart
  // from a spurious viewability event that fires right after a tap.
  const handleScrollBeginDrag = useCallback(() => {
    markUserScroll();
    hideHeaderRef.current?.();
  }, [markUserScroll]);

  const headerTranslateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-(totalHeaderHeight + 60), 0],
  });

  // ─── Derived ──────────────────────────────────────────────────────────

  // "For You" + dynamic categories (no Local)
  const categoryTabs = useMemo(() => {
    const tabs: { id: CategoryId; name: string; color?: string }[] = [
      { id: FOR_YOU_ID, name: 'For You' },
    ];
    categoriesData
      .filter((c) => c.name.toLowerCase() !== 'local')
      .forEach((c) => tabs.push({ id: c.id, name: c.name, color: c.color }));
    return tabs;
  }, [categoriesData]);

  // Bookmarked news_uids for O(1) lookup
  const bookmarkedNewsUids = useMemo(() => {
    const set = new Set<string>();
    rawNewsBookmarks.forEach(b => set.add(String(b.content_uid)));
    rawPostBookmarks.forEach(b => set.add(String(b.content_uid)));
    return set;
  }, [rawNewsBookmarks, rawPostBookmarks]);

  // Feed items to render in the vertical snap list
  const feedItems = useMemo((): FeedItem[] => {
    if (activeCategory === FOR_YOU_ID) {
      if (!forYouFeed) {
        return interleaveFeed([], { polls: activePolls });
      }
      let rawItems: any[] = [];
      if (Array.isArray(forYouFeed)) {
        rawItems = forYouFeed;
      } else if (Array.isArray((forYouFeed as any).items)) {
        rawItems = (forYouFeed as any).items;
      } else if (Array.isArray((forYouFeed as any).data)) {
        rawItems = (forYouFeed as any).data;
      } else if (Array.isArray((forYouFeed as any).news)) {
        rawItems = (forYouFeed as any).news;
      }

      const mapped = rawItems
        .filter((item: any) => item?.type !== 'admob_native')
        .filter((item: any) => {
          if (!featureFlags.enable_ads && (item?.type === 'ad' || item?.type === 'sponsored')) return false;
          if (!featureFlags.enable_polls && item?.type === 'poll') return false;
          return true;
        })
        .map((item: any, idx: number): FeedItem => {
          if (item && item.type && item.data) {
            return item as FeedItem;
          }
          return {
            type: 'news',
            data: item,
            position: idx,
          };
        })
        .filter((item: any) => item?.data);

      return interleaveFeed(mapped, { polls: featureFlags.enable_polls ? activePolls : [] });
    }

    // Category tabs: preserve interleaved feed items (news, posts, polls, events, ads, sponsored)
    let rawCategoryItems: any[] = [];
    if (Array.isArray(categoryNewsData)) {
      rawCategoryItems = categoryNewsData;
    } else if (Array.isArray((categoryNewsData as any)?.items)) {
      rawCategoryItems = (categoryNewsData as any).items;
    } else if (Array.isArray((categoryNewsData as any)?.feed)) {
      rawCategoryItems = (categoryNewsData as any).feed;
    } else if (Array.isArray((categoryNewsData as any)?.news)) {
      rawCategoryItems = (categoryNewsData as any).news;
    } else if (Array.isArray((categoryNewsData as any)?.data)) {
      rawCategoryItems = (categoryNewsData as any).data;
    }

    const mappedCategory = rawCategoryItems
      .filter((item: any) => item?.type !== 'admob_native')
      .filter((item: any) => {
        if (!featureFlags.enable_ads && (item?.type === 'ad' || item?.type === 'sponsored')) return false;
        if (!featureFlags.enable_polls && item?.type === 'poll') return false;
        return true;
      })
      .map((item: any, i: number): FeedItem => {
        if (item && item.type && item.data) {
          return item as FeedItem;
        }
        return {
          type: 'news',
          data: item,
          position: i,
        };
      })
      .filter((item: any) => item?.data);

    return mappedCategory;
  }, [activeCategory, forYouFeed, categoryNewsData, activePolls, featureFlags]);

  const isLoading =
    activeCategory === FOR_YOU_ID ? isLoadingHomeScreen : isLoadingCategoryNews;

  const isError =
    activeCategory === FOR_YOU_ID
      ? isErrorHomeScreen || Boolean(homeScreenData?.errors?.feed)
      : isErrorCategoryNews;



  // ─── Render helpers ───────────────────────────────────────────────────

  const handleSelectDistrict = useCallback(
    async (item: SelectedDistrictPayload) => {
      // 1. Immediately update both cached preferences and user profile locally so UI reflects change with 0 delay
      updateCachedPreferences({
        state_id: item.stateId,
        state_name: item.stateName,
        district_id: item.districtId,
        district_name: item.districtName,
        city_id: item.cityId ?? null,
        city_name: item.cityName ?? null,
      });

      updateProfileLocal({
        state_id: item.stateId,
        state_name: item.stateName,
        state: item.stateName,
        district_id: item.districtId,
        district_name: item.districtName,
        district: item.districtName,
        city_id: item.cityId ?? null,
        city_name: item.cityName ?? null,
      });

      // Gather safe category_ids and language_id
      const cachedPrefs = useAuthStore.getState().cachedPreferences;
      const userObj = useAuthStore.getState().user;
      const validCategoryIds: number[] =
        Array.isArray(cachedPrefs?.category_ids) && cachedPrefs.category_ids.length > 0
          ? cachedPrefs.category_ids
          : Array.isArray(cachedPrefs?.categories) && cachedPrefs.categories.length > 0
            ? cachedPrefs.categories.map((c: any) => c.id ?? c.category_id).filter(Boolean)
            : Array.isArray(userObj?.category_ids) && userObj.category_ids.length > 0
              ? userObj.category_ids
              : [1, 2, 3, 4];
      const safeLanguageId = cachedPrefs?.language_id ?? userObj?.language_id ?? 1;

      // 2. Persist to backend and wait for confirmation BEFORE refetching
      try {
        const [updatedPrefs] = await Promise.all([
          usersApi.updatePreferences({
            state_id: item.stateId,
            district_id: item.districtId,
            city_id: item.cityId ?? null,
            language_id: safeLanguageId,
            category_ids: validCategoryIds,
          }),
          usersApi.updateMe({
            state_id: item.stateId,
            district_id: item.districtId,
            city_id: item.cityId ?? null,
          }).catch((err) => {
            console.warn('[handleSelectDistrict] updateMe non-fatal:', err);
            return null;
          }),
        ]);

        if (updatedPrefs) {
          updateCachedPreferences(updatedPrefs);
        }
      } catch (prefErr: any) {
        console.error(
          '[handleSelectDistrict] Failed to update preferences:',
          prefErr?.response?.data || prefErr?.message || prefErr
        );
      }

      // 3. Refetch the feed to load local news for newly selected district AFTER server has persisted
      void refetchHomeScreen();
    },
    [updateCachedPreferences, updateProfileLocal, refetchHomeScreen]
  );

  const handleOpenComments = useCallback((uid: string) => {
    setActiveCommentUid(uid);
  }, []);

  const handleCloseComments = useCallback(() => {
    setActiveCommentUid(null);
  }, []);

  const handleOpenArticle = useCallback(
    (uid: string, type: 'news' | 'post') => {
      if (!uid) return;
      const path = type === 'post' ? `/posts/${uid}` : `/news/${uid}`;
      router.push(path as any);
    },
    [router]
  );

  const lastActiveIndexRef = useRef(0);

  // If the measured feed height changes (first layout correction, rotation),
  // re-pin to the current card so the next snap lands on a real page boundary
  // instead of stranding the user between two cards.
  const lastScrollHeightRef = useRef(scrollHeight);
  useEffect(() => {
    if (lastScrollHeightRef.current === scrollHeight) return;
    lastScrollHeightRef.current = scrollHeight;
    const index = lastActiveIndexRef.current;
    if (index > 0) {
      flatListRef.current?.scrollToOffset({ offset: index * scrollHeight, animated: false });
    }
  }, [scrollHeight]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        const nextIndex = viewableItems[0].index;
        if (nextIndex !== lastActiveIndexRef.current) {
          lastActiveIndexRef.current = nextIndex;
          setActiveIndex(nextIndex);
          haptics.tap();
          // Auto-hide header and footer when the user swipes to another card.
          // Guarded against spurious viewability callbacks so the chrome is
          // never hidden immediately after the user taps to reveal it.
          hideOnUserScrollRef.current?.();
        }
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
    waitForInteraction: false,
  }).current;

  const renderFeedItem = useCallback(
    ({ item, index }: { item: FeedItem; index: number }) => {
      const newsUid = (item.data as any)?.news_uid || (item.data as any)?.post_uid;
      const isBookmarked = newsUid ? bookmarkedNewsUids.has(String(newsUid)) : false;
      const isActive = index === activeIndex;

      return (
        <ImmersiveFeedCard
          item={item}
          containerHeight={scrollHeight}
          isBookmarked={isBookmarked}
          isActive={isActive}
          onOpenComments={handleOpenComments}
          onOpenArticle={handleOpenArticle}
          onToggleUI={handleToggleUI}
        />
      );
    },
    [scrollHeight, bookmarkedNewsUids, activeIndex, handleOpenComments, handleOpenArticle, handleToggleUI]
  );

  const keyExtractor = useCallback((item: FeedItem, index: number) => {
    const uid =
      (item.data as any)?.news_uid ||
      (item.data as any)?.post_uid ||
      (item.data as any)?.poll_uid ||
      (item.data as any)?.ad_id ||
      (item.data as any)?.id;
    return uid ? `${item.type}-${uid}` : `${item.type}-${index}`;
  }, []);

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: scrollHeight,
      offset: scrollHeight * index,
      index,
    }),
    [scrollHeight]
  );

  // Stable renderItem for the header category tabs (was an inline arrow,
  // recreated on every HomeScreen render).
  const renderCategoryTab = useCallback(
    ({ item: tab, index }: { item: { id: CategoryId; name: string; color?: string }; index: number }) => {
      const isActive = activeCategory === tab.id;
      const activeColor = tab.color || colors.primary;
      return (
        <TouchableOpacity
          style={styles.tab}
          onPress={() => {
            setActiveCategory(tab.id);
            categoryTabRef.current?.scrollToIndex({
              index,
              animated: true,
              viewPosition: 0.5,
            });
          }}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              {
                color: isActive ? activeColor : colors.textSecondary,
                fontWeight: isActive ? '700' : '500',
              },
            ]}
          >
            {tab.name}
          </Text>
          {isActive && (
            <View
              style={[
                styles.tabIndicator,
                { backgroundColor: activeColor },
              ]}
            />
          )}
        </TouchableOpacity>
      );
    },
    [activeCategory, colors]
  );

  // ─── Render ───────────────────────────────────────────────────────────

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar
        style={isDark ? 'light' : 'dark'}
        translucent
        backgroundColor="transparent"
      />

      {/* ── Animated Floating Header ─────────────────────────────────── */}
      <Animated.View
        pointerEvents={isHeaderShown ? 'auto' : 'none'}
        style={[
          styles.animatedHeader,
          {
            transform: [{ translateY: headerTranslateY }],
            opacity: headerOpacity,
            backgroundColor: isDark ? 'rgba(18, 18, 26, 0.95)' : 'rgba(255, 255, 255, 0.95)',
            borderBottomColor: colors.border,
            paddingTop: insets.top,
          },
        ]}
      >
        {/* Top bar */}
        <View
          style={[
            styles.topBar,
            { borderBottomColor: colors.border },
          ]}
        >
          <View style={styles.topLeftBox} />

          <View style={styles.headerCenter}>
            <Text style={[styles.appName, { color: colors.text }]}>
              <Text style={{ fontFamily: 'Poppins_700Bold' }}>City News </Text>
              <Text
                style={{
                  fontFamily: 'Poppins_700Bold',
                  color: isDark ? '#818CF8' : colors.primary,
                }}
              >
                Telugu
              </Text>
            </Text>
            <TouchableOpacity
              style={styles.locationRow}
              activeOpacity={0.7}
              onPress={() => setIsDistrictModalVisible(true)}
            >
              <Icon
                name="location-sharp"
                size={12}
                color={isDark ? '#818CF8' : colors.primary}
              />
              <Text
                style={[styles.locationText, { color: colors.textSecondary }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {(() => {
                  if (currentCityName && currentDistrictName) {
                    if (currentCityName.trim().toLowerCase() === currentDistrictName.trim().toLowerCase()) {
                      return `${currentDistrictName.toUpperCase()}, ${currentStateName?.toUpperCase() ?? ''}`;
                    }
                    return `${currentCityName.toUpperCase()}, ${currentDistrictName.toUpperCase()}`;
                  }
                  if (currentDistrictName) return `${currentDistrictName.toUpperCase()}, ${currentStateName?.toUpperCase() ?? ''}`;
                  if (currentStateName) return currentStateName.toUpperCase();
                  return 'SELECT LOCATION';
                })()}
              </Text>
              <Icon
                name="chevron-down"
                size={11}
                color={colors.textTertiary}
                style={{ marginLeft: 2 }}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.iconBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.05)'
                  : 'rgba(70,72,212,0.05)',
              },
            ]}
            onPress={() => router.push('/(tabs)/notifications')}
          >
            <Icon
              name="notifications-outline"
              size={22}
              color={colors.text}
            />
            <View style={styles.notifDot} />
          </TouchableOpacity>
        </View>

        {/* Dynamic category tabs */}
        <View
          style={[styles.tabsContainer, { borderBottomColor: colors.border }]}
        >
          <View style={styles.tabsRowWithGrid}>
            <FlatList
              ref={categoryTabRef}
              style={{ flex: 1 }}
              data={categoryTabs}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsContent}
              keyExtractor={(t) => String(t.id)}
              onScrollToIndexFailed={() => { }}
              renderItem={renderCategoryTab}
            />

            {/* Grid Topic Explorer Button (Way2News style) */}
            <TouchableOpacity
              style={[
                styles.categoryGridBtn,
                {
                  backgroundColor: isDark ? '#161622' : '#F1F5F9',
                  borderColor: colors.border,
                },
              ]}
              onPress={() => {
                haptics.tap();
                setIsCategoryModalVisible(true);
              }}
              activeOpacity={0.8}
            >
              <Icon name="grid-outline" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>

      {/* Refresh feedback: keeps the current feed visible while new content
          loads, instead of falling back to the initial skeleton. */}
      {isManualRefreshing && (
        <View
          pointerEvents="none"
          style={[styles.refreshPillWrap, { top: totalHeaderHeight + 12 }]}
        >
          <View
            style={[
              styles.refreshPill,
              {
                backgroundColor: isDark ? 'rgba(24, 24, 34, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                borderColor: colors.border,
                shadowColor: isDark ? '#000000' : '#4648D4',
              },
            ]}
          >
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.refreshPillText, { color: colors.text }]}>
              Refreshing latest news…
            </Text>
          </View>
        </View>
      )}

      {/* ── Feed ────────────────────────────────────────────────────── */}
      <View
        style={styles.feedWrapper}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && Math.abs(h - scrollHeight) > 1) {
            setScrollHeight(h);
          }
        }}
      >
        {isLoading ? (
          <FeedSkeleton colorScheme={colorScheme ?? 'light'} />
        ) : isError ? (
          <View style={styles.centered}>
            <Icon
              name="alert-circle-outline"
              size={48}
              color="#EF4444"
            />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Oops! Something went wrong
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Failed to load the feed. Pull down to retry or explore categories.
            </Text>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                onPress={handleRefresh}
                activeOpacity={0.8}
              >
                <Icon name="refresh" size={16} color="#FFF" />
                <Text style={styles.actionBtnText}>Try Again</Text>
              </TouchableOpacity>
              {categoriesData.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.1)'
                        : '#EEF2FF',
                    },
                  ]}
                  onPress={() => setActiveCategory(categoriesData[0].id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      { color: isDark ? '#FFF' : colors.primary },
                    ]}
                  >
                    Explore {categoriesData[0].name}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : feedItems.length === 0 ? (
          <View style={styles.centered}>
            <Icon
              name="newspaper-outline"
              size={48}
              color={colors.textTertiary}
            />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No stories yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Check back later or explore other categories
            </Text>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                onPress={handleRefresh}
                activeOpacity={0.8}
              >
                <Icon name="refresh" size={16} color="#FFF" />
                <Text style={styles.actionBtnText}>Refresh</Text>
              </TouchableOpacity>
              {categoriesData.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.1)'
                        : '#EEF2FF',
                    },
                  ]}
                  onPress={() => setActiveCategory(categoriesData[0].id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      { color: isDark ? '#FFF' : colors.primary },
                    ]}
                  >
                    View {categoriesData[0].name}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={feedItems}
            keyExtractor={keyExtractor}
            renderItem={renderFeedItem}
            style={{ height: scrollHeight, flexGrow: 0, flexShrink: 0 }}
            pagingEnabled={true}
            snapToInterval={scrollHeight}
            snapToAlignment="start"
            disableIntervalMomentum
            showsVerticalScrollIndicator={false}
            decelerationRate="fast"
            bounces={false}
            getItemLayout={getItemLayout}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            onScrollBeginDrag={handleScrollBeginDrag}
            onMomentumScrollBegin={markUserScroll}
            initialNumToRender={2}
            maxToRenderPerBatch={3}
            windowSize={5}
            updateCellsBatchingPeriod={50}
            removeClippedSubviews={false}
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
          />
        )}
      </View>

      {/* Conditional Modals: mounted only when open to prevent Android ViewGroup index mismatch */}
      {Boolean(activeCommentUid) && (
        <CommentsModal
          visible={Boolean(activeCommentUid)}
          onClose={handleCloseComments}
          newsUid={activeCommentUid || ''}
        />
      )}

      {isDistrictModalVisible && (
        <DistrictPickerModal
          visible={isDistrictModalVisible}
          onClose={() => setIsDistrictModalVisible(false)}
          currentDistrictName={currentDistrictName}
          currentCityName={currentCityName}
          currentStateId={prefStateId}
          onSelectDistrict={handleSelectDistrict}
          onOpenAdvancedSettings={() => router.push('/(tabs)/settings-location')}
        />
      )}

      {isCategoryModalVisible && (
        <CategoryExplorerModal
          visible={isCategoryModalVisible}
          onClose={() => setIsCategoryModalVisible(false)}
          categories={categoryTabs}
          activeCategoryId={activeCategory}
          onSelectCategory={(id) => {
            setActiveCategory(id);
            const idx = categoryTabs.findIndex((c) => c.id === id);
            if (idx >= 0) {
              categoryTabRef.current?.scrollToIndex({
                index: idx,
                animated: true,
                viewPosition: 0.5,
              });
            }
          }}
        />
      )}

      {isFontModalOpen && (
        <FontSizeModal
          visible={isFontModalOpen}
          onClose={closeFontModal}
        />
      )}

      {AlertComponent}
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: { flex: 1 },
  refreshPillWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 90,
  },
  refreshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 5,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  refreshPillText: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  animatedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 60,
    borderBottomWidth: 1,
  },
  topLeftBox: {
    width: 40,
    height: 40,
  },
  headerCenter: { alignItems: 'center' },
  appName: {
    fontSize: 21,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: -0.4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  locationText: {
    fontSize: 10,
    fontFamily: 'Poppins_600SemiBold',
    letterSpacing: 1.0,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1,
    borderColor: '#fff',
  },
  tabsContainer: { borderBottomWidth: 1, paddingVertical: 4 },
  tabsRowWithGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryGridBtn: {
    width: 36,
    height: 32,
    borderRadius: 8,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  tabsContent: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 20,
    height: 40,
  },
  tab: {
    height: '100%',
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 4,
    paddingBottom: 6,
  },
  tabText: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
    letterSpacing: -0.2,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  feedWrapper: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'Poppins_500Medium',
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 24,
  },
  actionBtnText: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    color: '#FFFFFF',
  },
});
