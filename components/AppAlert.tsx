import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Icon, type IconName } from '@/components/ui/icons';
import { type StatusTone } from '@/constants/Colors';
import { useTheme } from '@/hooks/useTheme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface AppAlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

/** Visual intent of an alert. Controls the icon and accent colour. */
export type AlertTone = 'success' | 'error' | 'warning' | 'info';

const TONE_TO_STATUS: Record<AlertTone, StatusTone> = {
  success: 'success',
  error: 'danger',
  warning: 'warning',
  info: 'info',
};

const TONE_ICONS: Record<AlertTone, IconName> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  warning: 'warning',
  info: 'information-circle',
};

export interface AlertOptions {
  icon?: IconName;
  iconColor?: string;
  tone?: AlertTone;
}

interface AppAlertProps {
  visible: boolean;
  title: string;
  message?: string;
  buttons?: AppAlertButton[];
  onDismiss?: () => void;
  icon?: IconName;
  iconColor?: string;
  /** Preset icon + accent derived from the theme's status colours. */
  tone?: AlertTone;
}

export const AppAlert = ({
  visible,
  title,
  message,
  buttons = [{ text: 'OK' }],
  onDismiss,
  icon,
  iconColor,
  tone,
}: AppAlertProps) => {
  const { colors, isDark } = useTheme();

  const toneStatus = tone ? colors.status[TONE_TO_STATUS[tone]] : undefined;
  const resolvedIcon = icon ?? (tone ? TONE_ICONS[tone] : undefined);
  const resolvedIconColor = iconColor ?? toneStatus?.color ?? colors.primary;
  const iconBackground = toneStatus?.bg ?? colors.primaryLight;

  const handleButton = (btn: AppAlertButton) => {
    onDismiss?.();
    btn.onPress?.();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <View style={[styles.overlay, { backgroundColor: colors.modalOverlay }]}>
        <View
          style={[
            styles.container,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: isDark ? '#000' : '#1e1e3f',
            },
          ]}
        >
          {/* Icon */}
          {resolvedIcon && (
            <View style={[styles.iconWrap, { backgroundColor: iconBackground }]}>
              <Icon name={resolvedIcon} size={28} color={resolvedIconColor} />
            </View>
          )}

          {/* Title */}
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>

          {/* Message */}
          {message ? (
            <Text style={[styles.message, { color: colors.textSecondary }]}>
              {message}
            </Text>
          ) : null}

          {/* Divider */}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Buttons */}
          <View style={[styles.buttonsRow, buttons.length > 2 && styles.buttonsColumn]}>
            {buttons.map((btn, index) => {
              const isDestructive = btn.style === 'destructive';
              const isCancel = btn.style === 'cancel';

              return (
                <React.Fragment key={index}>
                  <TouchableOpacity
                    style={[
                      styles.button,
                      buttons.length <= 2 && { flex: 1 },
                      buttons.length > 2 && styles.buttonFull,
                      isDestructive && { backgroundColor: colors.status.danger.bg },
                      !isDestructive && !isCancel && index === buttons.length - 1 && {
                        backgroundColor: colors.primary,
                      },
                    ]}
                    activeOpacity={0.75}
                    onPress={() => handleButton(btn)}
                  >
                    <Text
                      style={[
                        styles.buttonText,
                        isDestructive && { color: colors.status.danger.color },
                        isCancel && { color: colors.textSecondary },
                        !isDestructive && !isCancel && index === buttons.length - 1 && {
                          color: colors.onPrimary,
                          fontWeight: '700',
                        },
                        !isDestructive && !isCancel && index !== buttons.length - 1 && {
                          color: colors.primary,
                        },
                      ]}
                    >
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                  {/* Vertical divider between side-by-side buttons */}
                  {buttons.length === 2 && index === 0 && (
                    <View style={[styles.verticalDivider, { backgroundColor: colors.border }]} />
                  )}
                </React.Fragment>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

interface AlertState {
  visible: boolean;
  title: string;
  message?: string;
  buttons?: AppAlertButton[];
  icon?: IconName;
  iconColor?: string;
  tone?: AlertTone;
}

const DEFAULT_STATE: AlertState = {
  visible: false,
  title: '',
};

export interface AlertApi {
  (
    title: string,
    message?: string,
    buttons?: AppAlertButton[],
    opts?: AlertOptions
  ): void;
  /** Green check + success accent. */
  success: (title: string, message?: string, buttons?: AppAlertButton[]) => void;
  /** Red alert + danger accent. */
  error: (title: string, message?: string, buttons?: AppAlertButton[]) => void;
  /** Amber alert + warning accent. */
  warning: (title: string, message?: string, buttons?: AppAlertButton[]) => void;
  /** Blue info + info accent. */
  info: (title: string, message?: string, buttons?: AppAlertButton[]) => void;
}

/**
 * useAppAlert — drop-in replacement for Alert.alert()
 *
 * Usage:
 *   const { alert, AlertComponent } = useAppAlert();
 *
 *   // presets (no icon/colour arguments needed)
 *   alert.error('Upload failed', 'Please try again.');
 *   alert.success('Saved', 'Your changes are live.');
 *   alert.warning('Permission needed', 'Allow photo access to continue.');
 *   alert.info('Heads up', 'This is a demo story.');
 *
 *   // full control
 *   alert('Delete post?', 'This cannot be undone.', [
 *     { text: 'Cancel', style: 'cancel' },
 *     { text: 'Delete', style: 'destructive', onPress: remove },
 *   ], { tone: 'warning' });
 *
 *   ...
 *   return <>{AlertComponent}</>;
 */
export function useAppAlert() {
  const [state, setState] = React.useState<AlertState>(DEFAULT_STATE);

  const dismiss = React.useCallback(() => {
    setState((s) => ({ ...s, visible: false }));
  }, []);

  const alert = React.useMemo<AlertApi>(() => {
    const show = (
      title: string,
      message?: string,
      buttons?: AppAlertButton[],
      opts?: AlertOptions
    ) => {
      setState({
        visible: true,
        title,
        message,
        buttons,
        icon: opts?.icon,
        iconColor: opts?.iconColor,
        tone: opts?.tone,
      });
    };

    const api = ((
      title: string,
      message?: string,
      buttons?: AppAlertButton[],
      opts?: AlertOptions
    ) => show(title, message, buttons, opts)) as AlertApi;

    api.success = (title, message, buttons) => show(title, message, buttons, { tone: 'success' });
    api.error = (title, message, buttons) => show(title, message, buttons, { tone: 'error' });
    api.warning = (title, message, buttons) => show(title, message, buttons, { tone: 'warning' });
    api.info = (title, message, buttons) => show(title, message, buttons, { tone: 'info' });

    return api;
  }, []);

  const AlertComponent = (
    <AppAlert
      visible={state.visible}
      title={state.title}
      message={state.message}
      buttons={state.buttons}
      onDismiss={dismiss}
      icon={state.icon}
      iconColor={state.iconColor}
      tone={state.tone}
    />
  );

  return { alert, AlertComponent };
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  container: {
    width: SCREEN_WIDTH - 64,
    borderRadius: 20,
    borderWidth: 1,
    paddingTop: 24,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 20,
    marginBottom: 6,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  divider: {
    height: 1,
    marginTop: 20,
  },
  buttonsRow: {
    flexDirection: 'row',
    minHeight: 50,
  },
  buttonsColumn: {
    flexDirection: 'column',
  },
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 0,
  },
  buttonFull: {
    width: '100%',
    borderTopWidth: 1,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  verticalDivider: {
    width: 1,
    alignSelf: 'stretch',
  },
});
