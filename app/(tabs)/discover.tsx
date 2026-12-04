import React from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { Icon } from '@/components/ui/icons';
import { Spacing, BorderRadius } from '@/constants/Spacing';
import { Typography } from '@/constants/Typography';

import { useCategoriesAll, useDistrictsList } from '@/hooks/useApi';
import { useTrendingNews, usePopularNews } from '@/hooks/useNews';
import {
  useSearchExplore,
  useSearchSuggest,
  useUnifiedSearch,
  useSearchHistory,
  useDeleteSearchHistoryItem,
  useClearSearchHistory,
  useTrendingHashtags,
} from '@/hooks/useDiscovery';
import { type SearchTab, type SearchSortBy } from '@/services/api/discovery';
import { useDiscoverScreen } from '@/hooks/useScreens';
import { useAuthStore } from '@/store/authStore';
import { DiscoverSkeleton, SearchResultsSkeleton } from '@/components/ui/SkeletonScreens';
import { getInitials } from '@/utils/initials';
import { useRouter } from 'expo-router';

const SEARCH_TABS: { key: SearchTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'news', label: 'News' },
  { key: 'posts', label: 'Posts' },
  { key: 'shorts', label: 'Shorts' },
  { key: 'users', label: 'Users' },
  { key: 'hashtags', label: 'Hashtags' },
];

const SORT_OPTIONS: { key: SearchSortBy; label: string }[] = [
  { key: 'relevance', label: 'Relevance' },
  { key: 'latest', label: 'Latest' },
  { key: 'popular', label: 'Popular' },
];

const TOPIC_STYLES: Record<string, {
  iconName: any;
  iconType: 'feather' | 'ionicons';
  iconColor: string;
  iconBg: string;
  selectedBg: string;
  span?: boolean;
}> = {
  technology: { iconName: 'monitor', iconType: 'feather', iconColor: '#6063ee', iconBg: 'rgba(96, 99, 238, 0.08)', selectedBg: '#DDDEFC' },
  tech: { iconName: 'monitor', iconType: 'feather', iconColor: '#6063ee', iconBg: 'rgba(96, 99, 238, 0.08)', selectedBg: '#DDDEFC' },
  design: { iconName: 'color-palette-outline', iconType: 'ionicons', iconColor: '#006A61', iconBg: 'rgba(0, 106, 97, 0.08)', selectedBg: '#CBDFE3' },
  sports: { iconName: 'basketball-outline', iconType: 'ionicons', iconColor: '#4648d4', iconBg: 'rgba(70, 72, 212, 0.08)', selectedBg: '#D8D9F7' },
  music: { iconName: 'music', iconType: 'feather', iconColor: '#E11D48', iconBg: 'rgba(225, 29, 72, 0.08)', selectedBg: '#F4D1DE' },
  art: { iconName: 'brush-outline', iconType: 'ionicons', iconColor: '#4648d4', iconBg: 'rgba(70, 72, 212, 0.08)', selectedBg: '#D8D9F7' },
  travel: { iconName: 'compass', iconType: 'feather', iconColor: '#006A61', iconBg: 'rgba(0, 106, 97, 0.08)', selectedBg: '#CBDFE3' },
  food: { iconName: 'restaurant-outline', iconType: 'ionicons', iconColor: '#6063ee', iconBg: 'rgba(96, 99, 238, 0.08)', selectedBg: '#DDDEFC' },
  gaming: { iconName: 'game-controller-outline', iconType: 'ionicons', iconColor: '#006A61', iconBg: 'rgba(0, 106, 97, 0.08)', selectedBg: '#CBDFE3' },
  wellness: { iconName: 'heart', iconType: 'feather', iconColor: '#E11D48', iconBg: 'rgba(225, 29, 72, 0.08)', selectedBg: '#F4D1DE' },
  health: { iconName: 'heart', iconType: 'feather', iconColor: '#E11D48', iconBg: 'rgba(225, 29, 72, 0.08)', selectedBg: '#F4D1DE' },
  business: { iconName: 'briefcase-outline', iconType: 'ionicons', iconColor: '#B90538', iconBg: 'rgba(185, 5, 56, 0.08)', selectedBg: '#F4D1DE' },
  entertainment: { iconName: 'film-outline', iconType: 'ionicons', iconColor: '#6063ee', iconBg: 'rgba(96, 99, 238, 0.08)', selectedBg: '#DDDEFC' },
  science: { iconName: 'flask-outline', iconType: 'ionicons', iconColor: '#006A61', iconBg: 'rgba(0, 106, 97, 0.08)', selectedBg: '#CBDFE3' },
  education: { iconName: 'book-outline', iconType: 'ionicons', iconColor: '#4648d4', iconBg: 'rgba(70, 72, 212, 0.08)', selectedBg: '#D8D9F7' },
  politics: { iconName: 'people-outline', iconType: 'ionicons', iconColor: '#006A61', iconBg: 'rgba(0, 106, 97, 0.08)', selectedBg: '#CBDFE3' },
};

