import type { LabelOptions } from '@repo/design-system/ui/field-options';
import { field } from '@repo/design-system/ui/native/styles/field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function label<M>(h: ThemedH<M>, options: LabelOptions = {}) {
  const style = field(h.reads.theme);
  return h.text
    .prop('nativeID', options.htmlFor && `${options.htmlFor}-label`)
    .style({ ...style.label.text, ...(options.disabled && style.disabledLabel.text) });
}
