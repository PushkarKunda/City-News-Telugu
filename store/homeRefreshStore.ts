import { create } from 'zustand';

/**
 * Lightweight bridge between the custom tab bar and the Home screen.
 *
 * Tapping the already-focused Home tab cannot be handled inside the tab bar
 * itself: the Home screen owns the data queries, the loading state and the
 * error UI. The tab bar therefore only bumps `refreshRequestId`; the Home
 * screen listens for the change and runs the actual refresh.
 */
interface HomeRefreshState {
  /** Incremented once per Home-tab refresh request. */
  refreshRequestId: number;
  requestRefresh: () => void;
}

export const useHomeRefreshStore = create<HomeRefreshState>((set) => ({
  refreshRequestId: 0,
  requestRefresh: () =>
    set((state) => ({ refreshRequestId: state.refreshRequestId + 1 })),
}));
