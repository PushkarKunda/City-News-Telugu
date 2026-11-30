import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Icon } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';

export default function LegalScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: string }>();
  const { colors } = useTheme();
  const isTerms = type === 'terms';

  const title = isTerms ? 'Terms of Service' : 'Privacy Policy';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Go back"
        >
          <Icon name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{title}</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.updated, { color: colors.textTertiary }]}>
          City News Telugu • Effective November 2026
        </Text>

        {isTerms ? (
          <>
            <Text style={[styles.heading, { color: colors.text }]}>1. Acceptance of Terms</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              By accessing or using City News Telugu, you agree to be bound by these Terms of Service. If you do not agree, please do not use the application.
            </Text>

            <Text style={[styles.heading, { color: colors.text }]}>2. News Content & External Sources</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              City News Telugu aggregates and publishes hyperlocal news, community updates, and external publisher links. External websites opened in the in-app reader remain the responsibility of their respective publishers.
            </Text>

            <Text style={[styles.heading, { color: colors.text }]}>3. Community Guidelines & Reporting</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              Users may not post spam, hate speech, misleading information, or copyright-infringing content. Any story or post can be reported directly using the in-app Report button for editorial review.
            </Text>

            <Text style={[styles.heading, { color: colors.text }]}>4. Account Termination</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              We reserve the right to suspend or remove accounts that violate these terms. You may permanently delete your account at any time from Settings → Delete Account.
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.heading, { color: colors.text }]}>1. Information We Collect</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              When you sign in with Google, we receive your basic profile information (name, email address, and profile photo) to create and maintain your account. We also store your selected language, state, district, and reading preferences.
            </Text>

            <Text style={[styles.heading, { color: colors.text }]}>2. Location & Notifications</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              Location access (optional) is used solely to show hyperlocal news for your district/city. Notification tokens are used only to deliver breaking news and local updates when enabled.
            </Text>

            <Text style={[styles.heading, { color: colors.text }]}>3. Data Sharing & Security</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              We do not sell your personal information to third parties. Authentication and data transmission are encrypted over HTTPS.
            </Text>

            <Text style={[styles.heading, { color: colors.text }]}>4. Data & Account Deletion</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              You can permanently delete your account and associated personal preferences at any time inside the app via Settings → Delete Account.
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 17, fontFamily: 'Poppins_700Bold' },
  content: { padding: 20, paddingBottom: 40, gap: 10 },
  updated: { fontSize: 12, fontFamily: 'Poppins_500Medium', marginBottom: 6 },
  heading: { fontSize: 15, fontFamily: 'Poppins_700Bold', marginTop: 8 },
  body: { fontSize: 13, fontFamily: 'Poppins_400Regular', lineHeight: 21 },
});
