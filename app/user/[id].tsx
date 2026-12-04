import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Icon } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useAuthStore } from '@/store/authStore';
import { useBlockedUsersStore } from '@/store/blockedUsersStore';
import { useFollowCounts, useFollowStatus, useToggleFollow } from '@/hooks/useFollow';
import { useUserPosts } from '@/hooks/usePosts';
import { getInitials } from '@/utils/initials';
import { formatDate } from '@/utils/formatters';
import { haptics } from '@/utils/haptics';
import { useAppAlert } from '@/components/AppAlert';
import type { Post } from '@/services/api/posts';

export default function UserProfileScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { alert, AlertComponent } = useAppAlert();

  const {
    id,
    name: paramName,
    userName: paramUserName,
    avatar: paramAvatar,
    isFollowing: paramIsFollowing,
  } = useLocalSearchParams<{
    id: string;
    name?: string;
    userName?: string;
    avatar?: string;
    isFollowing?: string;
  }>();

  const userUid = String(id || '');
  const currentUserUid = useAuthStore((s) => s.user?.user_uid);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isOwnProfile = Boolean(currentUserUid && currentUserUid === userUid);
  const isBlocked = useBlockedUsersStore((s) => Boolean(userUid && s.blockedById[userUid]));
  const blockUser = useBlockedUsersStore((s) => s.blockUser);
  const unblockUser = useBlockedUsersStore((s) => s.unblockUser);

  const { data: followStatus } = useFollowStatus(userUid, isAuthenticated && !isOwnProfile);
  const { data: followCounts } = useFollowCounts(userUid, Boolean(userUid));
  const { data: postsData, isLoading: isLoadingPosts, refetch } = useUserPosts(userUid || null);
  const { mutate: toggleFollow, isPending: isTogglingFollow } = useToggleFollow(userUid);

  const posts: Post[] = useMemo(() => {
    if (!postsData) return [];
    if (Array.isArray(postsData.posts)) return postsData.posts;
    return [];
  }, [postsData]);

  const firstPostAuthor = (posts[0] as any)?.user || (posts[0] as any)?.author;
  const displayName =
    paramName ||
    firstPostAuthor?.name ||
    (posts[0] as any)?.user_name ||
    paramUserName ||
    'Creator';
  const handle =
    paramUserName ||
    firstPostAuthor?.user_name ||
    (posts[0] as any)?.user_name ||
    '';
  const avatarUrl =
    paramAvatar ||
    firstPostAuthor?.profile_picture ||
    firstPostAuthor?.avatar_url ||
    (posts[0] as any)?.user_avatar ||
    null;

  const isFollowing =
    followStatus?.is_following ?? (paramIsFollowing === '1' || paramIsFollowing === 'true');
  const followersCount = followCounts?.followers_count ?? 0;
  const followingCount = followCounts?.following_count ?? 0;
  const postsCount = (postsData as any)?.count ?? (postsData as any)?.total ?? posts.length;

  const handleFollowPress = () => {
    if (!userUid || isOwnProfile || isTogglingFollow) return;
    if (!isAuthenticated) {
      alert.info('Sign In Required', 'Please sign in with Google to follow creators.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }
    haptics.tap();
    toggleFollow(Boolean(isFollowing));
  };

  const handleBlockPress = () => {
    if (!userUid || isOwnProfile) return;
    if (isBlocked) {
      unblockUser(userUid);
      alert.info('Unblocked', `${displayName} has been unblocked.`);
      return;
    }
    alert.error(
      'Block User',
      `Block ${displayName}? Their posts will be hidden from your Community feed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            blockUser(userUid, displayName);
            if (isFollowing) {
              toggleFollow(true);
            }
          },
        },
      ]
    );
  };

  const renderPostItem = ({ item }: { item: Post }) => {
    const thumb =
      item.image_url ||
      (item as any).images?.[0]?.image_url ||
      (item as any).media_url ||
      null;
    const caption = (item as any).caption || item.content || (item as any).title || 'Community Post';

    return (
      <TouchableOpacity
        style={[styles.postCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        activeOpacity={0.8}
        onPress={() => {
          if (!item.post_uid) return;
          router.push(`/posts/${item.post_uid}` as any);
        }}
      >
        <View style={styles.postRow}>
          {Boolean(thumb) && (
            <Image
              source={{ uri: thumb }}
              style={styles.postThumb}
              contentFit="cover"
              transition={150}
            />
          )}
          <View style={styles.postInfo}>
            <Text style={[styles.postCaption, { color: colors.text }]} numberOfLines={3}>
              {caption}
            </Text>
            <View style={styles.postMetaRow}>
              <View style={styles.metaChip}>
                <Icon name="heart-outline" size={13} color={colors.textTertiary} />
                <Text style={[styles.metaText, { color: colors.textTertiary }]}>
                  {item.like_count ?? 0}
                </Text>
              </View>
              <View style={styles.metaChip}>
                <Icon name="chatbubble-outline" size={13} color={colors.textTertiary} />
                <Text style={[styles.metaText, { color: colors.textTertiary }]}>
                  {item.comment_count ?? 0}
                </Text>
              </View>
              <Text style={[styles.metaText, { color: colors.textTertiary, marginLeft: 'auto' }]}>
                {item.created_at ? formatDate(item.created_at) : ''}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={[styles.profileCard, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.avatarRow}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatarImage} contentFit="cover" />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: colors.primaryLight }]}>
            <Text style={[styles.avatarInitials, { color: colors.primary }]}>
              {getInitials(displayName)}
            </Text>
          </View>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{postsCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Posts</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{followersCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Followers</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{followingCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Following</Text>
          </View>
        </View>
      </View>

      <Text style={[styles.displayName, { color: colors.text }]}>{displayName}</Text>
      {Boolean(handle) && (
        <Text style={[styles.handleText, { color: colors.textSecondary }]}>@{handle}</Text>
      )}

      {!isOwnProfile && (
        <View style={styles.profileActionRow}>
          <TouchableOpacity
            style={[
              styles.followButton,
              { flex: 1 },
              isFollowing
                ? {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                    borderColor: colors.border,
                    borderWidth: 1,
                  }
                : { backgroundColor: colors.primary },
            ]}
            onPress={handleFollowPress}
            disabled={isTogglingFollow || isBlocked}
            activeOpacity={0.85}
          >
            {isTogglingFollow ? (
              <ActivityIndicator size="small" color={isFollowing ? colors.text : '#FFF'} />
            ) : (
              <>
                <Icon
                  name={isFollowing ? 'checkmark' : 'person-add-outline'}
                  size={16}
                  color={isFollowing ? colors.text : '#FFF'}
                />
                <Text
                  style={[
                    styles.followButtonText,
                    { color: isFollowing ? colors.text : '#FFF' },
                  ]}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.blockButton,
              {
                borderColor: isBlocked ? '#10B981' : 'rgba(239, 68, 68, 0.35)',
                backgroundColor: isBlocked
                  ? isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5'
                  : isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEF2F2',
              },
            ]}
            onPress={handleBlockPress}
            activeOpacity={0.8}
            accessibilityLabel={isBlocked ? 'Unblock user' : 'Block user'}
          >
            <Icon
              name={isBlocked ? 'checkmark-circle' : 'ban-outline'}
              size={16}
              color={isBlocked ? '#10B981' : '#EF4444'}
            />
            <Text style={[styles.blockButtonText, { color: isBlocked ? '#10B981' : '#EF4444' }]}>
              {isBlocked ? 'Unblock' : 'Block'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>POSTS</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.topBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/discover');
            }
          }}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Go back"
        >
          <Icon name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.topBarTitle, { color: colors.text }]} numberOfLines={1}>
          {handle ? `@${handle}` : displayName}
        </Text>
        <View style={{ width: 30 }} />
      </View>

      {isBlocked ? (
        <>
          {renderHeader()}
          <View style={styles.emptyWrap}>
            <Icon name="ban-outline" size={44} color="#EF4444" />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>User Blocked</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Posts from {displayName} are hidden from your feed.
            </Text>
          </View>
        </>
      ) : isLoadingPosts ? (
        <>
          {renderHeader()}
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        </>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item, idx) => item.post_uid || String((item as any).id || idx)}
          renderItem={renderPostItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onRefresh={() => refetch()}
          refreshing={false}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Icon name="newspaper-outline" size={44} color={colors.border} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No posts yet</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                When {displayName} shares community posts, they will appear here.
              </Text>
            </View>
          }
        />
      )}
      {AlertComponent}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { padding: 4 },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
  },
  profileCard: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginBottom: 14,
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  avatarFallback: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 24,
    fontFamily: 'Poppins_700Bold',
  },
  statsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontFamily: 'Poppins_700Bold',
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  displayName: {
    fontSize: 18,
    fontFamily: 'Poppins_700Bold',
  },
  handleText: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    marginTop: 2,
  },
  profileActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  followButton: {
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  followButtonText: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  blockButton: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  blockButtonText: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  sectionHeading: {
    marginTop: 18,
    fontSize: 11,
    fontFamily: 'Poppins_700Bold',
    letterSpacing: 1.1,
  },
  listContent: {
    paddingBottom: 40,
  },
  postCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  postRow: {
    flexDirection: 'row',
    gap: 12,
  },
  postThumb: {
    width: 68,
    height: 68,
    borderRadius: 10,
  },
  postInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  postCaption: {
    fontSize: 14,
    fontFamily: 'Poppins_500Medium',
    lineHeight: 20,
  },
  postMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
    marginTop: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
});
