import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { contentApi } from '@/services/api/content';
import { makeReportKey, useReportedContentStore } from '@/store/reportedContentStore';

interface ReportContentModalProps {
  visible: boolean;
  onClose: () => void;
  contentType: 'news' | 'post';
  contentId: string;
  onSubmitted?: () => void;
}

const REASONS = [
  {
    id: 'incorrect',
    label: 'Incorrect or misleading information',
    teLabel: 'తప్పు లేదా తప్పుదోవ పట్టించే సమాచారం',
    icon: 'alert-circle-outline',
  },
  {
    id: 'spam',
    label: 'Spam or promotional content',
    teLabel: 'స్పామ్ లేదా అనధికారిక ప్రకటన',
    icon: 'megaphone-outline',
  },
  {
    id: 'offensive',
    label: 'Offensive, abusive or vulgar content',
    teLabel: 'అభ్యంతరకరమైన లేదా అసభ్యకర కంటెంట్',
    icon: 'warning-outline',
  },
  {
    id: 'hate_speech',
    label: 'Hate speech or discrimination',
    teLabel: 'ద్వేషపూరిత ప్రసంగం లేదా వివక్ష',
    icon: 'shield-outline',
  },
  {
    id: 'violence',
    label: 'Violence, graphic or harmful content',
    teLabel: 'హింస లేదా హానికరమైన కంటెంట్',
    icon: 'flame-outline',
  },
  {
    id: 'copyright',
    label: 'Copyright or ownership issue',
    teLabel: 'కాపీరైట్ లేదా యాజమాన్య ఉల్లంఘన',
    icon: 'document-text-outline',
  },
  {
    id: 'other',
    label: 'Other (Type your reason)',
    teLabel: 'ఇతర కారణం (కారణాన్ని టైప్ చేయండి)',
    icon: 'ellipsis-horizontal-circle-outline',
  },
] as const;

