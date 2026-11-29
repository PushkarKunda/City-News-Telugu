// store/reportedContentStore.ts
//
// Persists which news articles and posts the user has already reported
// so a user cannot submit duplicate reports for the same story.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ReportedContentType = 'news' | 'post';

export interface ReportedRecord {
  reason: string;
  reportedAt: number;
}

export const makeReportKey = (contentType: ReportedContentType, contentId: string): string =>
  `${contentType}:${String(contentId).trim()}`;

interface ReportedContentState {
  reportedByKey: Record<string, ReportedRecord>;
  markReported: (contentType: ReportedContentType, contentId: string, reason: string) => void;
  hasReported: (contentType: ReportedContentType, contentId: string) => boolean;
  getReportRecord: (contentType: ReportedContentType, contentId: string) => ReportedRecord | undefined;
}

const MAX_STORED_REPORTS = 500;

export const useReportedContentStore = create<ReportedContentState>()(
  persist(
    (set, get) => ({
      reportedByKey: {},

      markReported: (contentType, contentId, reason) =>
        set((state) => {
          const cleanId = String(contentId || '').trim();
          if (!cleanId) return state;
          const key = makeReportKey(contentType, cleanId);
          // Prevent overwriting an existing report
          if (state.reportedByKey[key]) return state;

          const nextEntries = Object.entries(state.reportedByKey);
          if (nextEntries.length >= MAX_STORED_REPORTS) {
            nextEntries.sort((a, b) => a[1].reportedAt - b[1].reportedAt);
            nextEntries.splice(0, nextEntries.length - MAX_STORED_REPORTS + 1);
          }

          const nextMap = Object.fromEntries(nextEntries);
          nextMap[key] = {
            reason,
            reportedAt: Date.now(),
          };

          return { reportedByKey: nextMap };
        }),

      hasReported: (contentType, contentId) => {
        const cleanId = String(contentId || '').trim();
        if (!cleanId) return false;
        return Boolean(get().reportedByKey[makeReportKey(contentType, cleanId)]);
      },

      getReportRecord: (contentType, contentId) => {
        const cleanId = String(contentId || '').trim();
        if (!cleanId) return undefined;
        return get().reportedByKey[makeReportKey(contentType, cleanId)];
      },
    }),
    {
      name: 'reported-content-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        reportedByKey: state.reportedByKey,
      }),
    }
  )
);
