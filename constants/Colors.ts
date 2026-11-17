export type StatusBarStyle = 'dark' | 'light';

/** Semantic states used by alerts, badges, toasts and status icons. */
export type StatusTone = 'success' | 'warning' | 'danger' | 'info';

export interface StatusColorPair {
  /** Foreground / icon / text colour. */
  color: string;
  /** Tinted background for icon bubbles and soft badges. */
  bg: string;
}

export interface ColorPalette {
  primary: string;
  primaryLight: string;
  primaryGlow: string;
  background: string;
  surface: string;
  surfaceGlass: string;
  card: string;
  cardGlass: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  borderGlass: string;
  divider: string;
  indicator: string;
  sheet: string;
  modalOverlay: string;
  /** Text/icons rendered on top of a `primary` fill. */
  onPrimary: string;
  status: Record<StatusTone, StatusColorPair>;
  statusBar: StatusBarStyle;
}

export interface ColorsType {
  light: ColorPalette;
  dark: ColorPalette;
}

export const Colors: ColorsType = {
  light: {
    primary: '#4648D4',
    primaryLight: 'rgba(70, 72, 212, 0.1)',
    primaryGlow: 'rgba(70, 72, 212, 0.5)',

    background: '#F6F6F8',
    surface: '#FFFFFF',
    surfaceGlass: 'rgba(255, 255, 255, 0.88)',
    card: '#FFFFFF',
    cardGlass: 'rgba(255, 255, 255, 0.92)',

    text: '#0F172A',
    textSecondary: '#64748B',
    textTertiary: '#94A3B8',

    border: '#E2E8F0',
    borderGlass: 'rgba(226, 232, 240, 0.8)',
    divider: 'rgba(0, 0, 0, 0.08)',
    indicator: '#E2E8F0',
    sheet: '#FFFFFF',
    modalOverlay: 'rgba(15, 23, 42, 0.45)',

    onPrimary: '#FFFFFF',

    status: {
      success: { color: '#10B981', bg: 'rgba(16, 185, 129, 0.12)' },
      warning: { color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.12)' },
      danger: { color: '#EF4444', bg: 'rgba(239, 68, 68, 0.10)' },
      info: { color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.12)' },
    },

    statusBar: 'dark',
  },

  dark: {
    primary: '#6366F1',
    primaryLight: 'rgba(99, 102, 241, 0.18)',
    primaryGlow: 'rgba(99, 102, 241, 0.45)',

    background: '#0B0B14', // OLED Pure Black with subtle night depth
    surface: '#13122A', // Deep Indigo Glass surface
    surfaceGlass: 'rgba(19, 18, 42, 0.85)',
    card: '#181736', // Deep Purple/Indigo card
    cardGlass: 'rgba(24, 23, 54, 0.82)',

    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textTertiary: '#64748B',

    border: 'rgba(99, 102, 241, 0.22)', // Subtle indigo glass edge
    borderGlass: 'rgba(129, 140, 248, 0.28)',
    divider: 'rgba(255, 255, 255, 0.10)',
    indicator: '#6366F1',
    sheet: '#121128',
    modalOverlay: 'rgba(11, 11, 20, 0.82)',

    onPrimary: '#FFFFFF',

    status: {
      success: { color: '#34D399', bg: 'rgba(52, 211, 153, 0.16)' },
      warning: { color: '#FBBF24', bg: 'rgba(251, 191, 36, 0.16)' },
      danger: { color: '#F87171', bg: 'rgba(248, 113, 113, 0.16)' },
      info: { color: '#60A5FA', bg: 'rgba(96, 165, 250, 0.16)' },
    },

    statusBar: 'light',
  },
};

export type ColorScheme = keyof typeof Colors;
