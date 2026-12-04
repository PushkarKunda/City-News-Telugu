import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { followApi, type FollowStatus, type FollowCounts } from '@/services/api/follow';
import type { Post } from '@/services/api/posts';

export const followKeys = {
  all: ['follow'] as const,
  status: (userUid: string) => ['follow', 'status', userUid] as const,
  counts: (userUid: string) => ['follow', 'counts', userUid] as const,
  followers: (userUid: string) => ['follow', 'followers', userUid] as const,
  following: (userUid: string) => ['follow', 'following', userUid] as const,
  feed: ['follow', 'feed'] as const,
};

export function useFollowingFeed(enabled = true) {
  return useQuery<Post[]>({
    queryKey: followKeys.feed,
    queryFn: async (): Promise<Post[]> => {
      const res: any = await followApi.getFollowingFeed();
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.posts)) return res.posts;
      if (Array.isArray(res?.items)) return res.items;
      return [];
    },
    enabled,
    staleTime: 1000 * 60 * 2,
  });
}

export function useFollowStatus(userUid: string | null, enabled = true) {
  return useQuery({
    queryKey: followKeys.status(userUid || ''),
    queryFn: () => followApi.getFollowStatus(userUid!),
    enabled: Boolean(userUid) && enabled,
    staleTime: 1000 * 60,
  });
}

export function useFollowCounts(userUid: string | null, enabled = true) {
  return useQuery({
    queryKey: followKeys.counts(userUid || ''),
    queryFn: () => followApi.getFollowCounts(userUid!),
    enabled: Boolean(userUid) && enabled,
    staleTime: 1000 * 60,
  });
}

export function useToggleFollow(userUid: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (currentlyFollowing: boolean) => {
      if (currentlyFollowing) {
        await followApi.unfollowUser(userUid);
        return false;
      }
      await followApi.followUser(userUid);
      return true;
    },
    onMutate: async (currentlyFollowing) => {
      await queryClient.cancelQueries({ queryKey: followKeys.status(userUid) });
      await queryClient.cancelQueries({ queryKey: followKeys.counts(userUid) });

      const prevStatus = queryClient.getQueryData<FollowStatus>(followKeys.status(userUid));
      const prevCounts = queryClient.getQueryData<FollowCounts>(followKeys.counts(userUid));

      queryClient.setQueryData<FollowStatus>(followKeys.status(userUid), (old) => ({
        ...(old ?? {}),
        is_following: !currentlyFollowing,
      }));

      queryClient.setQueryData<FollowCounts>(followKeys.counts(userUid), (old) => ({
        followers_count: Math.max(
          0,
          (old?.followers_count ?? 0) + (currentlyFollowing ? -1 : 1)
        ),
        following_count: old?.following_count ?? 0,
      }));

      return { prevStatus, prevCounts };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevStatus !== undefined) {
        queryClient.setQueryData(followKeys.status(userUid), context.prevStatus);
      }
      if (context?.prevCounts !== undefined) {
        queryClient.setQueryData(followKeys.counts(userUid), context.prevCounts);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: followKeys.status(userUid) });
      queryClient.invalidateQueries({ queryKey: followKeys.counts(userUid) });
      queryClient.invalidateQueries({ queryKey: ['discovery', 'explore'] });
    },
  });
}
