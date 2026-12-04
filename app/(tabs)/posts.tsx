import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  TextInput,
  Platform,
  ScrollView,
  Animated,
  ViewToken,
  AppState,
  AppStateStatus,
} from 'react-native';
import { haptics } from '@/utils/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { Icon, type IconName } from '@/components/ui/icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PostsSkeleton } from '@/components/ui/SkeletonScreens';
import { useBookmarks } from '@/hooks/useEngagement';
import { useCommunityScreen } from '@/hooks/useScreens';
import { PostCard } from '@/components/PostCard';
import { PostCommentsModal } from '@/components/PostCommentsModal';
import { CreatePostModal } from '@/components/CreatePostModal';
import { useAuthStore } from '@/store/authStore';
import { useBlockedUsersStore } from '@/store/blockedUsersStore';
import { useTabBarStore } from '@/store/tabBarStore';
import { useFollowingFeed } from '@/hooks/useFollow';
import { useRouter } from 'expo-router';
import { useImmersiveChrome } from '@/hooks/useImmersiveChrome';
import { isInvalidOrMockImageUrl } from '@/utils/imageResolver';
import { type Post } from '@/services/api/posts';

type FilterCategory = 'all' | 'following' | 'trending' | 'issues' | 'discussions' | 'events';

const POSTS_HINT_SHOWN_KEY = '@city_news_posts_chrome_hint_shown';

const FILTER_TABS: { key: FilterCategory; label: string; icon: IconName }[] = [
  { key: 'all', label: 'All', icon: 'apps-outline' },
  { key: 'following', label: 'Following', icon: 'people-outline' },
  { key: 'trending', label: 'Trending', icon: 'flame-outline' },
  { key: 'issues', label: 'Local Issues', icon: 'alert-circle-outline' },
  { key: 'discussions', label: 'Discussions', icon: 'chatbubbles-outline' },
  { key: 'events', label: 'Events', icon: 'calendar-outline' },
];

