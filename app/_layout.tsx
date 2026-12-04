// app/_layout.tsx
import React, { useEffect, useState } from 'react';
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import {
  NotoSansTelugu_400Regular,
  NotoSansTelugu_600SemiBold,
  NotoSansTelugu_700Bold,
} from '@expo-google-fonts/noto-sans-telugu';

import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';

// CRITICAL: WebBrowser must be before any component
import * as WebBrowser from 'expo-web-browser';

import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  AppState,
  Platform,
  Linking,
} from 'react-native';
import { Icon } from '@/components/ui/icons';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '@/utils/haptics';
import { parseShareDeepLink } from '@/utils/share';

// ✅ CRITICAL: Firebase imports before usage
import '@react-native-firebase/app';
import '@react-native-firebase/auth';

// ✅ FIXED: Named import (not default)
import { checkFirebaseConnection } from '@/services/firebase';

import { useAuthStore } from '@/store/authStore';
import { useStore } from '@/store/useStore';
import { setOnUnauthorizedCallback } from '@/services/api/client';
import { useTheme } from '@/hooks/useTheme';
import { useRealtimeReconciliation } from '@/hooks/useRealtimeReconciliation';
import { PushNotificationsProvider } from '@/hooks/usePushNotifications';
import { bindQueryFocus } from '@/services/queryFocus';
import { bindSessionCache, queryClient } from '@/services/queryClient';
import { screenKeys } from '@/hooks/useScreens';
import { RemoteAppGate } from '@/components/RemoteAppGate';
WebBrowser.maybeCompleteAuthSession();

// ─── Splash Screen ────────────────────────────────────────────────────────────
SplashScreen.preventAutoHideAsync();

// ─── Global Text Interceptor ──────────────────────────────────────────────────
// Fast path: most <Text> nodes in the app explicitly set Poppins/Telugu in
// their style. For those we skip ALL work (previously every Text render paid
// a StyleSheet.flatten + object allocation on the JS thread — expensive on
// low-end Android). Only nodes with an unset/system fontFamily are patched.
const originalTextRender = (Text as any).render;
if (originalTextRender) {
  (Text as any).render = function (props: any, ref: any) {
    let newProps = props;
    try {
      const style = props?.style;
      if (style) {
        // Scan the (possibly nested) style array WITHOUT StyleSheet.flatten,
        // which merges styles into a new object on every render.
        const list = Array.isArray(style) ? style.flat(Infinity) : [style];
        let family: string | undefined;
        let weight: string | undefined;
        for (let i = list.length - 1; i >= 0; i--) {
          const s = list[i];
          if (s == null || typeof s !== 'object') continue;
          if (family === undefined && s.fontFamily !== undefined) family = s.fontFamily;
          if (weight === undefined && s.fontWeight !== undefined) weight = String(s.fontWeight);
          if (family !== undefined && weight !== undefined) break;
        }

        // Only patch when the effective font family is unset/system, i.e.
        // nodes that deliberately set Poppins or Telugu escape for free.
        const needsFamily =
          !family ||
          family === 'System' ||
          family === 'sans-serif' ||
          family === 'normal';
        if (needsFamily) {
          const injectedStyle: Record<string, string> = {
            fontFamily:
              weight === 'bold' ||
              weight === '700' ||
              weight === '800' ||
              weight === '900'
                ? 'Poppins_700Bold'
                : weight === '600'
                  ? 'Poppins_600SemiBold'
                  : weight === '500'
                    ? 'Poppins_500Medium'
                    : 'Poppins_400Regular',
          };
          newProps = {
            ...props,
            style: [props.style, injectedStyle],
          };
        }
      }
    } catch (e) {
      console.warn('⚠️ Text interceptor error:', e);
    }
    return originalTextRender.call(this, newProps, ref);
  };
}

// ─── Realtime Setup ───────────────────────────────────────────────────────────
function RealtimeInitializer({ children }: { children: React.ReactNode }) {
  useRealtimeReconciliation();
  return <>{children}</>;
}

