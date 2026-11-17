// store/readingLibraryStore.ts
//
// Local reading history and offline-saved articles.
// Everything here is device-local: it never blocks on the network and works
// when the app is offline. Article images are cached by expo-image's disk
// cache, so the stored URI is enough to render the saved card later.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type SavedArticleType = 'news' | 'post';

export interface SavedArticle {
  id: string;
  type: SavedArticleType;
  title: string;
  summary: string;
  imageUrl?: string;
  source?: string;
  category?: string;
  publishedAt?: string;
  readAt: number;
  savedAt?: number;
}

interface ReadingLibraryState {
  history: SavedArticle[];
  offline: SavedArticle[];
  recordRead: (article: Omit<SavedArticle, 'readAt' | 'savedAt'>) => void;
  clearHistory: () => void;
  removeHistory: (id: string) => void;
  saveOffline: (article: Omit<SavedArticle, 'readAt' | 'savedAt'>) => void;
  removeOffline: (id: string) => void;
  isSavedOffline: (id: string) => boolean;
}

const HISTORY_LIMIT = 100;
const OFFLINE_LIMIT = 50;

const dedupe = (items: SavedArticle[], next: SavedArticle, limit: number) => {
  const withoutExisting = items.filter((item) => item.id !== next.id);
  return [next, ...withoutExisting].slice(0, limit);
};

export const useReadingLibraryStore = create<ReadingLibraryState>()(
  persist(
    (set, get) => ({
      history: [],
      offline: [],

      recordRead: (article) =>
        set((state) => {
          if (!article.id) return state;
          const existing = state.history.find((item) => item.id === article.id);
          const next: SavedArticle = {
            ...article,
            // Preserve the original save timestamp if this article is already
            // in the offline list.
            savedAt: state.offline.find((item) => item.id === article.id)?.savedAt,
            readAt: Date.now(),
            ...(existing?.savedAt ? { savedAt: existing.savedAt } : {}),
          };
          return { history: dedupe(state.history, next, HISTORY_LIMIT) };
        }),

      clearHistory: () => set({ history: [] }),

      removeHistory: (id) =>
        set((state) => ({
          history: state.history.filter((item) => item.id !== id),
        })),

      saveOffline: (article) =>
        set((state) => {
          if (!article.id) return state;
          const existing = state.offline.find((item) => item.id === article.id);
          const next: SavedArticle = {
            ...article,
            readAt: existing?.readAt ?? Date.now(),
            savedAt: Date.now(),
          };
          return { offline: dedupe(state.offline, next, OFFLINE_LIMIT) };
        }),

      removeOffline: (id) =>
        set((state) => ({
          offline: state.offline.filter((item) => item.id !== id),
        })),

      isSavedOffline: (id) => get().offline.some((item) => item.id === id),
    }),
    {
      name: '@city_news_reading_library',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        history: state.history,
        offline: state.offline,
      }),
    }
  )
);

export const articleFromNews = (article: any, type: SavedArticleType = 'news'): Omit<SavedArticle, 'readAt' | 'savedAt'> => ({
  id: String(article?.news_uid || article?.post_uid || article?.id || ''),
  type,
  title: article?.title || 'Untitled story',
  summary: article?.summary || article?.content || '',
  imageUrl: article?.image_url || article?.original_image_url || undefined,
  source: article?.source || article?.source_name || undefined,
  category: article?.category_names?.[0] || (type === 'post' ? 'Community' : undefined),
  publishedAt: article?.created_at || undefined,
});
