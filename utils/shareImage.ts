// utils/shareImage.ts
//
// Rasterises a mounted React Native view and hands the resulting image to the
// OS share sheet. Both native modules are loaded lazily so a dev build that
// predates this feature can still open the share dialog and fall back to a
// link share instead of crashing.

import type { RefObject } from 'react';
import { Platform } from 'react-native';
import type { View } from 'react-native';
import type { CaptureOptions } from 'react-native-view-shot';
import { buildShareImageFileName } from '@/utils/share';

type ViewShotModule = typeof import('react-native-view-shot');
type SharingModule = typeof import('expo-sharing');

/** Output resolution. The source card is 360×480 dp, so this is a clean 3×. */
export const SHARE_IMAGE_WIDTH = 1080;
export const SHARE_IMAGE_HEIGHT = 1440;

let cachedViewShot: ViewShotModule | null | undefined;
let cachedSharing: SharingModule | null | undefined;

const loadViewShot = (): ViewShotModule | null => {
  if (cachedViewShot === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cachedViewShot = require('react-native-view-shot') as ViewShotModule;
    } catch {
      cachedViewShot = null;
    }
  }
  return cachedViewShot;
};

const loadSharing = (): SharingModule | null => {
  if (cachedSharing === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cachedSharing = require('expo-sharing') as SharingModule;
    } catch {
      cachedSharing = null;
    }
  }
  return cachedSharing;
};

export type ShareImageResult =
  | { ok: true; method: 'share' | 'download' }
  | { ok: false; reason: 'unsupported' | 'capture-failed' | 'share-failed' };

interface ShareImageInput {
  viewRef: RefObject<View | null>;
  title: string;
  /** Card is only captured once it is on screen. */
  visible: boolean;
}

/** Whether this build can capture and share an image at all. */
export function isShareImageAvailable(): boolean {
  const viewShot = loadViewShot();
  if (!viewShot) return false;
  if (Platform.OS === 'web') return true;
  return Boolean(loadSharing());
}

async function shareOnWeb(dataUri: string, title: string): Promise<ShareImageResult> {
  const fileName = buildShareImageFileName('png');
  const nav = (globalThis as any)?.navigator;

  // Prefer the Web Share API with a real file (mobile Chrome/Safari). It can be
  // rejected when the capture outlives the tap gesture, so always fall back to
  // a download instead of failing the whole flow.
  if (nav?.share) {
    try {
      const blob = await (await fetch(dataUri)).blob();
      const file = new File([blob], fileName, { type: blob.type || 'image/png' });
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title });
        return { ok: true, method: 'share' };
      }
    } catch {
      // Fall through to the download fallback.
    }
  }

  try {
    if (typeof document === 'undefined') return { ok: false, reason: 'share-failed' };
    const link = document.createElement('a');
    link.href = dataUri;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return { ok: true, method: 'download' };
  } catch {
    return { ok: false, reason: 'share-failed' };
  }
}

/**
 * Captures `viewRef` and opens the platform share sheet with the bitmap.
 *
 * Callers should treat `unsupported` as "this build does not include the
 * capture modules yet" and offer the link share instead.
 */
export async function shareViewAsImage({
  viewRef,
  title,
  visible,
}: ShareImageInput): Promise<ShareImageResult> {
  if (!visible || !viewRef.current) return { ok: false, reason: 'capture-failed' };

  const viewShot = loadViewShot();
  if (!viewShot) return { ok: false, reason: 'unsupported' };

  const isWeb = Platform.OS === 'web';
  const options: CaptureOptions = isWeb
    ? {
        format: 'png',
        result: 'data-uri',
        width: SHARE_IMAGE_WIDTH,
        height: SHARE_IMAGE_HEIGHT,
      }
    : {
        format: 'jpg',
        quality: 0.95,
        result: 'tmpfile',
        width: SHARE_IMAGE_WIDTH,
        height: SHARE_IMAGE_HEIGHT,
      };

  let uri: string;
  try {
    uri = await viewShot.captureRef(viewRef, options);
  } catch {
    return { ok: false, reason: 'capture-failed' };
  }
  if (!uri) return { ok: false, reason: 'capture-failed' };

  if (isWeb) return shareOnWeb(uri, title);

  const Sharing = loadSharing();
  if (!Sharing?.shareAsync) return { ok: false, reason: 'unsupported' };

  let canShare = true;
  try {
    canShare = await Sharing.isAvailableAsync();
  } catch {
    canShare = false;
  }
  if (!canShare) return { ok: false, reason: 'unsupported' };

  try {
    await Sharing.shareAsync(uri, {
      mimeType: 'image/jpeg',
      dialogTitle: title,
      UTI: 'public.jpeg',
    });
    return { ok: true, method: 'share' };
  } catch {
    // The temp file is left in the cache directory; the OS reclaims it.
    return { ok: false, reason: 'share-failed' };
  }
}
