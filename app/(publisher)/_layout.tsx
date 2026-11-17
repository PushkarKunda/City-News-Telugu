import { Stack } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';

export default function PublisherLayout() {
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    />
  );
}
