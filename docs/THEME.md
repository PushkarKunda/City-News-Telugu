# Theme, Haptics & Alerts

The app has four small single-source modules for things that used to be
copy-pasted into every screen.

## 1. `useTheme()` — colours

```tsx
import { useTheme } from '@/hooks/useTheme';

const { colors, isDark, scheme } = useTheme();
```

Returns:

| field | meaning |
|---|---|
| `colors` | palette for the active scheme (`Colors['light']` / `Colors['dark']`) |
| `isDark` | `true` when the dark palette is active |
| `scheme` | `'light'` \| `'dark'` — use when an API needs the raw value |

This replaces:

```tsx
// ❌ old — repeated in ~58 places
const colorScheme = useAppColorScheme();
const colors = Colors[colorScheme ?? 'light'];
const isDark = colorScheme === 'dark';
```

`useAppColorScheme()` still exists and is what `useTheme()` calls internally;
screens should not use it directly.

`colors` accepts an optional `colorScheme` prop in `components/ui/*` — those are
generic primitives, and that prop is unrelated to the app theme.

## 2. Semantic status colours

`ColorPalette` now carries a `status` map so alerts, badges and status icons
share one set of colours per scheme:

```tsx
colors.status.success   // { color, bg }
colors.status.warning
colors.status.danger
colors.status.info
colors.onPrimary        // text/icons on a primary fill
```

`bg` is the tinted background for icon bubbles and soft badges. Edit
`constants/Colors.ts` to change them app-wide.

## 3. Haptics

```tsx
import { haptics } from '@/utils/haptics';

haptics.tap();      // light impact — buttons, cards, tabs, selections
haptics.press();    // medium impact — primary actions
haptics.heavy();    // heavy impact
haptics.select();   // selection change — pickers, toggles
haptics.success();  // notification feedback
haptics.warning();
haptics.error();
```

The helper handles the `Platform.OS !== 'web'` guard and swallows rejected
promises, so call sites no longer need either. Never import `expo-haptics`
directly in a screen.

## 4. Alert presets

```tsx
const { alert, AlertComponent } = useAppAlert();

alert.error('Upload failed', 'Please try again.');
alert.success('Saved', 'Your changes are live.');
alert.warning('Permission needed', 'Allow photo access to continue.');
alert.info('Heads up', 'This is a demo story.');

// Full control — tone drives the icon and accent colour.
alert('Delete post?', 'This cannot be undone.', [
  { text: 'Cancel', style: 'cancel' },
  { text: 'Delete', style: 'destructive', onPress: remove },
], { tone: 'warning' });
```

Presets map to `colors.status` entries (`error` → `danger`). The old signature
`alert(title, message, buttons, { icon, iconColor })` still works for one-off
icon choices, but prefer a preset or `tone`.

Render `{AlertComponent}` once in the screen's JSX.

## Where to change things

| Want to change… | Edit |
|---|---|
| A colour in light/dark | `constants/Colors.ts` |
| Success/warning/danger/info colours | `constants/Colors.ts` → `status` |
| Alert icons per tone | `components/AppAlert.tsx` → `TONE_ICONS` |
| Haptic strength per interaction | `utils/haptics.ts` |
| Icons | `components/ui/icons.tsx` (see `docs/ICONS.md`) |