export default function DiscoverScreen() {
  const { colors, scheme: colorScheme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedQuery, setDebouncedQuery] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<SearchTab>('all');
  const [sortBy, setSortBy] = React.useState<SearchSortBy>('relevance');

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const userState = useAuthStore((state) => state.user?.state);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const languageId = useAuthStore(
    (state) => state.cachedPreferences?.language_id ?? (state.user as any)?.language_id ?? undefined
  );

  // New backend Search Explore landing data (language-aware, guest-friendly)
  const { data: exploreData, isLoading: isLoadingExplore } = useSearchExplore({
    language_id: languageId,
  });

  // Fallback / supplemental hooks
  const { isLoading: isLoadingDiscoverAggregate } = useDiscoverScreen({ limit: 10 });
  const { data: fallbackTrendingNews = [], isLoading: isLoadingTrending } = useTrendingNews();
  const { data: fallbackTrendingHashtags = [], isLoading: isLoadingTrendingHashtags } = useTrendingHashtags();
  const { data: categories = [], isLoading: isLoadingCategories } = useCategoriesAll();
  const { data: popularNews = [], isLoading: isLoadingPopular } = usePopularNews();
  const { data: districts = [], isLoading: isLoadingDistricts } = useDistrictsList(userState ?? null);

  // Search History (for authenticated users)
  const { data: historyItems = [] } = useSearchHistory(isAuthenticated);
  const { mutate: deleteHistoryItem } = useDeleteSearchHistoryItem();
  const { mutate: clearHistory } = useClearSearchHistory();

  // Live Typeahead Suggestions (1+ chars)
  const { data: suggestData } = useSearchSuggest(debouncedQuery, languageId);

  // Unified Multi-Tab Search (2+ chars)
  const { data: unifiedData, isLoading: isSearching } = useUnifiedSearch({
    q: debouncedQuery,
    tab: activeTab,
    sort_by: sortBy,
    language_id: languageId,
    limit: 20,
    offset: 0,
  });

  const trendingNews = exploreData?.trending_news?.length
    ? exploreData.trending_news
    : fallbackTrendingNews;
  const trendingHashtags = exploreData?.trending_hashtags?.length
    ? exploreData.trending_hashtags
    : fallbackTrendingHashtags;
  const trendingSearches = exploreData?.trending_searches ?? [];
  const suggestedCreators = exploreData?.suggested_creators ?? [];
  const recentSearches = historyItems.length
    ? historyItems
    : exploreData?.recent_searches ?? [];

  const isLoading =
    isLoadingExplore &&
    ((isLoadingDiscoverAggregate && (isLoadingTrending || isLoadingCategories || isLoadingPopular)) ||
      isLoadingDistricts ||
      isLoadingTrendingHashtags);

  // Extract unique sources dynamically from Popular News
  const sources = React.useMemo(() => {
    const sourceMap = new Map<string, { id: string; name: string }>();
    popularNews.forEach((article) => {
      if (article.source && !sourceMap.has(article.source)) {
        sourceMap.set(article.source, { id: article.source, name: article.source });
      }
    });
    return Array.from(sourceMap.values()).slice(0, 8);
  }, [popularNews]);

  // Map Districts to Localities format
  const localities = React.useMemo(() => {
    return districts.map((d) => ({
      id: d.id,
      name: d.name,
      count: 'District',
    }));
  }, [districts]);

  // Map Categories to Topic Grid (prefer popular_categories from explore if present)
  const mappedTopics = React.useMemo(() => {
    const sourceCats = exploreData?.popular_categories?.length
      ? exploreData.popular_categories
      : categories;
    return sourceCats.map((cat: any) => {
      const slug = cat.slug || String(cat.name || '').toLowerCase();
      const style = TOPIC_STYLES[slug] || {
        iconName: 'star-outline',
        iconType: 'ionicons',
        iconColor: '#4648d4',
        iconBg: 'rgba(70, 72, 212, 0.08)',
        selectedBg: '#D8D9F7',
      };
      return {
        id: String(cat.id),
        title: cat.name,
        slug,
        ...style,
      };
    });
  }, [exploreData?.popular_categories, categories]);

  const handleSelectQuery = (query: string) => {
    setSearchQuery(query);
    setDebouncedQuery(query.trim());
  };

  const renderSearchResultRow = (item: any, index: number, total: number, kindHint?: string) => {
    const isNews = kindHint === 'news' || Boolean(item.news_uid);
    const isPost = kindHint === 'posts' || Boolean(item.post_uid);
    const isUser = kindHint === 'users' || Boolean(item.user_uid && !item.news_uid && !item.post_uid);
    const isHashtag = kindHint === 'hashtags' || (Boolean(item.name) && !item.title && !item.user_uid);

    const title =
      item.title ||
      (isHashtag ? `#${item.name}` : undefined) ||
      item.name ||
      item.user_name ||
      item.content?.substring(0, 60) ||
      'Story';

    const subtitle = isNews
      ? item.source || 'News'
      : isPost
        ? 'Community Post'
        : isUser
          ? `@${item.user_name || 'user'}`
          : isHashtag
            ? `${item.count ?? 0} posts`
            : 'Short';

    const onPress = () => {
      if (isNews && item.news_uid) {
        router.push(`/news/${item.news_uid}`);
      } else if (isPost && item.post_uid) {
        router.push(`/posts/${item.post_uid}` as any);
      } else if (isUser && item.user_uid) {
        router.push({
          pathname: '/user/[id]' as any,
          params: {
            id: item.user_uid,
            name: item.name || item.user_name || '',
            userName: item.user_name || '',
            avatar: item.avatar_url || item.profile_picture || '',
          },
        });
      } else if (isHashtag && item.name) {
        router.push(`/(tabs)?hashtag=${encodeURIComponent(item.name)}`);
      } else if (kindHint === 'shorts') {
        router.push('/(tabs)/shorts');
      }
    };

    return (
      <React.Fragment key={item.news_uid || item.post_uid || item.user_uid || item.name || index}>
        <TouchableOpacity style={styles.listItem} onPress={onPress}>
          <View style={styles.listItemContent}>
            <Text style={[styles.itemTitle, { color: isHashtag ? colors.primary : colors.text }]} numberOfLines={2}>
              {title}
            </Text>
            <Text style={[styles.itemSubtitle, { color: colors.textTertiary }]}>{subtitle}</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textTertiary} />
        </TouchableOpacity>
        {index < total - 1 && <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
      </React.Fragment>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <DiscoverSkeleton colorScheme={colorScheme ?? 'light'} />
      </View>
    );
  }

  const showTypeaheadOnly = debouncedQuery.length === 1;
  const showUnifiedSearch = debouncedQuery.length >= 2;
  const allSections = unifiedData?.sections;
  const tabItems = unifiedData?.items ?? [];

  const hasSuggestItems = Boolean(
    suggestData &&
      ((suggestData.headlines?.length ?? 0) > 0 ||
        (suggestData.hashtags?.length ?? 0) > 0 ||
        (suggestData.categories?.length ?? 0) > 0 ||
        (suggestData.locations?.length ?? 0) > 0 ||
        (suggestData.users?.length ?? 0) > 0)
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Header Section */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Discover</Text>
      </View>

      {/* Search Bar Container */}
      <View style={styles.searchBarContainer}>
        <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
          <Icon name="search" size={20} color={colors.textTertiary} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search news, topics, hashtags, or users..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setDebouncedQuery('');
                setActiveTab('all');
              }}
              style={{ padding: 4 }}
            >
              <Icon name="close-circle" size={16} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {showTypeaheadOnly ? (
          /* Live Typeahead (1 character typed) */
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginBottom: Spacing.sm }]}>
              SUGGESTIONS
            </Text>
            {!hasSuggestItems ? (
              <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: Spacing.lg }}>
                Keep typing to search...
              </Text>
            ) : (
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                {suggestData?.headlines?.map((h, i) => (
                  <TouchableOpacity
                    key={`h-${i}`}
                    style={styles.listItem}
                    onPress={() => (h.news_uid || h.id ? router.push(`/news/${h.news_uid || h.id}`) : handleSelectQuery(h.title))}
                  >
                    <View style={styles.listItemContent}>
                      <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>{h.title}</Text>
                      <Text style={[styles.itemSubtitle, { color: colors.textTertiary }]}>Headline</Text>
                    </View>
                    <Icon name="arrow-up-left" size={16} color={colors.textTertiary} />
                  </TouchableOpacity>
                ))}
                {suggestData?.hashtags?.map((t, i) => (
                  <TouchableOpacity
                    key={`t-${i}`}
                    style={styles.listItem}
                    onPress={() => router.push(`/(tabs)?hashtag=${encodeURIComponent(t.name)}`)}
                  >
                    <View style={styles.listItemContent}>
                      <Text style={[styles.itemTitle, { color: colors.primary }]}>#{t.name}</Text>
                      <Text style={[styles.itemSubtitle, { color: colors.textTertiary }]}>Hashtag</Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {suggestData?.categories?.map((c, i) => (
                  <TouchableOpacity
                    key={`c-${i}`}
                    style={styles.listItem}
                    onPress={() => router.push({ pathname: '/(tabs)', params: { categoryId: String(c.id) } })}
                  >
                    <View style={styles.listItemContent}>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>{c.name}</Text>
                      <Text style={[styles.itemSubtitle, { color: colors.textTertiary }]}>Category</Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {suggestData?.locations?.map((loc, i) => (
                  <TouchableOpacity
                    key={`l-${i}`}
                    style={styles.listItem}
                    onPress={() => handleSelectQuery(loc.name)}
                  >
                    <View style={styles.listItemContent}>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>{loc.name}</Text>
                      <Text style={[styles.itemSubtitle, { color: colors.textTertiary }]}>{loc.type || 'Location'}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {suggestData?.users?.map((u, i) => (
                  <TouchableOpacity
                    key={`u-${i}`}
                    style={styles.listItem}
                    onPress={() =>
                      router.push({
                        pathname: '/user/[id]' as any,
                        params: {
                          id: u.user_uid,
                          name: u.name || u.user_name || '',
                          userName: u.user_name || '',
                          avatar: u.avatar_url || '',
                        },
                      })
                    }
                  >
                    <View style={styles.listItemContent}>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>{u.name || u.user_name}</Text>
                      <Text style={[styles.itemSubtitle, { color: colors.textTertiary }]}>
                        @{u.user_name || 'creator'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ) : showUnifiedSearch ? (
          /* Unified Multi-Tab Search Results */
          <View>
            {/* Tab Bar */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.sm }}>
              {SEARCH_TABS.map((t) => {
                const isActive = activeTab === t.key;
                const count = unifiedData?.counts?.[t.key];
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => setActiveTab(t.key)}
                    style={[
                      styles.hashtagChip,
                      {
                        backgroundColor: isActive ? colors.primary : colors.surface,
                        borderColor: isActive ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.hashtagText, { color: isActive ? '#FFF' : colors.text, marginRight: 0 }]}>
                      {t.label}
                      {typeof count === 'number' ? ` (${count})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Sort Pills */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: Spacing.md }}>
              {SORT_OPTIONS.map((opt) => {
                const isActive = sortBy === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    onPress={() => setSortBy(opt.key)}
                    style={[
                      styles.sortPill,
                      {
                        backgroundColor: isActive ? colors.primaryLight : colors.surface,
                        borderColor: isActive ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontFamily: 'Poppins_600SemiBold', color: isActive ? colors.primary : colors.textSecondary }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Hashtags from /v1/search/suggest */}
            {(suggestData?.hashtags?.length ?? 0) > 0 && activeTab === 'all' && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginBottom: Spacing.sm }]}>HASHTAGS</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {suggestData!.hashtags!.map((tag: any) => (
                    <TouchableOpacity
                      key={tag.name}
                      style={[styles.hashtagChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                      onPress={() => router.push(`/(tabs)?hashtag=${encodeURIComponent(tag.name)}`)}
                    >
                      <Text style={[styles.hashtagText, { color: colors.primary }]}>#{tag.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {isSearching ? (
              <SearchResultsSkeleton colorScheme={colorScheme ?? 'light'} />
            ) : activeTab === 'all' && allSections ? (
              <View style={{ gap: Spacing.lg }}>
                {(['news', 'posts', 'shorts', 'users', 'hashtags'] as const).map((secKey) => {
                  const list = allSections[secKey];
                  if (!list || list.length === 0) return null;
                  return (
                    <View key={secKey} style={styles.section}>
                      <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                          {secKey.toUpperCase()} ({list.length})
                        </Text>
                        <TouchableOpacity onPress={() => setActiveTab(secKey)}>
                          <Text style={[styles.seeAllText, { color: colors.primary }]}>See all</Text>
                        </TouchableOpacity>
                      </View>
                      <View style={[styles.card, { backgroundColor: colors.surface }]}>
                        {list.slice(0, 5).map((item: any, idx: number) =>
                          renderSearchResultRow(item, idx, Math.min(list.length, 5), secKey)
                        )}
                      </View>
                    </View>
                  );
                })}
                {!allSections.news?.length &&
                  !allSections.posts?.length &&
                  !allSections.shorts?.length &&
                  !allSections.users?.length &&
                  !allSections.hashtags?.length && (
                    <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: Spacing.xl }}>
                      No results found for "{debouncedQuery}"
                    </Text>
                  )}
              </View>
            ) : (
              <View style={styles.section}>
                {tabItems.length === 0 ? (
                  <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: Spacing.xl }}>
                    No {activeTab} results found for "{debouncedQuery}"
                  </Text>
                ) : (
                  <View style={[styles.card, { backgroundColor: colors.surface }]}>
                    {tabItems.map((item: any, idx: number) =>
                      renderSearchResultRow(item, idx, tabItems.length, activeTab)
                    )}
                  </View>
                )}
              </View>
            )}
          </View>
        ) : (
          /* Default Discovery / Explore Landing Feed */
          <>
            {/* Recent Searches (Authenticated) */}
            {recentSearches.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>🕒 RECENT SEARCHES</Text>
                  <TouchableOpacity onPress={() => clearHistory()}>
                    <Text style={[styles.seeAllText, { color: colors.primary }]}>Clear all</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
                  {recentSearches.map((item: any) => (
                    <View
                      key={String(item.id || item.query)}
                      style={[styles.hashtagChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <TouchableOpacity onPress={() => handleSelectQuery(item.query)}>
                        <Text style={[styles.hashtagText, { color: colors.text }]}>{item.query}</Text>
                      </TouchableOpacity>
                      {Boolean(item.id) && (
                        <TouchableOpacity onPress={() => deleteHistoryItem(item.id)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                          <Icon name="close" size={14} color={colors.textTertiary} />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Trending Searches */}
            {trendingSearches.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>⚡ TRENDING SEARCHES</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
                  {trendingSearches.map((term: string) => (
                    <TouchableOpacity
                      key={term}
                      style={[styles.hashtagChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                      onPress={() => handleSelectQuery(term)}
                    >
                      <Icon name="trending-up-outline" size={14} color={colors.primary} style={{ marginRight: 4 }} />
                      <Text style={[styles.hashtagText, { color: colors.text, marginRight: 0 }]}>{term}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Trending Now */}
            {trendingNews.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>🔥 TRENDING NOW</Text>
                  <TouchableOpacity onPress={() => router.push('/(tabs)')}>
                    <Text style={[styles.seeAllText, { color: colors.primary }]}>See all</Text>
                  </TouchableOpacity>
                </View>
                <View style={[styles.card, { backgroundColor: colors.surface }]}>
                  {trendingNews.slice(0, 5).map((item, index) => (
                    <React.Fragment key={item.news_uid}>
                      <TouchableOpacity
                        style={styles.listItem}
                        onPress={() => router.push(`/news/${item.news_uid}`)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.listItemContent}>
                          <Text style={[styles.itemTitle, { color: colors.primary }]}>{item.title}</Text>
                          <Text style={[styles.itemSubtitle, { color: colors.textTertiary }]}>{`${item.views ?? 0} views`}</Text>
                        </View>
                        <Icon name="trending-up-outline" size={20} color={colors.textTertiary} />
                      </TouchableOpacity>
                      {index < Math.min(trendingNews.length, 5) - 1 && <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
                    </React.Fragment>
                  ))}
                </View>
              </View>
            )}

            {/* Trending Hashtags */}
            {trendingHashtags.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}># TRENDING HASHTAGS</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
                  {trendingHashtags.map((tag: any) => (
                    <TouchableOpacity
                      key={tag.name}
                      style={[styles.hashtagChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                      onPress={() => router.push(`/(tabs)?hashtag=${encodeURIComponent(tag.name)}`)}
                    >
                      <Text style={[styles.hashtagText, { color: colors.primary }]}>#{tag.name}</Text>
                      {tag.count && <Text style={[styles.hashtagCount, { color: colors.textTertiary }]}>{tag.count}</Text>}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Suggested Creators */}
            {suggestedCreators.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>✨ SUGGESTED CREATORS</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
                  {suggestedCreators.map((creator) => {
                    const label = creator.name || creator.user_name || 'Creator';
                    return (
                      <TouchableOpacity
                        key={creator.user_uid}
                        style={styles.sourceItem}
                        onPress={() =>
                          router.push({
                            pathname: '/user/[id]' as any,
                            params: {
                              id: creator.user_uid,
                              name: label,
                              userName: creator.user_name || '',
                              avatar: creator.avatar_url || creator.profile_picture || '',
                              isFollowing: creator.is_following ? '1' : '0',
                            },
                          })
                        }
                      >
                        <View style={[styles.avatar, { backgroundColor: colors.primaryLight }]}>
                          <Text style={[styles.avatarText, { color: colors.primary }]}>{getInitials(label)}</Text>
                        </View>
                        <Text style={[styles.sourceText, { color: colors.text }]} numberOfLines={1}>{label}</Text>
                        {creator.is_following && (
                          <Text style={{ fontSize: 10, color: colors.primary }}>Following</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Browse by Topic */}
            {mappedTopics.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>📂 BROWSE BY TOPIC</Text>
                </View>
                <View style={styles.gridContainer}>
                  {mappedTopics.map((topic) => (
                    <TouchableOpacity
                      key={topic.id}
                      style={[styles.gridItem, { backgroundColor: colors.surface, borderColor: colors.divider }]}
                      onPress={() => router.push({ pathname: '/(tabs)', params: { categoryId: topic.id } })}
                    >
                      <View style={[styles.iconContainer, { backgroundColor: topic.iconBg }]}>
                        <Icon name={topic.iconName} size={20} color={topic.iconColor} />
                      </View>
                      <Text style={[styles.gridItemText, { color: colors.text }]}>{topic.title}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Top Sources */}
            {sources.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>📰 TOP SOURCES</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
                  {sources.map((source) => (
                    <TouchableOpacity key={source.id} style={styles.sourceItem} onPress={() => handleSelectQuery(source.name)}>
                      <View style={[styles.avatar, { backgroundColor: colors.border }]}>
                        <Text style={[styles.avatarText, { color: colors.textSecondary }]}>{getInitials(source.name)}</Text>
                      </View>
                      <Text style={[styles.sourceText, { color: colors.textSecondary }]}>{source.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Nearby Localities */}
            {localities.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>📍 NEARBY LOCALITIES</Text>
                </View>
                <View style={styles.listContainer}>
                  {localities.map((locality) => (
                    <React.Fragment key={locality.id}>
                      <TouchableOpacity
                        style={[styles.localityItem, { backgroundColor: colors.surface }]}
                        onPress={() => handleSelectQuery(locality.name)}
                      >
                        <View style={[styles.localityIconContainer, { backgroundColor: colors.background }]}>
                          <Icon name="location-on" size={20} color={colors.textSecondary} />
                        </View>
                        <View style={styles.listItemContent}>
                          <Text style={[styles.localityTitle, { color: colors.text }]}>{locality.name}</Text>
                          <Text style={[styles.localitySubtitle, { color: colors.primary }]}>{locality.count}</Text>
                        </View>
                        <Icon name="chevron-right" size={20} color={colors.textTertiary} />
                      </TouchableOpacity>
                    </React.Fragment>
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    height: 64,
    borderBottomWidth: 1,
    position: 'relative',
  },
  headerLeftButton: {
    position: 'absolute',
    left: 16,
    padding: 8,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
  },
  searchBarContainer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: BorderRadius['2xl'],
    paddingHorizontal: Spacing.md,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    fontFamily: Typography.fonts.regular,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 100,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.xs,
    fontFamily: Typography.fonts.bold,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  seeAllText: {
    fontSize: Typography.sizes.xs,
    fontFamily: Typography.fonts.semiBold,
  },
  card: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.sm,
  },
  listContainer: {
    gap: Spacing.sm,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  listItemContent: {
    flex: 1,
  },
  itemTitle: {
    fontSize: Typography.sizes.base,
    fontFamily: Typography.fonts.semiBold,
    marginBottom: Spacing.xs,
  },
  itemSubtitle: {
    fontSize: Typography.sizes.xs,
    fontFamily: Typography.fonts.regular,
    textTransform: 'uppercase',
  },
  divider: {
    height: 1,
    width: '100%',
    marginVertical: Spacing.xs,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '47%',
    height: 102,
    borderRadius: BorderRadius['2xl'],
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  gridItemText: {
    fontSize: Typography.sizes.sm,
    fontFamily: Typography.fonts.medium,
  },
  horizontalScroll: {
    paddingRight: Spacing.lg,
  },
  sourceItem: {
    alignItems: 'center',
    marginRight: Spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  avatarText: {
    fontSize: Typography.sizes.xl,
    fontFamily: Typography.fonts.bold,
  },
  sourceText: {
    fontSize: Typography.sizes.xs,
    fontFamily: Typography.fonts.medium,
  },
  localityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.xl,
  },
  localityIconContainer: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  localityTitle: {
    fontSize: Typography.sizes.sm,
    fontFamily: Typography.fonts.semiBold,
    marginBottom: Spacing.xs,
  },
  localitySubtitle: {
    fontSize: Typography.sizes.xs,
    fontFamily: Typography.fonts.medium,
  },
  hashtagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    marginRight: Spacing.sm,
  },
  hashtagText: {
    fontSize: Typography.sizes.sm,
    fontFamily: Typography.fonts.semiBold,
    marginRight: Spacing.xs,
  },
  hashtagCount: {
    fontSize: Typography.sizes.xs,
    fontFamily: Typography.fonts.regular,
  },
  sortPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
});
