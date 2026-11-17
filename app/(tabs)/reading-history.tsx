import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '@/components/ui/icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/hooks/useTheme';
import {
  SavedArticle,
  useReadingLibraryStore,
} from '@/store/readingLibraryStore';
import { formatTimeAgo } from '@/utils/formatters';
import {
  BREAKING_NEWS_FALLBACK_ASSET,
  isInvalidOrMockImageUrl,
} from '@/utils/imageResolver';

type LibraryTab = 'history' | 'offline';

export default function ReadingHistoryScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const history = useReadingLibraryStore((s) => s.history);
  const offline = useReadingLibraryStore((s) => s.offline);
  const clearHistory = useReadingLibraryStore((s) => s.clearHistory);
  const removeHistory = useReadingLibraryStore((s) => s.removeHistory);
  const removeOffline = useReadingLibraryStore((s) => s.removeOffline);

  const [tab, setTab] = useState<LibraryTab>('history');
  const items = tab === 'history' ? history : offline;

  const title = useMemo(
    () => (tab === 'history' ? 'Reading History' : 'Saved Offline'),
    [tab]
  );

  const openArticle = (item: SavedArticle) => {
    router.push({
      pathname: '/news/[id]',
      params: { id: item.id, type: item.type },
    });
  };

  const removeItem = (item: SavedArticle) => {
    if (tab === 'history') {
      removeHistory(item.id);
    } else {
      removeOffline(item.id);
    }
  };

  const handleClear = () => {
    if (tab === 'history') {
      if (!history.length) return;
      Alert.alert('Clear reading history?', 'This only clears this device. Your saved offline stories stay.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: clearHistory },
      ]);
    } else if (offline.length) {
      Alert.alert('Remove all offline stories?', 'You can save them again from any story.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove all',
          style: 'destructive',
          onPress: () => offline.forEach((item) => removeOffline(item.id)),
        },
      ]);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#111122' : '#F8F9FF', paddingTop: insets.top }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.push('/(tabs)/more'))}
            activeOpacity={0.7}
            style={{ marginRight: 4 }}
            accessibilityLabel="Go back"
          >
            <Icon name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
              {items.length} {items.length === 1 ? 'story' : 'stories'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleClear}
          disabled={!items.length}
          style={[styles.clearButton, { opacity: items.length ? 1 : 0.4 }]}
          accessibilityLabel={tab === 'history' ? 'Clear reading history' : 'Remove offline stories'}
        >
          <Icon name="trash-outline" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={[styles.tabRow, { backgroundColor: isDark ? '#181736' : '#EFF4FF' }]}>
        {(['history', 'offline'] as const).map((key) => {
          const active = tab === key;
          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.tab,
                active && { backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 },
              ]}
              onPress={() => setTab(key)}
              activeOpacity={0.8}
            >
              <Icon
                name={key === 'history' ? 'time-outline' : 'download-outline'}
                size={16}
                color={active ? colors.primary : colors.textSecondary}
              />
              <Text style={[styles.tabText, { color: active ? colors.primary : colors.textSecondary }]}>
                {key === 'history' ? 'History' : 'Offline'}
              </Text>
              <View style={[styles.countPill, { backgroundColor: active ? colors.primaryLight : 'transparent' }]}>
                <Text style={[styles.countText, { color: active ? colors.primary : colors.textTertiary }]}>
                  {key === 'history' ? history.length : offline.length}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 110 }]}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.primaryLight }]}>
              <Icon
                name={tab === 'history' ? 'time-outline' : 'cloud-download-outline'}
                size={34}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {tab === 'history' ? 'Nothing read yet' : 'No offline stories'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {tab === 'history'
                ? 'Stories you open will appear here so you can find them again.'
                : 'Tap the download button on any story to keep it available without a connection.'}
            </Text>
            <TouchableOpacity
              style={[styles.browseButton, { backgroundColor: colors.primary }]}
              onPress={() => router.push('/(tabs)')}
              activeOpacity={0.85}
            >
              <Text style={styles.browseText}>Browse stories</Text>
            </TouchableOpacity>
          </View>
        ) : (
          items.map((item) => {
            const imageUri = item.imageUrl && !isInvalidOrMockImageUrl(item.imageUrl)
              ? item.imageUrl
              : null;
            const timeLabel = formatTimeAgo(tab === 'history' ? item.readAt : item.savedAt ?? item.readAt);
            return (
              <TouchableOpacity
                key={`${tab}-${item.id}`}
                style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                activeOpacity={0.85}
                onPress={() => openArticle(item)}
              >
                <Image
                  source={imageUri ? { uri: imageUri } : BREAKING_NEWS_FALLBACK_ASSET}
                  style={styles.cardImage}
                  resizeMode="cover"
                />
                <View style={styles.cardContent}>
                  <View style={styles.badgeRow}>
                    <View style={[styles.typeBadge, { backgroundColor: colors.primaryLight }]}>
                      <Text style={[styles.typeBadgeText, { color: colors.primary }]}>
                        {item.category || (item.type === 'post' ? 'Community' : 'News')}
                      </Text>
                    </View>
                    {tab === 'offline' && (
                      <Icon name="cloud-done" size={14} color="#10B981" />
                    )}
                  </View>
                  <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={[styles.cardMeta, { color: colors.textTertiary }]} numberOfLines={1}>
                    {item.source ? `${item.source} · ` : ''}{timeLabel}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => removeItem(item)}
                  hitSlop={8}
                  accessibilityLabel={tab === 'history' ? 'Remove from history' : 'Remove offline copy'}
                >
                  <Icon
                    name={tab === 'history' ? 'close-circle-outline' : 'trash-outline'}
                    size={20}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: 'Poppins_700Bold',
  },
  headerSub: {
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
    marginTop: 1,
  },
  clearButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 14,
    padding: 4,
    borderRadius: 12,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  tabText: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  countPill: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 10,
    fontFamily: 'Poppins_700Bold',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 10,
    overflow: 'hidden',
  },
  cardImage: {
    width: 92,
    height: 104,
    backgroundColor: '#E5E7EB',
  },
  cardContent: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  typeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  typeBadgeText: {
    fontSize: 9,
    fontFamily: 'Poppins_700Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  cardTitle: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    lineHeight: 18,
  },
  cardMeta: {
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
    marginTop: 4,
  },
  removeButton: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    alignSelf: 'flex-start',
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 70,
    gap: 8,
  },
  emptyIcon: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Poppins_700Bold',
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    lineHeight: 20,
  },
  browseButton: {
    marginTop: 10,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 10,
  },
  browseText: {
    color: '#FFF',
    fontSize: 13,
    fontFamily: 'Poppins_700Bold',
  },
});
