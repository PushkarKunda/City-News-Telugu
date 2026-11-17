# Icons

All icons in the app come from one place: `components/ui/icons.tsx`.
No screen imports an icon package directly.

## Usage

```tsx
import { Icon } from '@/components/ui/icons';

<Icon name="search" size={20} color={colors.text} />
<Icon name="heart" size={18} color={colors.primary} />        // filled
<Icon name="heart-outline" size={18} color={colors.text} />   // outlined
```

`name` autocompletes every registered name, but dynamic strings coming from
the API/data are accepted too.

## Change an icon everywhere

Open `components/ui/icons.tsx` and edit the entry in `ICONS`:

```ts
export const ICONS = {
  // ...
  home: House,        // ← change this to swap the home icon app-wide
  // ...
}
```

Every `<Icon name="home" />` across every screen updates at once.

## Add a new icon

1. Import the glyph at the top of `components/ui/icons.tsx`:
   ```ts
   import { Rocket } from 'lucide-react-native';
   ```
2. Register it:
   ```ts
   export const ICONS = {
     // ...
     rocket: Rocket,
   } as const;
   ```
3. Use it anywhere:
   ```tsx
   <Icon name="rocket" size={20} />
   ```

## Types

Use `IconName` for props that accept an icon name:

```tsx
import { Icon, type IconName } from '@/components/ui/icons';

interface MenuItemProps {
  icon: IconName;
}
```

## Variants

- Base names (`heart`, `bookmark`, `star`, `play`) render **filled**.
- `-outline` names render as line icons.
- Brand names (`logo-google`, `logo-whatsapp`, `logo-youtube`, …) fall back to
  FontAwesome because Lucide does not ship brand marks.
- Unknown names render a neutral `Circle` instead of crashing.
