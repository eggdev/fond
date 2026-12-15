import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { RollingNumberOptions } from '@repo/design-system/ui/rolling-number-options';

/**
 * A number. Native draws it as plain text in the type of the text around it,
 * with digits of one width, so the number does not roll between values.
 */
export function rollingNumber<M>(h: ThemedH<M>, options: RollingNumberOptions) {
  return h.text
    .key(options.key)
    .style({ fontVariant: ['tabular-nums'] })
    .children(options.text);
}
