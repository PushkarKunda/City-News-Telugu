import React from 'react';
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useTheme } from '@/hooks/useTheme';
import { Icon } from '@/components/ui/icons';
import { DEFAULT_PLAY_STORE_URL } from '@/utils/appConfig';

export function RemoteAppGate() {
  const { colors } = useTheme();
  const {
    config,
    currentVersion,
    isMaintenanceMode,
    isForceUpdateRequired,
    isFetching,
    refetch,
  } = useAppConfig();

  if (!isMaintenanceMode && !isForceUpdateRequired) {
    return null;
  }

  const handleOpenStore = async () => {
    const targetUrl = config.play_store_url || DEFAULT_PLAY_STORE_URL;
    try {
      const supported = await Linking.canOpenURL(targetUrl);
      await Linking.openURL(supported ? targetUrl : DEFAULT_PLAY_STORE_URL);
    } catch {
      void Linking.openURL(DEFAULT_PLAY_STORE_URL).catch(() => {});
    }
  };

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}18` }]}>
          <Icon
            name={isMaintenanceMode ? 'construct-outline' : 'download-outline'}
            size={36}
            color={colors.primary}
          />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>
          {isMaintenanceMode ? 'Under Maintenance' : 'Update Required'}
        </Text>

        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {isMaintenanceMode ? config.maintenance_message : config.update_message}
        </Text>

        {!isMaintenanceMode && (
          <Text style={[styles.versionNote, { color: colors.textSecondary }]}>
            Installed: v{currentVersion} • Minimum required: v{config.min_supported_version}
          </Text>
        )}

        <TouchableOpacity
          style={[styles.button, { backgroundColor: colors.primary }]}
          activeOpacity={0.85}
          onPress={isMaintenanceMode ? () => void refetch() : () => void handleOpenStore()}
          disabled={isMaintenanceMode && isFetching}
        >
          {isMaintenanceMode && isFetching ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.buttonText}>
              {isMaintenanceMode ? 'Retry' : 'Update Now'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 12,
  },
  versionNote: {
    fontSize: 12,
    fontFamily: 'Poppins_500Medium',
    textAlign: 'center',
    marginBottom: 16,
  },
  button: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
});