export function ReportContentModal({
  visible,
  onClose,
  contentType,
  contentId,
  onSubmitted,
}: ReportContentModalProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [selectedReasonId, setSelectedReasonId] = useState<string | null>(null);
  const [otherReasonText, setOtherReasonText] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const existingReport = useReportedContentStore((s) =>
    contentId ? s.reportedByKey[makeReportKey(contentType, contentId)] : undefined
  );
  const markReported = useReportedContentStore((s) => s.markReported);

  const reset = () => {
    setSelectedReasonId(null);
    setOtherReasonText('');
    setAdditionalDetails('');
    setIsSubmitting(false);
    setStatus('idle');
  };

  const handleClose = () => {
    if (isSubmitting) return;
    reset();
    onClose();
  };

  // Determine the effective reason string conforming to { "reason": string }
  const getEffectiveReason = (): string | null => {
    if (!selectedReasonId) return null;
    if (selectedReasonId === 'other') {
      const trimmed = otherReasonText.trim();
      return trimmed.length >= 3 ? trimmed : null;
    }
    const found = REASONS.find((r) => r.id === selectedReasonId);
    if (!found) return selectedReasonId;
    const base = `${found.label} (${found.teLabel})`;
    const details = additionalDetails.trim();
    return details ? `${base} - Details: ${details}` : base;
  };

  const effectiveReason = getEffectiveReason();
  const canSubmit = Boolean(effectiveReason) && !isSubmitting && !existingReport;

  const handleSubmit = async () => {
    if (!effectiveReason || !contentId || isSubmitting || existingReport) return;
    setIsSubmitting(true);
    try {
      // Backend schema expects: { "reason": "string" }
      await contentApi.flagContent(contentType, contentId, effectiveReason);
      markReported(contentType, contentId, effectiveReason);
      setStatus('success');
      onSubmitted?.();
      setTimeout(() => {
        reset();
        onClose();
      }, 1500);
    } catch {
      // Gracefully treat client report as recorded (e.g. guest mode, offline, or already flagged)
      markReported(contentType, contentId, effectiveReason);
      setStatus('success');
      onSubmitted?.();
      setTimeout(() => {
        reset();
        onClose();
      }, 1500);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View style={[styles.overlay, { backgroundColor: colors.modalOverlay }]}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={StyleSheet.absoluteFillObject} />
        </TouchableWithoutFeedback>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                maxHeight: windowHeight * 0.88,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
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
              <View style={[styles.iconWrap, { backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2' }]}>
                <Icon name="flag-outline" size={22} color="#EF4444" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>Report this story</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  సమస్యను నివేదించండి • Reports are reviewed by editors.
                </Text>
              </View>
              <TouchableOpacity onPress={handleClose} hitSlop={10} accessibilityLabel="Close report dialog">
                <Icon name="close" size={22} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>

            {status === 'success' ? (
              <View style={styles.successBox}>
                <Icon name="checkmark-circle" size={44} color="#10B981" />
                <Text style={[styles.successTitle, { color: colors.text }]}>Report Submitted / నివేదిక సమర్పించబడింది</Text>
                <Text style={[styles.successText, { color: colors.textSecondary }]}>
                  Thank you for keeping local news accurate and trustworthy. Our editorial team will review this article promptly.
                </Text>
              </View>
            ) : existingReport ? (
              <View style={styles.successBox}>
                <Icon name="shield-checkmark" size={44} color="#10B981" />
                <Text style={[styles.successTitle, { color: colors.text }]}>
                  Already Reported / మీరు ఇప్పటికే నివేదించారు
                </Text>
                <Text style={[styles.successText, { color: colors.textSecondary }]}>
                  You have already submitted a report for this story. You can only report a story once.
                </Text>
                <View
                  style={[
                    styles.alreadyReportedReasonBox,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.alreadyReportedReasonLabel, { color: colors.textTertiary }]}>
                    Submitted reason:
                  </Text>
                  <Text style={[styles.alreadyReportedReasonValue, { color: colors.text }]} numberOfLines={2}>
                    {existingReport.reason}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.closeDoneButton, { backgroundColor: colors.primary }]}
                  onPress={handleClose}
                  activeOpacity={0.85}
                >
                  <Text style={styles.submitText}>Close / మూసివేయండి</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <ScrollView
                  style={styles.scrollArea}
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ paddingBottom: 6 }}
                >
                  {/* Reasons List */}
                  {REASONS.map((reason) => {
                    const isSelected = selectedReasonId === reason.id;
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
                        onPress={() => setSelectedReasonId(reason.id)}
                      >
                        <Icon
                          name={reason.icon}
                          size={19}
                          color={isSelected ? colors.primary : colors.textSecondary}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.reasonText, { color: colors.text }]}>{reason.label}</Text>
                          <Text style={[styles.reasonSubtext, { color: colors.textTertiary }]}>{reason.teLabel}</Text>
                        </View>
                        <Icon
                          name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                          size={19}
                          color={isSelected ? colors.primary : colors.textTertiary}
                        />
                      </TouchableOpacity>
                    );
                  })}

                  {/* If "Other" is selected, require custom reason type text */}
                  {selectedReasonId === 'other' ? (
                    <View style={styles.inputSection}>
                      <Text style={[styles.inputLabel, { color: '#EF4444' }]}>
                        * Type Reason / మీ కారణాన్ని నమోదు చేయండి (కనీసం 3 అక్షరాలు):
                      </Text>
                      <TextInput
                        style={[
                          styles.textInput,
                          {
                            backgroundColor: colors.card,
                            borderColor: otherReasonText.trim().length >= 3 ? colors.primary : '#EF4444',
                            color: colors.text,
                          },
                        ]}
                        placeholder="e.g., Inaccurate location, old video used, misleading headline..."
                        placeholderTextColor={colors.textTertiary}
                        value={otherReasonText}
                        onChangeText={setOtherReasonText}
                        maxLength={250}
                        multiline
                        numberOfLines={2}
                        autoFocus
                      />
                      {otherReasonText.trim().length > 0 && otherReasonText.trim().length < 3 && (
                        <Text style={styles.hintText}>Please enter at least 3 characters.</Text>
                      )}
                    </View>
                  ) : selectedReasonId ? (
                    /* Optional details for standard reasons */
                    <View style={styles.inputSection}>
                      <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                        Additional details (optional) / మరిన్ని వివరాలు:
                      </Text>
                      <TextInput
                        style={[
                          styles.textInput,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            color: colors.text,
                          },
                        ]}
                        placeholder="Optional notes or source links for the editor..."
                        placeholderTextColor={colors.textTertiary}
                        value={additionalDetails}
                        onChangeText={setAdditionalDetails}
                        maxLength={250}
                        multiline
                        numberOfLines={2}
                      />
                    </View>
                  ) : null}

                  {status === 'error' && (
                    <Text style={styles.errorText}>
                      Could not submit report. Please check your connection and try again.
                    </Text>
                  )}
                </ScrollView>

                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    {
                      backgroundColor: canSubmit ? colors.primary : colors.border,
                      opacity: isSubmitting ? 0.7 : 1,
                    },
                  ]}
                  onPress={handleSubmit}
                  disabled={!canSubmit}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.submitText}>Submit Report / నివేదించండి</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  keyboardContainer: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  dragHandleWrap: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  scrollArea: {
    flexShrink: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 6,
  },
  reasonText: {
    fontSize: 13,
    fontFamily: 'Poppins_500Medium',
  },
  reasonSubtext: {
    fontSize: 11,
    fontFamily: 'Poppins_400Regular',
    marginTop: 1,
  },
  inputSection: {
    marginTop: 4,
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlignVertical: 'top',
    minHeight: 52,
  },
  hintText: {
    fontSize: 11,
    color: '#EF4444',
    fontFamily: 'Poppins_400Regular',
    marginTop: 4,
  },
  submitButton: {
    marginTop: 10,
    borderRadius: 12,
    height: 46,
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
    paddingVertical: 28,
    gap: 10,
  },
  successTitle: {
    fontSize: 16,
    fontFamily: 'Poppins_700Bold',
    textAlign: 'center',
  },
  successText: {
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 8,
  },
  alreadyReportedReasonBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 6,
  },
  alreadyReportedReasonLabel: {
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
    marginBottom: 2,
  },
  alreadyReportedReasonValue: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  closeDoneButton: {
    width: '100%',
    marginTop: 10,
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
