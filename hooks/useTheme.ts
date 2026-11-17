import { useMemo } from 'react';
import { Colors } from '@/constants/Colors';
import type { ColorPalette, ColorScheme } from '@/constants/Colors';
import { useAppColorScheme } from '@/hooks/useAppColorScheme';

export interface Theme {
  /** Resolved scheme currently in effect: `'light'` or `'dark'`. */
  scheme: ColorScheme;
  /** Palette for the active scheme. */
  colors: ColorPalette;
  /** Convenience flag for conditional styling. */
  isDark: boolean;
}

/**
 * useTheme — single entry point for colours in the app.
 *
 * Replaces the three-line bootstrap that used to be copy-pasted into
 * every screen:
 *
 *   const colorScheme = useAppColorScheme();
 *   const colors = Colors[colorScheme ?? 'light'];
 *   const isDark = colorScheme === 'dark';
 *
 * Now:
 *
 *   const { colors, isDark, scheme } = useTheme();
 */
export function useTheme(): Theme {
  const activeScheme = useAppColorScheme();

  return useMemo(() => {
    const scheme: ColorScheme = activeScheme === 'dark' ? 'dark' : 'light';
    return {
      scheme,
      colors: Colors[scheme],
      isDark: scheme === 'dark',
    };
  }, [activeScheme]);
}

export default useTheme;
