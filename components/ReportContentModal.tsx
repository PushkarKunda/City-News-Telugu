import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Icon } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { contentApi } from '@/services/api/content';

interface ReportContentModalProps {
  visible: boolean;
  onClose: () => void;
  contentType: 'news' | 'post';
  contentId: string;
  onSubmitted?: () => void;
}

const REASONS = [
  { id: 'incorrect', label: 'Incorrect or misleading information', icon: 'alert-circle-outline' },
  { id: 'spam', label: 'Spam or promotional content', icon: 'megaphone-outline' },
  { id: 'offensive', label: 'Offensive or abusive content', icon: 'warning-outline' },
  { id: 'copyright', label: 'Copyright or ownership issue', icon: 'document-text-outline' },
  { id: 'other', label: 'Something else', icon: 'ellipsis-horizontal-circle-outline' },
] as const;

export function ReportContentModal({
  visible,
  onClose,
  contentType,
  contentId,
  onSubmitted,
}: ReportContentModalProps) {
  const { colors, isDark } = useTheme();
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const reset = () => {
    setSelectedReason(null);
    setIsSubmitting(false);
    setStatus('idle');
  };

  const handleClose = () => {
    if (isSubmitting) return;
    reset();
    onClose();
  };

  const handleSubmit = async () => {
    if (!selectedReason || !contentId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await contentApi.flagContent(contentType, contentId, selectedReason);
      setStatus('success');
      onSubmitted?.();
      setTimeout(() => {
        reset();
        onClose();
      }, 1400);
    } catch {
      setStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View style={[styles.overlay, { backgroundColor: colors.modalOverlay }]}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={StyleSheet.absoluteFillObject} />
        </TouchableWithoutFeedback>

        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.headerRow}>
            <View style={[styles.iconWrap, { backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2' }]}>
              <Icon name="flag-outline" size={22} color="#EF4444" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>Report this story</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Help us keep local news accurate. Reports are anonymous.
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} hitSlop={10} accessibilityLabel="Close report dialog">
              <Icon name="close" size={22} color={colors.textTertiary} />
            </TouchableOpacity>
          </View>

          {status === 'success' ? (
            <View style={styles.successBox}>
              <Icon name="checkmark-circle" size={40} color="#10B981" />
              <Text style={[styles.successTitle, { color: colors.text }]}>Report submitted</Text>
              <Text style={[styles.successText, { color: colors.textSecondary }]}>
                Thank you. Our editorial team will review this story.
              </Text>
            </View>
          ) : (
            <>
              {REASONS.map((reason) => {
                const isSelected = selectedReason === reason.id;
                return (
                  <TouchableOpacity
                    key={reason.id}
                    style={[
                      styles.reasonRow,
                      {
                        backgroundColor: isSelected
                          ? isDark ? 'rgba(70,72,212,0.18)' : '#EEF0FF'
                          : colors.card,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    activeOpacity={0.8}
                    onPress={() => setSelectedReason(reason.id)}
                  >
                    <Icon
                      name={reason.icon}
                      size={20}
                      color={isSelected ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.reasonText, { color: colors.text }]}>{reason.label}</Text>
                    <Icon
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={isSelected ? colors.primary : colors.textTertiary}
                    />
                  </TouchableOpacity>
                );
              })}

              {status === 'error' && (
                <Text style={styles.errorText}>
                  Could not submit the report. Please check your connection and try again.
                </Text>
              )}

              <TouchableOpacity
                style={[
                  styles.submitButton,
                  {
                    backgroundColor: selectedReason ? colors.primary : colors.border,
                    opacity: isSubmitting ? 0.7 : 1,
                  },
                ]}
                onPress={handleSubmit}
                disabled={!selectedReason || isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.submitText}>Submit report</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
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
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 16,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontFamily: 'Poppins_700Bold',
  },
  subtitle: {
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    marginTop: 2,
    lineHeight: 17,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  reasonText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Poppins_500Medium',
  },
  submitButton: {
    marginTop: 10,
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    color: '#FFF',
    fontSize: 14,
    fontFamily: 'Poppins_700Bold',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 12,
    fontFamily: 'Poppins_500Medium',
    marginTop: 4,
    marginBottom: 4,
  },
  successBox: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  successTitle: {
    fontSize: 17,
    fontFamily: 'Poppins_700Bold',
  },
  successText: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
});
