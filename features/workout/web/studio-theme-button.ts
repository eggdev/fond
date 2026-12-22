import { button } from '@repo/design-system/ui/web/button';
import type { Html } from 'effect/ui/html';
import { Moon, Sun } from 'lucide';

export function studioThemeButton<M>(h: Html.H<M>, dark: boolean, onPress: M) {
  return button(h, {
    variant: 'secondary',
    size: 'icon',
    icon: dark ? Sun : Moon,
    accessibleName: dark ? 'Switch to light studio' : 'Switch to dark studio',
    onPress,
  }).attr('data-studio-switch', dark ? 'dark' : 'light');
}
