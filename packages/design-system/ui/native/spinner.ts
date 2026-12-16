import { ActivityIndicator } from '@effect/ui-native/kit';
import { spinner as spinnerStyles } from '@repo/design-system/ui/native/styles/spinner';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SpinnerOptions } from '@repo/design-system/ui/options';
import * as Options from '@repo/design-system/ui/options';

export function spinner<M>(h: ThemedH<M>, options: SpinnerOptions = {}) {
  const styles = spinnerStyles(h.reads.theme);
  const size = styles[Options.spinnerSize(options)].view.width;
  return ActivityIndicator(h, { props: { size, color: h.reads.theme.fg, animating: true } })
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', options.label ?? 'Loading');
}
