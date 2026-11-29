// components/ShareSheet.tsx
//
// Bottom-sheet share dialog for stories and community posts. Modelled on the
// sharing flow readers know from vernacular news apps (WhatsApp first, a short
// branded message, copy link, and a share count) but implemented from scratch
// with this app's own layout, copy and colours.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { haptics } from '@/utils/haptics';
import { Icon } from '@/components/ui/icons';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import ShareImageCard, { SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH } from '@/components/ShareImageCard';
import { isShareImageAvailable, shareViewAsImage } from '@/utils/shareImage';
import {
  buildShareMessage,
  facebookShareUrl,
  formatShareCount,
  telegramShareUrl,
  whatsappShareUrl,
  whatsappWebShareUrl,
  type SharePlatform,
} from '@/utils/share';

interface ShareSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  summary?: string | null;
  url: string;
  imageUrl?: string | null;
  category?: string | null;
  source?: string | null;
  publishedAt?: string | null;
  shareCount?: number;
  onShared?: (platform: SharePlatform) => void;
  onReport?: () => void;
  isReported?: boolean;
}

type ClipboardModule = typeof import('expo-clipboard');

// Like expo-speech, expo-clipboard needs a native module. Load it lazily so an
// older dev build can still open the sheet; Copy then falls back to the native
// share dialog instead of crashing the reader.
let cachedClipboard: ClipboardModule | null | undefined;

const loadClipboard = (): ClipboardModule | null => {
  if (cachedClipboard === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cachedClipboard = require('expo-clipboard') as ClipboardModule;
    } catch {
      cachedClipboard = null;
    }
  }
  return cachedClipboard;
};

const tapFeedback = () => {
  haptics.tap();
};

