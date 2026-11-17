import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';

/**
 * Brand watermark stamped over photos and videos.
 *
 * Uses the existing monochrome brand mark (PNG) so it renders reliably on
 * every device, and is intentionally large enough to be readable on photos.
 */
export const WATERMARK_WIDTH = 84;

type WatermarkCorner = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';

interface BrandWatermarkProps {
  /** Which corner of the parent (photo/video) to stamp. */
  corner?: WatermarkCorner;
  /** Rendered width/height in dp. Defaults to 2 cm. */
  size?: number;
  /** Opacity of the stamp. Defaults to 0.8. */
  opacity?: number;
  style?: StyleProp<ViewStyle>;
}

const cornerStyles: Record<WatermarkCorner, ViewStyle> = {
  'bottom-left': { bottom: 12, left: 12 },
  'bottom-right': { bottom: 12, right: 12 },
  'top-left': { top: 12, left: 12 },
  'top-right': { top: 12, right: 12 },
};

const BrandWatermark = React.memo(
  ({ corner = 'bottom-right', size = WATERMARK_WIDTH, opacity = 0.8, style }: BrandWatermarkProps) => (
    <View
      pointerEvents="none"
      accessible={false}
      style={[styles.container, cornerStyles[corner], { opacity }, style]}
    >
      <Image
        source={require('../assets/android-icon-monochrome.png')}
        style={{ width: size, height: size }}
        contentFit="contain"
        cachePolicy="memory-disk"
        accessible={false}
      />
    </View>
  )
);

BrandWatermark.displayName = 'BrandWatermark';

export default BrandWatermark;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 5,
    // Soft drop shadow keeps the stamp legible on bright photos.
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
});
