import { Platform } from 'react-native';
import { API_ROUTES } from './routes';
import { request } from './client';
import {
  DEFAULT_APP_CONFIG,
  normalizeAppConfig,
  RemoteAppConfig,
} from '@/utils/appConfig';

export type { RemoteAppConfig, AppFeatureFlags } from '@/utils/appConfig';

export const appConfigApi = {
  /**
   * GET /app/config
   * Falls back to safe defaults if the backend endpoint is not deployed yet
   * or unreachable so app startup is never blocked.
   */
  getConfig: async (): Promise<RemoteAppConfig> => {
    try {
      const res = await request<any>({
        url: API_ROUTES.app.config,
        method: 'GET',
        params: {
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
        },
        timeout: 6000,
      });
      return normalizeAppConfig(res);
    } catch {
      return DEFAULT_APP_CONFIG;
    }
  },
};
