// components/ShareImageCard.tsx
//
// Portrait story card that is rasterised and shared as an image. It is
// deliberately fixed-size so the captured bitmap is predictable on every
// device, and always light-themed: shared images must look the same in a
// WhatsApp chat regardless of the reader's app theme.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Icon } from '@/components/ui/icons';
import { LinearGradient } from 'expo-linear-gradient';
import BrandWatermark from '@/components/BrandWatermark';
import { TELUGU_FONT_STACK } from '@/constants/Typography';
import { formatShareDate, SHARE_BRAND, SHARE_SITE } from '@/utils/share';

export const SHARE_CARD_WIDTH = 360;
export const SHARE_CARD_HEIGHT = 480;

export interface ShareImageCardProps {
  title: string;
  summary?: string | null;
  imageUrl?: string | null;
  category?: string | null;
  source?: string | null;
  publishedAt?: string | null;
  /** Fired once the hero image has painted, so capture can wait for it. */
  onImageLoaded?: () => void;
  /** Fired on the first layout pass; capture needs a mounted, laid-out view. */
  onCardLayout?: () => void;
}

const ShareImageCard = React.forwardRef<View, ShareImageCardProps>(
  (
    { title, summary, imageUrl, category, source, publishedAt, onImageLoaded, onCardLayout },
    ref
  ) => {
    const [imageFailed, setImageFailed] = useState(false);
    const showImage = Boolean(imageUrl) && !imageFailed;
    const dateLabel = formatShareDate(publishedAt);
    const categoryLabel = category?.trim();
    const sourceLabel = source?.trim() || SHARE_BRAND;
    const headline = title?.trim() || SHARE_BRAND;
    const rawExcerpt = summary?.replace(/\s+/g, ' ').trim() || '';
    // The feed API can end a summary mid-word; close it with an ellipsis so the
    // shared card reads as intentional rather than broken.
    const excerpt =
      rawExcerpt && !/[.!?…।"'”’)\]]$/.test(rawExcerpt) ? `${rawExcerpt}…` : rawExcerpt;

    return (
      <View ref={ref} collapsable={false} style={styles.card} onLayout={onCardLayout}>
        <LinearGradient
          colors={['#4648D4', '#7C3AED', '#DB2777']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.topBar}
        />

        <View style={styles.brandRow}>
          <Image
            source={require('../assets/logo.png')}
            style={styles.logo}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          <View style={styles.brandText}>
            <Text style={styles.brandName} maxFontSizeMultiplier={1} numberOfLines={1}>
              CITY NEWS TELUGU
            </Text>
            <Text style={styles.brandTagline} maxFontSizeMultiplier={1} numberOfLines={1}>
              Your city · Your news
            </Text>
          </View>
          {categoryLabel ? (
            <View style={styles.categoryPill}>
              <Text style={styles.categoryText} numberOfLines={1} maxFontSizeMultiplier={1}>
                #{categoryLabel.replace(/\s+/g, '')}
              </Text>
            </View>
          ) : null}
        </View>

        {showImage ? (
          <View style={styles.heroWrap}>
            <Image
              source={{ uri: imageUrl as string }}
              style={styles.hero}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={0}
              onLoad={onImageLoaded}
              onError={() => {
                setImageFailed(true);
                onImageLoaded?.();
              }}
            />
            <BrandWatermark corner="bottom-right" size={26} opacity={0.85} />
          </View>
        ) : (
          <LinearGradient
            colors={['#EEF2FF', '#E0E7FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroFallback}
          >
            <Image
              source={require('../assets/logo.png')}
              style={styles.heroFallbackLogo}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
            <Text style={styles.heroFallbackLabel} maxFontSizeMultiplier={1}>
              LATEST UPDATE
            </Text>
          </LinearGradient>
        )}

        <View style={styles.textBlock}>
          <Text
            style={styles.headline}
            numberOfLines={4}
            ellipsizeMode="tail"
            maxFontSizeMultiplier={1}
          >
            {headline}
          </Text>
          {excerpt && excerpt !== headline ? (
            <Text
              style={styles.summary}
              numberOfLines={5}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={1}
            >
              {excerpt}
            </Text>
          ) : null}
        </View>

        <View style={styles.footer}>
          <View style={styles.footerDivider} />
          <View style={styles.footerRow}>
            <View style={styles.footerLeft}>
              <Text style={styles.footerSource} numberOfLines={1} maxFontSizeMultiplier={1}>
                {sourceLabel}
              </Text>
              <Text style={styles.footerSite} numberOfLines={1} maxFontSizeMultiplier={1}>
                {SHARE_SITE.replace(/^https?:\/\//, '')}
              </Text>
            </View>
            {dateLabel ? (
              <View style={styles.footerDate}>
                <Icon name="time-outline" size={11} color="#94A3B8" />
                <Text style={styles.footerDateText} maxFontSizeMultiplier={1}>
                  {dateLabel}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  }
);

ShareImageCard.displayName = 'ShareImageCard';

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  topBar: {
    height: 6,
    width: '100%',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  logo: {
    width: 27,
    height: 27,
    borderRadius: 7,
  },
  brandText: {
    flex: 1,
    minWidth: 0,
  },
  brandName: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 12,
    letterSpacing: 0.5,
    color: '#0F172A',
  },
  brandTagline: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 8.5,
    color: '#64748B',
    marginTop: 1,
  },
  categoryPill: {
    maxWidth: 108,
    backgroundColor: '#EEF2FF',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  categoryText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 9.5,
    color: '#4648D4',
  },
  heroWrap: {
    marginHorizontal: 16,
    borderRadius: 14,
    overflow: 'hidden',
  },
  hero: {
    width: '100%',
    height: 146,
    backgroundColor: '#E2E8F0',
  },
  heroFallback: {
    marginHorizontal: 16,
    height: 96,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroFallbackLogo: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  heroFallbackLabel: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 9,
    letterSpacing: 1.6,
    color: '#4648D4',
  },
  textBlock: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    overflow: 'hidden',
  },
  headline: {
    fontFamily: TELUGU_FONT_STACK.bold,
    fontWeight: 'normal',
    fontSize: 18,
    lineHeight: 25,
    color: '#0F172A',
  },
  summary: {
    fontFamily: TELUGU_FONT_STACK.regular,
    fontWeight: 'normal',
    fontSize: 13,
    lineHeight: 19,
    color: '#475569',
    marginTop: 7,
  },
  footer: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 8,
  },
  footerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E2E8F0',
    marginBottom: 9,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  footerLeft: {
    flex: 1,
    minWidth: 0,
  },
  footerSource: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 10,
    color: '#64748B',
  },
  footerSite: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 10.5,
    color: '#4648D4',
    marginTop: 1,
  },
  footerDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  footerDateText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 9,
    color: '#94A3B8',
  },
});

export default ShareImageCard;