// ─── Non-Blocking Offline Banner ─────────────────────────────────────────────
function OfflineNotice({ colors, isDark }: { colors: any; isDark: boolean }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [isConnected, setIsConnected] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = NetInfo.addEventListener((netState) => {
      const connected = netState.isConnected ?? true;
      if (connected && !isConnected) {
        setJustReconnected(true);
        setIsConnected(true);
        reconnectTimer = setTimeout(() => {
          setJustReconnected(false);
        }, 2800);
      } else if (!connected && isConnected) {
        setIsConnected(false);
        setDismissed(false);
        setJustReconnected(false);
      }
    });

    return () => {
      unsubscribe();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [isConnected]);

  if ((isConnected && !justReconnected) || dismissed) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.offlineBannerWrap,
        { top: Math.max(insets.top + 6, 16) },
      ]}
    >
      <View
        style={[
          styles.offlineBannerCard,
          justReconnected
            ? styles.onlineCardBg
            : isDark
              ? styles.offlineDarkBg
              : styles.offlineLightBg,
        ]}
      >
        <Icon
          name={justReconnected ? 'checkmark-circle' : 'cloud-offline'}
          size={16}
          color={justReconnected ? '#10B981' : '#F59E0B'}
          style={{ marginRight: 8 }}
        />
        <Text
          style={[
            styles.offlineText,
            {
              color: justReconnected
                ? isDark
                  ? '#A7F3D0'
                  : '#065F46'
                : isDark
                  ? '#F1F5F9'
                  : '#1E293B',
            },
          ]}
          numberOfLines={1}
        >
          {justReconnected
            ? 'తిరిగి కనెక్ట్ అయ్యారు · Back online'
            : 'ఆఫ్‌లైన్‌లో ఉన్నారు · Reading cached news'}
        </Text>

        {!justReconnected && (
          <TouchableOpacity
            style={styles.offlineActionBtn}
            onPress={() => {
              haptics.tap();
              router.push('/(tabs)/reading-history');
            }}
            activeOpacity={0.75}
          >
            <Text style={styles.offlineActionText}>Saved</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.offlineDismissBtn}
          onPress={() => {
            haptics.tap();
            setDismissed(true);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Dismiss offline banner"
        >
          <Icon name="close" size={14} color={isDark ? '#94A3B8' : '#64748B'} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Root Layout ──────────────────────────────────────────────────────────────
export default function RootLayout() {
  const { colors, isDark } = useTheme();
  const router = useRouter();

  // ✅ Zustand selectors (avoid full store destructuring)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);

  const [, setAppReady] = useState(false);

  // ─── Font Loading ─────────────────────────────────────────────────────────
  // App icons are SVG-based (Lucide) so they need no font preload. Only the
  // handful of brand marks (Google, WhatsApp, YouTube, ...) still use the
  // FontAwesome font, so we preload just that.
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    NotoSansTelugu_400Regular,
    NotoSansTelugu_600SemiBold,
    NotoSansTelugu_700Bold,
    ...FontAwesome.font,
  });

  // ─── Firebase Init ────────────────────────────────────────────────────────
  useEffect(() => {
    // Web already uses document visibility; native apps need AppState.
    if (Platform.OS === 'web') return;
    return bindQueryFocus(AppState, focusManager);
  }, []);

  useEffect(() => {
    // ✅ FIXED: void operator so no floating promise warning
    void checkFirebaseConnection();
  }, []);

  // ─── Silent OTA JS Update Check (Production) ─────────────────────────────
  useEffect(() => {
    if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) return;
    let cancelled = false;
    (async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable && !cancelled) {
          await Updates.fetchUpdateAsync();
        }
      } catch {
        // Silent fallback — never block app startup if update check fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ─── Token Refresh Failure Handler ───────────────────────────────────────
  useEffect(() => {
    const unsubscribe = bindSessionCache(useAuthStore);
    setOnUnauthorizedCallback(() => {
      void useAuthStore.getState().expireSession();
    });
    return () => {
      unsubscribe();
      setOnUnauthorizedCallback(null);
    };
  }, []);

  // ─── Fetch Current User Profile & Sync Provider ──────────────────────────
  useEffect(() => {
    void useAuthStore.getState().fetchUser();
  }, []);

  // ─── Refresh Access When App Returns To Foreground ───────────────────────
  // Publisher access is granted/revoked from the admin portal. Re-reading the
  // profile when the app becomes active makes those changes take effect
  // without asking the user to sign in or apply again.
  useEffect(() => {
    if (Platform.OS === 'web') return;

    let inFlight = false;
    const unsubscribe = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || inFlight) return;
      inFlight = true;
      void useAuthStore
        .getState()
        .refreshAccess()
        .then(() => {
          // The profile aggregate embeds the dashboard + publisher CTA, so
          // refetch it after an access change instead of keeping stale data.
          void queryClient.invalidateQueries({ queryKey: screenKeys.profile });
        })
        .finally(() => {
          inFlight = false;
        });
    });

    return () => unsubscribe.remove();
  }, []);

  // ─── User Store Sync ─────────────────────────────────────────────────────
  useEffect(() => {
    if (isAuthenticated && user) {
      useStore.getState().setUser(user);
    } else {
      useStore.getState().setUser(null);
    }
  }, [isAuthenticated, user]);

  // ─── Hide Splash Screen ──────────────────────────────────────────────────
  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => { });
      setAppReady(true);
    }
  }, [fontsLoaded, fontError]);

  // ─── Shared Link / Deep Link Listener (Warm Start) ────────────────────────
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = Linking.addEventListener('url', ({ url }) => {
      const target = parseShareDeepLink(url);
      if (target) {
        router.push({
          pathname: target.pathname,
          params: target.params,
        });
      }
    });
    return () => subscription.remove();
  }, [router]);

  // ─── Guards ───────────────────────────────────────────────────────────────

  if (!fontsLoaded && !fontError) {
    return null;
  }

  // ─── Main Navigation ──────────────────────────────────────────────────────
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PushNotificationsProvider>
          <RealtimeInitializer>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <StatusBar
                style={isDark ? 'light' : 'dark'}
                translucent
                backgroundColor="transparent"
              />

              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                  animation: 'fade',
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(onboarding)" />
                <Stack.Screen name="(tabs)" />

                {/* ✅ FIXED: Use animation prop not animationEnabled */}
                <Stack.Screen
                  name="news/[id]"
                  options={{
                    animation: 'slide_from_right',
                  }}
                />
                <Stack.Screen
                  name="posts/[id]"
                  options={{
                    animation: 'slide_from_right',
                  }}
                />
                <Stack.Screen
                  name="user/[id]"
                  options={{
                    animation: 'slide_from_right',
                  }}
                />
                <Stack.Screen
                  name="(publisher)"
                  options={{
                    animation: 'slide_from_right',
                  }}
                />
                <Stack.Screen
                  name="webview"
                  options={{
                    animation: 'slide_from_right',
                  }}
                />
              </Stack>

              {/* Non-blocking Offline Notification Banner */}
              <OfflineNotice colors={colors} isDark={isDark} />

              {/* Remote Maintenance / Force-Update Gate */}
              <RemoteAppGate />
            </GestureHandlerRootView>
          </RealtimeInitializer>
        </PushNotificationsProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  offlineBannerWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 9999,
    alignItems: 'center',
  },
  offlineBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    maxWidth: 420,
    width: '100%',
  },
  offlineLightBg: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  offlineDarkBg: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
  },
  onlineCardBg: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  offlineText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Poppins_500Medium',
  },
  offlineActionBtn: {
    backgroundColor: '#4648D4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    marginLeft: 6,
  },
  offlineActionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'Poppins_600SemiBold',
  },
  offlineDismissBtn: {
    marginLeft: 6,
    padding: 3,
  },
  loadingCard: {
    padding: 48,
    borderRadius: 16,
    alignItems: 'center',
    gap: 16,
    minWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Poppins_500Medium',
  },
});
