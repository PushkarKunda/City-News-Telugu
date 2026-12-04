// store/blockedUsersStore.ts
//
// Persists blocked/muted creator UIDs locally so posts and comments from
// blocked accounts are immediately hidden across feeds (Play Store UGC safety).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface BlockedUserRecord {
  name?: string;
  blockedAt: number;
}

interface BlockedUsersState {
  blockedById: Record<string, BlockedUserRecord>;
  blockUser: (userUid: string, name?: string) => void;
  unblockUser: (userUid: string) => void;
  isBlocked: (userUid?: string | null) => boolean;
}

export const useBlockedUsersStore = create<BlockedUsersState>()(
  persist(
    (set, get) => ({
      blockedById: {},

      blockUser: (userUid, name) =>
        set((state) => {
          const id = String(userUid || '').trim();
          if (!id) return state;
          return {
            blockedById: {
              ...state.blockedById,
              [id]: { name, blockedAt: Date.now() },
            },
          };
        }),

      unblockUser: (userUid) =>
        set((state) => {
          const id = String(userUid || '').trim();
          if (!id || !state.blockedById[id]) return state;
          const next = { ...state.blockedById };
          delete next[id];
          return { blockedById: next };
        }),

      isBlocked: (userUid) => {
        const id = String(userUid || '').trim();
        if (!id) return false;
        return Boolean(get().blockedById[id]);
      },
    }),
    {
      name: 'blocked-users-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        blockedById: state.blockedById,
      }),
    }
  )
);
