import { separator as separatorStyles } from '@repo/design-system/ui/native/styles/separator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SeparatorOptions } from '@repo/design-system/ui/options';

export function separator<M>(h: ThemedH<M>, options: SeparatorOptions = {}) {
  const styles = separatorStyles(h.reads.theme);
  const decorative = options.decorative ?? true;
  return h.view
    .prop('accessible', !decorative)
    .prop('role', decorative ? 'none' : 'separator')
    .style({ ...styles.base.view, ...styles[options.orientation ?? 'horizontal'].view });
}
