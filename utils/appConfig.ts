export interface AppFeatureFlags {
  enable_polls: boolean;
  enable_shorts: boolean;
  enable_ads: boolean;
}

export interface RemoteAppConfig {
  min_supported_version: string;
  latest_version: string;
  force_update: boolean;
  update_message: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  play_store_url: string;
  feature_flags: AppFeatureFlags;
}

export const DEFAULT_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.hypernews.app';

export const DEFAULT_APP_CONFIG: RemoteAppConfig = {
  min_supported_version: '1.0.0',
  latest_version: '1.0.0',
  force_update: false,
  update_message: 'A new version of City News Telugu is available. Please update to continue.',
  maintenance_mode: false,
  maintenance_message: 'We are performing scheduled maintenance. Please check back shortly.',
  play_store_url: DEFAULT_PLAY_STORE_URL,
  feature_flags: {
    enable_polls: true,
    enable_shorts: true,
    enable_ads: true,
  },
};

function parseVersionParts(version: string): number[] {
  const cleaned = String(version || '')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0];
  if (!cleaned) return [0, 0, 0];
  return cleaned.split('.').map((part) => {
    const num = Number.parseInt(part, 10);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  });
}

/**
 * Returns true if `currentVersion` is strictly lower than `minVersion`
 * (e.g., isVersionLower('1.0.0', '1.1.0') === true).
 */
export function isVersionLower(currentVersion: string, minVersion: string): boolean {
  if (!minVersion || !currentVersion) return false;
  const current = parseVersionParts(currentVersion);
  const minimum = parseVersionParts(minVersion);
  const length = Math.max(current.length, minimum.length);

  for (let i = 0; i < length; i++) {
    const a = current[i] ?? 0;
    const b = minimum[i] ?? 0;
    if (a < b) return true;
    if (a > b) return false;
  }
  return false;
}

export function normalizeAppConfig(raw: any): RemoteAppConfig {
  const data = raw?.data ?? raw?.config ?? raw ?? {};
  const flags = data?.feature_flags ?? {};
  return {
    min_supported_version:
      typeof data?.min_supported_version === 'string' && data.min_supported_version.trim()
        ? data.min_supported_version.trim()
        : DEFAULT_APP_CONFIG.min_supported_version,
    latest_version:
      typeof data?.latest_version === 'string' && data.latest_version.trim()
        ? data.latest_version.trim()
        : DEFAULT_APP_CONFIG.latest_version,
    force_update: Boolean(data?.force_update),
    update_message:
      typeof data?.update_message === 'string' && data.update_message.trim()
        ? data.update_message.trim()
        : DEFAULT_APP_CONFIG.update_message,
    maintenance_mode: Boolean(data?.maintenance_mode),
    maintenance_message:
      typeof data?.maintenance_message === 'string' && data.maintenance_message.trim()
        ? data.maintenance_message.trim()
        : DEFAULT_APP_CONFIG.maintenance_message,
    play_store_url:
      typeof data?.play_store_url === 'string' && data.play_store_url.trim()
        ? data.play_store_url.trim()
        : DEFAULT_PLAY_STORE_URL,
    feature_flags: {
      enable_polls: flags.enable_polls ?? DEFAULT_APP_CONFIG.feature_flags.enable_polls,
      enable_shorts: flags.enable_shorts ?? DEFAULT_APP_CONFIG.feature_flags.enable_shorts,
      enable_ads: flags.enable_ads ?? DEFAULT_APP_CONFIG.feature_flags.enable_ads,
    },
  };
}