export default function PostsScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const router = useRouter();

  // ─── Zustand v5 fine-grained selectors (prevent re-render loops) ───────────
  const currentUserId = useAuthStore((s) => s.user?.user_uid);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userDistrict = useAuthStore((s) => s.user?.district || s.user?.state || 'Your Neighborhood');
  const blockedById = useBlockedUsersStore((s) => s.blockedById);

  // AppState tracking for auto-pausing video
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  // ─── Single Source of Truth for Page Height ───────────────────────────────
  // Because the bar now hides, size each page from the list container's measured
  // onLayout height, with NO tab bar height subtracted, the same way Home does.
  // This also removes the empty black band at the bottom.
  const measuredTabBarHeight = useTabBarStore((s) => s.height);
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : (Platform.OS === 'android' ? 16 : 0));
  const fallbackTabBarHeight = 58 + bottomInset;
  const effectiveTabBarHeight = measuredTabBarHeight > 0 ? measuredTabBarHeight : fallbackTabBarHeight;
  // Resting position for the PostCard overlays (author meta + action rail):
  // just clear of the home indicator / nav-bar inset. The tab-bar clearance is
  // added on top as an ANIMATED lift (see contentBottomLift) so the overlays
  // glide down with the chrome instead of leaving a blank strip when it hides.
  const contentBottomOffset = bottomInset + 16;
  const [containerHeight, setContainerHeight] = useState(0);
  const pageHeight = Math.max(1, containerHeight);

  // ─── Feed & Queries ────────────────────────────────────────────────────────
  const {
    data: communityPages,
    isLoading: isLoadingCommunityAggregate,
    isRefetching,
    isError: isFeedError,
    refetch: refetchCommunityScreen,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useCommunityScreen({ limit: 30 });
  const communityScreenData = communityPages?.pages[0];

  // Observe the cache seeded by the aggregate and updated by bookmark
  // mutations without starting another initial network request.
  const { data: postBookmarks = [] } = useBookmarks('post', false);

  const isLoading = isLoadingCommunityAggregate || containerHeight === 0;

  const refetch = useCallback(() => {
    refetchCommunityScreen();
  }, [refetchCommunityScreen]);

  // Aggregate all pages of posts
  const allPosts: Post[] = useMemo(
    () => communityPages?.pages.flatMap((page) => page.feed?.posts ?? []) ?? [],
    [communityPages]
  );

  const bookmarkedPostUids = useMemo(
    () => new Set(postBookmarks.map((b: any) => b.content_uid || b.post_uid)),
    [postBookmarks]
  );

  const rawTrendingList: string[] = useMemo(() => {
    const list = communityScreenData?.trending_hashtags ?? [];
    if (list && list.length > 0) {
      return list.map((item: any) =>
        typeof item === 'string' ? item.replace(/^#/, '') : String(item?.tag || item?.name || item).replace(/^#/, '')
      );
    }
    return ['Hyderabad', 'LocalIssues', 'CivicNews', 'RoadSafety', 'CommunityHelp'];
  }, [communityScreenData?.trending_hashtags]);

  // ─── Filter & Search State ─────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const {
    data: followingPosts = [],
    isLoading: isLoadingFollowing,
    refetch: refetchFollowing,
  } = useFollowingFeed(isAuthenticated && activeTab === 'following');

  // Filter posts based on active category, search query, selected tag, and blocked users
  const filteredPosts = useMemo(() => {
    const baseList = activeTab === 'following' ? followingPosts : allPosts;
    let result = baseList.filter((p) => !p.user_uid || !blockedById[p.user_uid]);

    // Filter by selected tag
    if (selectedTag) {
      const cleanTag = selectedTag.toLowerCase().replace(/^#/, '');
      result = result.filter((p) => {
        const text = (p.content || '').toLowerCase();
        const tags = (p.hashtags || []).map((t) => String(t).toLowerCase().replace(/^#/, ''));
        return text.includes(`#${cleanTag}`) || text.includes(cleanTag) || tags.includes(cleanTag);
      });
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((p) => {
        const content = (p.content || '').toLowerCase();
        const author = (p.user_display_name || p.user_name || '').toLowerCase();
        return content.includes(q) || author.includes(q);
      });
    }

    // Filter by Category Tab
    switch (activeTab) {
      case 'trending':
        result.sort((a, b) => {
          const scoreA = (a.like_count || 0) * 2 + (a.comment_count || 0) * 3 + (a.share_count || 0);
          const scoreB = (b.like_count || 0) * 2 + (b.comment_count || 0) * 3 + (b.share_count || 0);
          return scoreB - scoreA;
        });
        break;

      case 'issues':
        result = result.filter((p) => {
          const text = (p.content || '').toLowerCase();
          const issueKeywords = [
            'issue', 'problem', 'road', 'pothole', 'water', 'power',
            'electricity', 'garbage', 'traffic', 'complaint', 'repair', 'broken', 'help',
          ];
          return issueKeywords.some((kw) => text.includes(kw));
        });
        break;

      case 'discussions':
        result = result.filter((p) => {
          const text = (p.content || '').toLowerCase();
          return text.includes('?') || text.includes('discussion') || text.includes('opinion') || text.includes('think') || text.includes('anyone');
        });
        break;

      case 'events':
        result = result.filter((p) => {
          const text = (p.content || '').toLowerCase();
          const eventKeywords = ['event', 'meetup', 'festival', 'celebration', 'fair', 'exhibition', 'schedule', 'venue'];
          return eventKeywords.some((kw) => text.includes(kw));
        });
        break;

      case 'following':
      case 'all':
      default:
        break;
    }

    return result;
  }, [allPosts, followingPosts, activeTab, searchQuery, selectedTag, blockedById]);

  // ─── Paging & Viewability ──────────────────────────────────────────────────
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList<Post>>(null);
  const lastActiveIndexRef = useRef(0);

  // Preload next/prev page's images
  useEffect(() => {
    if (filteredPosts.length === 0) return;
    const nextItem = filteredPosts[activeIndex + 1];
    if (nextItem?.image_url && !isInvalidOrMockImageUrl(nextItem.image_url)) {
      Image.prefetch(nextItem.image_url);
    }
    const prevItem = filteredPosts[activeIndex - 1];
    if (prevItem?.image_url && !isInvalidOrMockImageUrl(prevItem.image_url)) {
      Image.prefetch(prevItem.image_url);
    }
  }, [activeIndex, filteredPosts]);

  // Reset to first post when changing filter chip or search
  const handleTabChange = useCallback((key: FilterCategory) => {
    setActiveTab(key);
    setActiveIndex(0);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  // ─── Modal & Sheet States ──────────────────────────────────────────────────
  const [selectedPostUid, setSelectedPostUid] = useState<string | null>(null);
  const [isCommentsVisible, setIsCommentsVisible] = useState(false);
  const [commentCountDeltas, setCommentCountDeltas] = useState<Record<string, number>>({});

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // ─── Animation & Visibility (via shared useImmersiveChrome hook) ───────────
  const isModalOpen = isCommentsVisible || isCreateModalOpen || isSearchActive;
  const {
    isShown: isChromeShown,
    show: showChrome,
    hide: hideChrome,
    toggle: toggleChrome,
    headerAnim,
    headerOpacity,
    markUserScroll,
    hideOnUserScroll,
  } = useImmersiveChrome({
    autoHideDelayMs: 2500,
    isModalOpen,
  });

  const hideChromeRef = useRef(hideChrome);
  hideChromeRef.current = hideChrome;
  const showChromeRef = useRef(showChrome);
  showChromeRef.current = showChrome;
  const hideOnUserScrollRef = useRef(hideOnUserScroll);
  hideOnUserScrollRef.current = hideOnUserScroll;

  const handleScrollBeginDrag = useCallback(() => {
    markUserScroll();
    hideChromeRef.current?.();
  }, [markUserScroll]);

  // Lift the PostCard overlays up by exactly the tab-bar clearance while the
  // chrome is visible. headerAnim is 0 when hidden → 1 when shown, and it is
  // driven with useNativeDriver, so a translateY transform (not `bottom`) is
  // the only way to follow it on the native thread.
  const contentBottomLift = useMemo(
    () =>
      headerAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -(effectiveTabBarHeight - bottomInset)],
      }),
    [headerAnim, effectiveTabBarHeight, bottomInset],
  );

  // ─── One-Time Hint for Hidden Menu ─────────────────────────────────────────
  const [showMenuHint, setShowMenuHint] = useState(false);
  const hintOpacity = useRef(new Animated.Value(0)).current;
  const hintDismissedRef = useRef(false);
  const hintTimerRef = useRef<NodeJS.Timeout | null>(null);

  const dismissMenuHint = useCallback(() => {
    if (hintDismissedRef.current) return;
    hintDismissedRef.current = true;
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    Animated.timing(hintOpacity, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setShowMenuHint(false);
    });
    AsyncStorage.setItem(POSTS_HINT_SHOWN_KEY, 'true');
  }, [hintOpacity]);

  const dismissMenuHintRef = useRef(dismissMenuHint);
  dismissMenuHintRef.current = dismissMenuHint;

  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(POSTS_HINT_SHOWN_KEY)
      .then((val) => {
        if (!val && isMounted) {
          setShowMenuHint(true);
          Animated.timing(hintOpacity, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }).start();

          hintTimerRef.current = setTimeout(() => {
            dismissMenuHintRef.current();
          }, 3000);
        }
      })
      ;

    return () => {
      isMounted = false;
      if (hintTimerRef.current) {
        clearTimeout(hintTimerRef.current);
      }
    };
  }, [hintOpacity]);

  const handleToggleUI = useCallback(() => {
    dismissMenuHintRef.current();
    toggleChrome();
  }, [toggleChrome]);

  // ─── Paging & Viewability ──────────────────────────────────────────────────
  // Stable viewable items changed handler: when user swipes to a new post, hide header overlay and tab bar
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        const nextIndex = viewableItems[0].index;
        if (nextIndex !== lastActiveIndexRef.current) {
          lastActiveIndexRef.current = nextIndex;
          setActiveIndex(nextIndex);
          haptics.tap();
          // Dismiss one-time menu hint on first swipe
          dismissMenuHintRef.current();
          // Auto-hide the chrome, but only for genuine swipes. Viewability
          // also fires for data refreshes / layout changes, and a late event
          // used to hide the chrome right after the user tapped to show it.
          hideOnUserScrollRef.current?.();
        }
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  // ─── Comments & Real-Time Count Overrides ──────────────────────────────────
  const handleOpenComments = useCallback((postUid: string) => {
    setSelectedPostUid(postUid);
    setIsCommentsVisible(true);
  }, []);

  const handleCloseComments = useCallback(() => {
    setIsCommentsVisible(false);
    setSelectedPostUid(null);
  }, []);

  const handleCommentAdded = useCallback((postUid: string) => {
    setCommentCountDeltas((prev) => ({
      ...prev,
      [postUid]: (prev[postUid] || 0) + 1,
    }));
  }, []);

  const handleSelectHashtag = useCallback((tag: string) => {
    const clean = tag.replace(/^#/, '');
    setSelectedTag((prev) => (prev === clean ? null : clean));
    setActiveIndex(0);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const openCreateModal = () => {
    setIsCreateModalOpen(true);
  };

  // ─── Infinite Scroll Load More ─────────────────────────────────────────────
  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // ─── Stable renderItem & Layouts ───────────────────────────────────────────
  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: pageHeight,
      offset: pageHeight * index,
      index,
    }),
    [pageHeight]
  );

  const keyExtractor = useCallback((item: Post, index: number) => {
    return item.post_uid || `post-${item.id || index}`;
  }, []);

  const renderPostItem = useCallback(
    ({ item, index }: { item: Post; index: number }) => {
      const isCardActive = index === activeIndex;
      const isBookmarked = bookmarkedPostUids.has(item.post_uid);
      const delta = commentCountDeltas[item.post_uid] || 0;
      const countOverride = delta > 0 ? (item.comment_count || 0) + delta : undefined;

      return (
        <PostCard
          post={item}
          itemHeight={pageHeight}
          isActive={isCardActive}
          isFocused={isFocused}
          appState={appState}
          isBookmarked={isBookmarked}
          onOpenComments={handleOpenComments}
          onSelectHashtag={handleSelectHashtag}
          onToggleUI={handleToggleUI}
          currentUserId={currentUserId}
          commentCountOverride={countOverride}
          bottomOffset={contentBottomOffset}
          bottomLift={contentBottomLift}
        />
      );
    },
    [
      activeIndex,
      isFocused,
      appState,
      pageHeight,
      bookmarkedPostUids,
      commentCountDeltas,
      handleOpenComments,
      handleSelectHashtag,
      handleToggleUI,
      currentUserId,
      contentBottomOffset,
      contentBottomLift,
    ]
  );

  // ─── Header Overlay Interpolations ─────────────────────────────────────────
  const headerTranslateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-160, 0],
  });

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 0 && Math.abs(h - containerHeight) > 1) {
          setContainerHeight(h);
        }
      }}
    >
      <StatusBar style="light" />

      {/* ─── Translucent Top Header Overlay ───────────────────────────────── */}
      <Animated.View
        style={[
          styles.headerOverlay,
          {
            paddingTop: Math.max(insets.top, 14),
            opacity: headerOpacity,
            transform: [{ translateY: headerTranslateY }],
          },
        ]}
        pointerEvents={isChromeShown ? 'box-none' : 'none'}
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.85)', 'rgba(0,0,0,0.48)', 'rgba(0,0,0,0.0)']}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />

        {/* Top Header Row: Community Title + Neighborhood Pill + Search */}
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.headerTitle}>Community</Text>
            <View style={styles.neighborhoodPill}>
              <Icon name="location" size={12} color="#60A5FA" />
              <Text style={styles.neighborhoodPillText} numberOfLines={1}>
                {userDistrict}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerCreateButton}
              onPress={() => openCreateModal()}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Create community post"
            >
              <Icon name="add" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.searchIconButton,
                isSearchActive && { backgroundColor: 'rgba(255, 255, 255, 0.28)' },
              ]}
              onPress={() => {
                setIsSearchActive((v) => !v);
                if (isSearchActive) setSearchQuery('');
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon
                name={isSearchActive ? 'close' : 'search'}
                size={18}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar Input (toggled open) */}
        {isSearchActive && (
          <View style={styles.searchBarWrapper}>
            <Icon name="search" size={15} color="rgba(255,255,255,0.7)" style={{ marginRight: 6 }} />
            <TextInput
              style={styles.searchBarInput}
              placeholder="Search posts, topics, members..."
              placeholderTextColor="rgba(255,255,255,0.55)"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Icon name="close-circle" size={16} color="rgba(255,255,255,0.7)" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Filter Chips Horizontal Row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsScroll}
        >
          {FILTER_TABS.map((tab) => {
            const isSelected = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.filterTabPill,
                  isSelected && styles.filterTabPillActive,
                ]}
                onPress={() => handleTabChange(tab.key)}
                activeOpacity={0.75}
              >
                <Icon
                  name={tab.icon}
                  size={13}
                  color={isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.85)'}
                  style={styles.filterTabIcon}
                />
                <Text
                  style={[
                    styles.filterTabLabel,
                    isSelected && styles.filterTabLabelActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Selected Hashtag Filter Indicator */}
        {selectedTag && (
          <View style={styles.activeTagBanner}>
            <View style={styles.activeTagLeft}>
              <Icon name="pricetag" size={13} color="#60A5FA" />
              <Text style={styles.activeTagText}>#{selectedTag}</Text>
            </View>
            <TouchableOpacity onPress={() => setSelectedTag(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="close-circle" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>

      {/* ─── Main Paged FlatList Feed ─────────────────────────────────────── */}
      {isLoading ? (
        // Skeleton Loading State
        <View style={[styles.skeletonContainer, { height: pageHeight || '100%' }]}>
          <PostsSkeleton style={{ alignSelf: 'stretch' }} />
        </View>
      ) : isFeedError && filteredPosts.length === 0 ? (
        // Error State with Retry
        <View style={[styles.errorStateContainer, { height: pageHeight }]}>
          <Icon name="alert-circle-outline" size={56} color="#EF4444" />
          <Text style={styles.errorTitle}>Unable to load posts</Text>
          <Text style={styles.errorSubtitle}>Please check your internet connection and try again.</Text>
          <TouchableOpacity style={styles.retryButton} onPress={refetch} activeOpacity={0.85}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredPosts.length === 0 ? (
        // Friendly Empty State
        <View style={[styles.emptyContainer, { height: pageHeight }]}>
          <Icon
            name={activeTab === 'following' ? 'people-outline' : 'chatbubbles-outline'}
            size={60}
            color="rgba(255,255,255,0.35)"
          />
          <Text style={styles.emptyTitle}>
            {activeTab === 'following'
              ? isLoadingFollowing
                ? 'Loading following feed...'
                : isAuthenticated
                  ? 'No posts from followed creators'
                  : 'Sign in to see Following feed'
              : searchQuery || selectedTag
                ? 'No matching posts found'
                : 'No posts in your area yet'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {activeTab === 'following'
              ? isAuthenticated
                ? 'Follow local creators in Discover to see their posts here.'
                : 'Sign in with Google to follow creators and personalize this feed.'
              : searchQuery || selectedTag
                ? 'Try adjusting your search query or removing filters.'
                : 'Be the first to share an update, question, or news with your local community!'}
          </Text>
          <TouchableOpacity
            style={styles.emptyCreateButton}
            onPress={() => {
              if (activeTab === 'following') {
                if (!isAuthenticated) {
                  router.push('/(auth)/login');
                } else {
                  router.push('/(tabs)/discover');
                }
              } else if (searchQuery || selectedTag) {
                setSearchQuery('');
                setSelectedTag(null);
                setActiveTab('all');
              } else {
                openCreateModal();
              }
            }}
            activeOpacity={0.85}
          >
            <Icon
              name={activeTab === 'following' ? 'compass-outline' : 'add'}
              size={18}
              color="#FFFFFF"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.emptyCreateButtonText}>
              {activeTab === 'following'
                ? isAuthenticated
                  ? 'Discover Creators'
                  : 'Sign In'
                : searchQuery || selectedTag
                  ? 'Clear Filters'
                  : 'Create post'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          style={{ height: pageHeight, flexGrow: 0, flexShrink: 0 }}
          data={filteredPosts}
          keyExtractor={keyExtractor}
          renderItem={renderPostItem}
          pagingEnabled
          snapToInterval={pageHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          getItemLayout={getItemLayout}
          windowSize={3}
          removeClippedSubviews={false}
          maxToRenderPerBatch={2}
          initialNumToRender={1}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.5}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onScrollBeginDrag={handleScrollBeginDrag}
          onMomentumScrollBegin={markUserScroll}
          bounces={true}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor="#FFFFFF"
              colors={['#6366F1']}
            />
          }
        />
      )}

      {/* ─── One-Time Hint for Hidden Menu (Above Action Area) ── */}
      {showMenuHint && (
        <Animated.View
          style={[
            styles.menuHintContainer,
            {
              bottom: contentBottomOffset + 140,
              opacity: hintOpacity,
              transform: [{ translateY: contentBottomLift }],
            },
          ]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            style={styles.menuHintPill}
            onPress={dismissMenuHint}
            activeOpacity={0.8}
            accessible={true}
            accessibilityRole="alert"
            accessibilityLabel="Tap to show menu"
            accessibilityHint="Tap anywhere to reveal navigation bar and header"
          >
            <Icon name="sparkles" size={13} color="#818CF8" />
            <Text style={styles.menuHintText}>Tap to show menu</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* ─── Comments Bottom Sheet ───────────────────────────────────────── */}
      <PostCommentsModal
        visible={isCommentsVisible}
        onClose={handleCloseComments}
        postUid={selectedPostUid}
        onCommentAdded={handleCommentAdded}
      />

      {/* ─── Composer Sheet Modal ────────────────────────────────────────── */}
      <CreatePostModal
        visible={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={() => refetch()}
        suggestedTags={rawTrendingList}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1120',
    overflow: 'hidden',
  },

  // ─── Translucent Top Header Overlay ─────────────────────────────────────────
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    paddingBottom: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  neighborhoodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    gap: 3,
  },
  neighborhoodPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    maxWidth: 130,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  searchBarInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    paddingVertical: 0,
  },
  filterChipsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  filterTabPillActive: {
    backgroundColor: '#6366F1',
    borderColor: '#818CF8',
  },
  filterTabIcon: {
    marginRight: 4,
  },
  filterTabLabel: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    fontWeight: '600',
  },
  filterTabLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  activeTagBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(96, 165, 250, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.4)',
  },
  activeTagLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeTagText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },

  // ─── Loading & States ──────────────────────────────────────────────────────
  skeletonContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B1120',
  },
  skeletonText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    marginTop: 14,
  },
  errorStateContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#0B1120',
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
  },
  errorSubtitle: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  retryButton: {
    marginTop: 18,
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: '#6366F1',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#0B1120',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 14,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  emptyCreateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#6366F1',
  },
  emptyCreateButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  headerCreateButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  // ─── One-Time Menu Hint Pill ───────────────────────────────────────────────
  menuHintContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 95,
  },
  menuHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.35)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  menuHintText: {
    color: '#E0E7FF',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
