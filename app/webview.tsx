import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Platform,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { Icon } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/utils/haptics';

export default function InAppWebViewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const webViewRef = useRef<WebView>(null);

  const params = useLocalSearchParams<{
    url?: string;
    title?: string;
    source?: string;
    articleId?: string;
    articleType?: string;
  }>();

  const rawUrl = typeof params.url === 'string' ? params.url.trim() : '';
  const initialTitle = typeof params.title === 'string' ? params.title : '';
  const sourceName = typeof params.source === 'string' ? params.source : '';
  const articleId = typeof params.articleId === 'string' ? params.articleId : '';
  const articleType = typeof params.articleType === 'string' ? params.articleType : 'news';

  // Clean and validate URL
  const targetUrl = useMemo(() => {
    if (!rawUrl) return '';
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return `https://${rawUrl}`;
  }, [rawUrl]);

  // Extract friendly hostname for display (e.g. eenadu.net)
  const displayHost = useMemo(() => {
    if (sourceName) return sourceName;
    try {
      if (targetUrl) {
        const parsed = new URL(targetUrl);
        return parsed.hostname.replace(/^www\./i, '');
      }
    } catch {
      // fallback
    }
    return 'Web Reader';
  }, [sourceName, targetUrl]);

  const [currentUrl, setCurrentUrl] = useState(targetUrl);
  const [pageTitle, setPageTitle] = useState(initialTitle);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorDesc, setErrorDesc] = useState('');

  // Animated progress bar
  const progressAnim = useRef(new Animated.Value(0)).current;

  const handleLoadProgress = ({ nativeEvent }: { nativeEvent: { progress: number } }) => {
    const { progress } = nativeEvent;
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 120,
      useNativeDriver: false,
    }).start();

    if (progress >= 1) {
      setTimeout(() => {
        progressAnim.setValue(0);
      }, 300);
    }
  };

  const handleNavigationStateChange = (navState: WebViewNavigation) => {
    setCanGoBack(navState.canGoBack);
    setCanGoForward(navState.canGoForward);
    if (navState.url) {
      setCurrentUrl(navState.url);
    }
    if (navState.title && !navState.title.startsWith('http')) {
      setPageTitle(navState.title);
    }
    setLoading(navState.loading);
  };

  // Hardware Back button handling (Android)
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const onBackPress = () => {
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      router.back();
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [canGoBack, router]);

  const handleBackPress = useCallback(() => {
    haptics.tap();
    if (canGoBack && webViewRef.current) {
      webViewRef.current.goBack();
    } else {
      router.back();
    }
  }, [canGoBack, router]);

  const handleClosePress = useCallback(() => {
    haptics.tap();
    router.back();
  }, [router]);

  const handleReload = useCallback(() => {
    haptics.select();
    setHasError(false);
    webViewRef.current?.reload();
  }, []);

  const handleShare = useCallback(async () => {
    haptics.select();
    const urlToShare = currentUrl || targetUrl;
    if (!urlToShare) return;
    try {
      await Share.share({
        title: pageTitle || displayHost,
        message: `${pageTitle ? `${pageTitle}\n` : ''}${urlToShare}`,
        url: urlToShare,
      });
    } catch {
      // ignore cancel
    }
  }, [currentUrl, targetUrl, pageTitle, displayHost]);

  const handleOpenExternal = useCallback(() => {
    haptics.select();
    const urlToOpen = currentUrl || targetUrl;
    if (urlToOpen) {
      WebBrowser.openBrowserAsync(urlToOpen, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
      });
    }
  }, [currentUrl, targetUrl]);

  const isSecure = targetUrl.startsWith('https://');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Header Bar */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top,
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.headerInner}>
          {/* Back / Close button */}
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={handleBackPress}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={canGoBack ? 'Go back' : 'Close'}
          >
            <Icon
              name={canGoBack ? 'arrow-left' : 'close'}
              size={22}
              color={colors.text}
            />
          </TouchableOpacity>

          {/* Site identity & Title */}
          <View style={styles.titleWrapper}>
            <View style={styles.hostRow}>
              {isSecure ? (
                <Icon
                  name="lock-closed-outline"
                  size={12}
                  color={colors.primary}
                  style={styles.lockIcon}
                />
              ) : (
                <Icon
                  name="globe"
                  size={12}
                  color={colors.textSecondary}
                  style={styles.lockIcon}
                />
              )}
              <Text
                style={[styles.hostText, { color: colors.text }]}
                numberOfLines={1}
              >
                {displayHost}
              </Text>
            </View>
            <Text
              style={[styles.urlSubtitle, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {pageTitle || currentUrl}
            </Text>
          </View>

          {/* Action buttons */}
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={handleReload}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Reload webpage"
            >
              <Icon name="refresh-outline" size={19} color={colors.text} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconBtn}
              onPress={handleShare}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Share webpage"
            >
              <Icon name="share-social-outline" size={19} color={colors.text} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconBtn}
              onPress={handleOpenExternal}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Open in external browser"
            >
              <Icon name="open-outline" size={19} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Animated Loading Progress Bar */}
        <View style={styles.progressBarBg}>
          <Animated.View
            style={[
              styles.progressBarFill,
              {
                backgroundColor: colors.primary,
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
      </View>

      {/* Main WebView Content */}
      <View style={styles.webWrapper}>
        {Boolean(targetUrl) && !hasError && (
          <WebView
            ref={webViewRef}
            source={{ uri: targetUrl }}
            style={styles.webview}
            onLoadProgress={handleLoadProgress}
            onNavigationStateChange={handleNavigationStateChange}
            onLoadStart={() => {
              setLoading(true);
              setHasError(false);
            }}
            onLoadEnd={() => setLoading(false)}
            onError={(syntheticEvent) => {
              const { nativeEvent } = syntheticEvent;
              setLoading(false);
              setHasError(true);
              setErrorDesc(nativeEvent.description || 'Webpage could not be loaded');
            }}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            allowsBackForwardNavigationGestures={true}
            mixedContentMode="compatibility"
            allowsFullscreenVideo={true}
            setSupportMultipleWindows={false}
            renderLoading={() => (
              <View style={[styles.loadingOverlay, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                  పేజీ లోడ్ అవుతోంది...
                </Text>
              </View>
            )}
          />
        )}

        {/* Error / Offline State */}
        {(hasError || !targetUrl) && (
          <View style={[styles.errorContainer, { backgroundColor: colors.background }]}>
            <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Icon name="alert-circle" size={44} color="#EF4444" />
              <Text style={[styles.errorTitle, { color: colors.text }]}>
                వెబ్‌పేజీ తెరవలేకపోయాం
              </Text>
              <Text style={[styles.errorDesc, { color: colors.textSecondary }]}>
                {errorDesc || 'ఈ కథనం వెబ్‌సైట్ లింక్ సరిగ్గా స్పందించలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.'}
              </Text>
              <View style={styles.errorActions}>
                {Boolean(articleId) && (
                  <TouchableOpacity
                    style={[styles.errorBtn, { backgroundColor: colors.primary }]}
                    onPress={() => {
                      haptics.tap();
                      router.replace({
                        pathname: articleType === 'post' ? '/posts/[id]' : '/news/[id]',
                        params: { id: articleId, type: articleType },
                      });
                    }}
                    activeOpacity={0.8}
                  >
                    <Icon name="newspaper-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.errorBtnText}>యాప్‌లో చదవండి (Read in App)</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.errorBtnOutline, { borderColor: colors.border }]}
                  onPress={handleReload}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.errorBtnOutlineText, { color: colors.text }]}>రీట్రై (Retry)</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  headerInner: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 19,
  },
  titleWrapper: {
    flex: 1,
    marginHorizontal: 8,
    justifyContent: 'center',
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lockIcon: {
    marginRight: 4,
  },
  hostText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
  },
  urlSubtitle: {
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressBarBg: {
    height: 2.5,
    width: '100%',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
  },
  webWrapper: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontFamily: 'Poppins_500Medium',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorCard: {
    width: '100%',
    maxWidth: 360,
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Poppins_700Bold',
    textAlign: 'center',
  },
  errorDesc: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
  errorActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    width: '100%',
  },
  errorBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  errorBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Poppins_600SemiBold',
  },
  errorBtnOutline: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorBtnOutlineText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Poppins_600SemiBold',
  },
});
