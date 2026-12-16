import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { disclosure } from '@repo/design-system/ui/native/styles/disclosure';

/** The variant's text styles for a trigger's or a panel's `h.text`, since native text does not inherit from its view. */
export function accordionText(
  theme: NativePalette,
  variant: 'default' | 'bordered' | 'flush' | undefined,
  part: 'trigger' | 'body',
) {
  const styles = disclosure(theme);
  const compact = variant !== undefined && variant !== 'default';
  if (part === 'trigger') {
    return { ...styles.trigger.text, ...(compact && styles.triggerSmall.text) };
  }
  return {
    ...styles.body.text,
    ...(compact && styles.bodySmall.text),
    ...(variant === 'flush' && styles.bodyFlush.text),
  };
}
