import Constants from 'expo-constants';
import { useQuery } from '@tanstack/react-query';
import { appConfigApi } from '@/services/api/appConfig';
import { DEFAULT_APP_CONFIG, isVersionLower } from '@/utils/appConfig';

export const appConfigKeys = {
  all: ['app-config'] as const,
};

export function useAppConfig() {
  const currentVersion = Constants.expoConfig?.version || '1.0.0';

  const query = useQuery({
    queryKey: appConfigKeys.all,
    queryFn: () => appConfigApi.getConfig(),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
    retry: 1,
    initialData: DEFAULT_APP_CONFIG,
  });

  const config = query.data ?? DEFAULT_APP_CONFIG;
  const isMaintenanceMode = Boolean(config.maintenance_mode);
  const isForceUpdateRequired =
    Boolean(config.force_update) &&
    isVersionLower(currentVersion, config.min_supported_version);

  return {
    config,
    featureFlags: config.feature_flags,
    currentVersion,
    isMaintenanceMode,
    isForceUpdateRequired,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