export function ShareSheet({
  visible,
  onClose,
  title,
  summary,
  url,
  imageUrl,
  category,
  source,
  publishedAt,
  shareCount = 0,
  onShared,
  onReport,
  isReported = false,
}: ShareSheetProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [isCopied, setIsCopied] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Share-as-image state. The card is mounted only while an image is being
  // prepared, then captured and handed to the OS share sheet.
  const [imageStatus, setImageStatus] = useState<'idle' | 'preparing'>('idle');
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [cardReady, setCardReady] = useState(false);
  const [cardImageReady, setCardImageReady] = useState(false);
  const cardRef = useRef<View>(null);
  const captureStartedRef = useRef(false);
  const captureCancelledRef = useRef(false);

  const message = buildShareMessage({ title, summary, url });
  const categoryLabel = category?.trim();
  const sourceLabel = source?.trim();
  const hasCardImage = Boolean(imageUrl);
  const cardScale =
    Platform.OS === 'web'
      ? 1
      : Math.min(
          1,
          Math.max(0.62, (windowWidth - 48) / SHARE_CARD_WIDTH),
          Math.max(0.5, (windowHeight * 0.62) / SHARE_CARD_HEIGHT)
        );

  useEffect(() => {
    if (!visible) {
      setIsCopied(false);
      setImageStatus('idle');
      setImageNotice(null);
      captureCancelledRef.current = true;
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    }
  }, [visible]);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    },
    []
  );

  const finish = useCallback(
    (platform: SharePlatform) => {
      onShared?.(platform);
      onClose();
    },
    [onClose, onShared]
  );

  const runImageShare = useCallback(async () => {
    if (captureStartedRef.current || captureCancelledRef.current) return;
    captureStartedRef.current = true;

    const result = await shareViewAsImage({ viewRef: cardRef, title, visible: true });
    if (captureCancelledRef.current) return;

    setImageStatus('idle');
    if (result.ok) {
      setImageNotice(null);
      finish('image');
      return;
    }
    if (result.reason === 'unsupported') {
      setImageNotice(
        'Image sharing needs the latest app build. Update the app, or tap More to share the link.'
      );
    } else if (result.reason === 'capture-failed') {
      setImageNotice('Couldn’t create the image. Try again, or tap More to share the link.');
    } else {
      setImageNotice('Image sharing didn’t complete. Try again, or tap More to share the link.');
    }
  }, [finish, title]);

  const startImageShare = useCallback(() => {
    tapFeedback();
    if (!isShareImageAvailable()) {
      setImageNotice(
        'Image sharing needs the latest app build. Update the app, or tap More to share the link.'
      );
      return;
    }
    captureCancelledRef.current = false;
    captureStartedRef.current = false;
    setCardReady(false);
    setCardImageReady(false);
    setImageNotice(null);
    setImageStatus('preparing');
  }, []);

  const cancelImageShare = useCallback(() => {
    captureCancelledRef.current = true;
    captureStartedRef.current = true;
    setImageStatus('idle');
  }, []);

  // Capture as soon as the card and its hero image have painted. The short
  // delay lets the frame settle so the bitmap never catches a half-drawn card.
  useEffect(() => {
    if (imageStatus !== 'preparing' || !cardReady) return;
    if (hasCardImage && !cardImageReady) return;
    const timer = setTimeout(() => void runImageShare(), 260);
    return () => clearTimeout(timer);
  }, [cardImageReady, cardReady, hasCardImage, imageStatus, runImageShare]);

  // Safety net for photos that never report a load event (offline, blocked CDN).
  useEffect(() => {
    if (imageStatus !== 'preparing') return;
    const timer = setTimeout(() => void runImageShare(), 3800);
    return () => clearTimeout(timer);
  }, [imageStatus, runImageShare]);

  const copyLink = useCallback(async () => {
    tapFeedback();
    const Clipboard = loadClipboard();
    if (Clipboard?.setStringAsync) {
      try {
        await Clipboard.setStringAsync(url);
        setIsCopied(true);
        onShared?.('copy');
        if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = setTimeout(() => setIsCopied(false), 2200);
        return;
      } catch {
        // Fall through to the native share dialog.
      }
    }
    try {
      await Share.share({ title, message, url: Platform.OS === 'ios' ? url : undefined });
    } catch {}
  }, [message, onShared, title, url]);

  const shareNative = useCallback(async () => {
    tapFeedback();
    if (Platform.OS === 'web') {
      const navigatorShare = (globalThis as any)?.navigator?.share;
      if (navigatorShare) {
        try {
          await navigatorShare.call((globalThis as any).navigator, { title, text: message, url });
          finish('native');
        } catch {}
      } else {
        await copyLink();
      }
      return;
    }
    try {
      await Share.share({
        title,
        message,
        url: Platform.OS === 'ios' ? url : undefined,
      });
      finish('native');
    } catch {}
  }, [copyLink, finish, message, title, url]);

  const shareWhatsApp = useCallback(async () => {
    tapFeedback();
    const appUrl = whatsappShareUrl(message);
    try {
      // Try the app scheme directly. Android 11 package-visibility rules can
      // make canOpenURL report false even when WhatsApp is installed.
      await Linking.openURL(appUrl);
    } catch {
      try {
        await Linking.openURL(whatsappWebShareUrl(message));
      } catch {
        try {
          await Share.share({
            title,
            message,
            url: Platform.OS === 'ios' ? url : undefined,
          });
        } catch {
          return;
        }
      }
    }
    finish('whatsapp');
  }, [finish, message, title, url]);

  const shareToWeb = useCallback(
    async (platform: 'facebook' | 'telegram') => {
      tapFeedback();
      const target =
        platform === 'facebook' ? facebookShareUrl(url) : telegramShareUrl(url, message);
      try {
        await Linking.openURL(target);
        finish(platform);
      } catch {
        await shareNative();
      }
    },
    [finish, message, shareNative, url]
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.overlay, { backgroundColor: colors.modalOverlay }]}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFillObject} />
        </TouchableWithoutFeedback>

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#161726' : '#FFFFFF',
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              paddingBottom: Math.max(insets.bottom, 16) + 10,
            },
          ]}
        >
          <View style={styles.dragHandleWrap}>
            <View
              style={[
                styles.dragHandle,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.14)' },
              ]}
            />
          </View>

          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>Share with friends</Text>
              <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                Send this story on WhatsApp or copy the link
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Close share dialog"
              accessibilityRole="button"
            >
              <Icon name="close" size={22} color={colors.textTertiary} />
            </TouchableOpacity>
          </View>

          {/* Story preview — mirrors the story card readers are sharing. */}
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
              },
            ]}
          >
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={styles.previewImage}
                contentFit="cover"
                cachePolicy="disk"
              />
            ) : (
              <View
                style={[
                  styles.previewImage,
                  styles.previewImageFallback,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' },
                ]}
              >
                <Icon name="newspaper-outline" size={24} color={colors.textTertiary} />
              </View>
            )}
            <View style={styles.previewText}>
              <Text style={[styles.previewTitle, { color: colors.text }]} numberOfLines={2}>
                {title}
              </Text>
              <View style={styles.previewMetaRow}>
                {categoryLabel ? (
                  <Text style={[styles.previewCategory, { color: colors.primary }]} numberOfLines={1}>
                    #{categoryLabel.replace(/\s+/g, '')}
                  </Text>
                ) : null}
                {sourceLabel ? (
                  <Text
                    style={[styles.previewSource, { color: colors.textTertiary }]}
                    numberOfLines={1}
                  >
                    {sourceLabel}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* Primary action: WhatsApp, the default sharing channel for this audience. */}
          <TouchableOpacity
            style={styles.whatsappButton}
            onPress={shareWhatsApp}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Share on WhatsApp"
          >
            <Icon name="whatsapp" size={21} color="#FFFFFF" />
            <Text style={styles.whatsappButtonText}>Share on WhatsApp</Text>
          </TouchableOpacity>

          {/* Share-as-image: sends a branded story card instead of a link. */}
          <TouchableOpacity
            style={[
              styles.imageButton,
              {
                backgroundColor: isDark ? 'rgba(99,102,241,0.14)' : '#EEF2FF',
                borderColor: isDark ? 'rgba(99,102,241,0.4)' : '#C7D2FE',
              },
            ]}
            onPress={startImageShare}
            disabled={imageStatus === 'preparing'}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Share this story as an image"
            accessibilityState={{ busy: imageStatus === 'preparing' }}
          >
            {imageStatus === 'preparing' ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Icon name="image-outline" size={20} color={colors.primary} />
            )}
            <Text style={[styles.imageButtonText, { color: colors.primary }]}>
              {imageStatus === 'preparing' ? 'Creating image…' : 'Share as image'}
            </Text>
          </TouchableOpacity>

          {imageNotice ? (
            <View
              style={[
                styles.noticeStrip,
                {
                  backgroundColor: isDark ? 'rgba(245,158,11,0.14)' : '#FFFBEB',
                  borderColor: isDark ? 'rgba(245,158,11,0.35)' : '#FDE68A',
                },
              ]}
            >
              <Icon name="information-circle-outline" size={15} color="#D97706" />
              <Text
                style={[styles.noticeText, { color: isDark ? '#FBBF24' : '#92400E' }]}
              >
                {imageNotice}
              </Text>
            </View>
          ) : null}

          {/* Secondary destinations. */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.action}
              onPress={copyLink}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={isCopied ? 'Link copied' : 'Copy story link'}
            >
              <View
                style={[
                  styles.actionIcon,
                  {
                    backgroundColor: isCopied
                      ? isDark
                        ? 'rgba(16,185,129,0.18)'
                        : '#ECFDF5'
                      : isDark
                        ? 'rgba(255,255,255,0.07)'
                        : '#F1F5F9',
                  },
                ]}
              >
                <Icon
                  name={isCopied ? 'checkmark' : 'link-outline'}
                  size={21}
                  color={isCopied ? '#10B981' : colors.textSecondary}
                />
              </View>
              <Text
                style={[styles.actionLabel, { color: isCopied ? '#10B981' : colors.textSecondary }]}
                numberOfLines={1}
              >
                {isCopied ? 'Copied' : 'Copy link'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.action}
              onPress={() => void shareToWeb('facebook')}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Share on Facebook"
            >
              <View
                style={[
                  styles.actionIcon,
                  { backgroundColor: isDark ? 'rgba(24,119,242,0.18)' : '#E8F1FE' },
                ]}
              >
                <Icon name="facebook" size={20} color="#1877F2" />
              </View>
              <Text style={[styles.actionLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                Facebook
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.action}
              onPress={() => void shareToWeb('telegram')}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Share on Telegram"
            >
              <View
                style={[
                  styles.actionIcon,
                  { backgroundColor: isDark ? 'rgba(34,158,217,0.18)' : '#E6F6FD' },
                ]}
              >
                <Icon name="telegram" size={19} color="#229ED9" />
              </View>
              <Text style={[styles.actionLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                Telegram
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.action}
              onPress={() => void shareNative()}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="More sharing options"
            >
              <View
                style={[
                  styles.actionIcon,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : '#F1F5F9' },
                ]}
              >
                <Icon name="ellipsis-horizontal" size={21} color={colors.textSecondary} />
              </View>
              <Text style={[styles.actionLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                More
              </Text>
            </TouchableOpacity>
          </View>

          {/* Share count strip. Hidden for first-time shares to avoid a "0". */}
          <View
            style={[
              styles.countStrip,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                borderColor: isDark ? 'rgba(255,255,255,0.06)' : '#EEF2F7',
              },
            ]}
          >
            <Icon name="share-social-outline" size={15} color={colors.primary} />
            <Text style={[styles.countText, { color: colors.textSecondary }]} numberOfLines={1}>
              {shareCount > 0
                ? `${formatShareCount(shareCount)} people shared this story`
                : 'Be the first to share this story with your locality'}
            </Text>
          </View>

          {/* Report story action for Play Store compliance */}
          {Boolean(onReport) && (
            <TouchableOpacity
              style={[
                styles.reportRow,
                {
                  borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                  opacity: isReported ? 0.75 : 1,
                },
              ]}
              onPress={() => {
                if (isReported) return;
                onClose();
                onReport?.();
              }}
              disabled={isReported}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={isReported ? 'Story already reported' : 'Report this story'}
            >
              <View
                style={[
                  styles.reportIconBox,
                  {
                    backgroundColor: isReported
                      ? isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5'
                      : isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2',
                  },
                ]}
              >
                <Icon
                  name={isReported ? 'checkmark-circle' : 'flag-outline'}
                  size={15}
                  color={isReported ? '#10B981' : '#EF4444'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.reportRowTitle,
                    { color: isReported ? '#10B981' : isDark ? '#FCA5A5' : '#DC2626' },
                  ]}
                >
                  {isReported
                    ? 'Already Reported / మీరు ఇప్పటికే నివేదించారు'
                    : 'Report this story / తప్పు సమాచారం నివేదించండి'}
                </Text>
                <Text style={[styles.reportRowSubtitle, { color: colors.textTertiary }]}>
                  {isReported
                    ? 'You have already submitted a report for this story'
                    : 'Report misleading, inappropriate or copyright issues'}
                </Text>
              </View>
              {!isReported && <Icon name="chevron-forward" size={16} color={colors.textTertiary} />}
            </TouchableOpacity>
          )}
        </View>

        {/* Capture layer: shows the exact card being turned into an image. */}
        {imageStatus === 'preparing' ? (
          <View style={[StyleSheet.absoluteFillObject, styles.captureLayer]}>
            <Text style={styles.captureTitle}>Creating story image</Text>
            <View style={{ transform: [{ scale: cardScale }] }}>
              <ShareImageCard
                ref={cardRef}
                title={title}
                summary={summary}
                imageUrl={imageUrl}
                category={category}
                source={source}
                publishedAt={publishedAt}
                onCardLayout={() => setCardReady(true)}
                onImageLoaded={() => setCardImageReady(true)}
              />
            </View>
            <View style={styles.captureStatus}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.captureStatusText}>Opening the share menu…</Text>
            </View>
            <TouchableOpacity
              onPress={cancelImageShare}
              hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Cancel image share"
              style={styles.captureCancel}
            >
              <Text style={styles.captureCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 8,
    paddingHorizontal: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 18,
  },
  dragHandleWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 4,
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: 'Poppins_700Bold',
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    marginTop: 2,
    lineHeight: 17,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    marginBottom: 14,
  },
  previewImage: {
    width: 72,
    height: 72,
    borderRadius: 12,
  },
  previewImageFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: {
    flex: 1,
    gap: 6,
  },
  previewTitle: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    lineHeight: 19,
  },
  previewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewCategory: {
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
    maxWidth: '50%',
  },
  previewSource: {
    flex: 1,
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
  },
  whatsappButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#25D366',
  },
  whatsappButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    fontWeight: '600',
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 10,
  },
  imageButtonText: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  noticeStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'Poppins_500Medium',
  },
  captureLayer: {
    zIndex: 20,
    elevation: 20,
    backgroundColor: 'rgba(8, 10, 24, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 30,
    overflow: 'hidden',
  },
  captureTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    marginBottom: 14,
    textAlign: 'center',
  },
  captureStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  captureStatusText: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  captureCancel: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  captureCancelText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 16,
  },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
  },
  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
  },
  countStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 18,
  },
  countText: {
    flex: 1,
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
  },
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 12,
  },
  reportIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportRowTitle: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  reportRowSubtitle: {
    fontSize: 10,
    fontFamily: 'Poppins_400Regular',
    marginTop: 1,
  },
});
