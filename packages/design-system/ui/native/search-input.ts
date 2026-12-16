import { Pressable } from '@effect/ui-native/kit';
import type { SearchInputOptions } from '@repo/design-system/ui/field-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeInput } from '@repo/design-system/ui/native/internal/specialty-input';
import { specialty } from '@repo/design-system/ui/native/styles/specialty-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Search, X } from 'lucide';

export function searchInput<M>(h: ThemedH<M>, options: SearchInputOptions<M> = {}) {
  const { value, onInput, onClear, attrs } = options;
  const showClear = Boolean(value && onClear);
  const style = specialty(h.reads.theme);
  const input = nativeInput(h, attrs)
    .prop('returnKeyType', 'search')
    .prop('placeholderTextColor', style.input.placeholderTextColor)
    .style({
      ...style.input.view,
      ...style.input.text,
      ...style.search.view,
      ...(showClear && style.suffix.view),
      ...(attrs?.['disabled'] !== undefined && style.input.disabled),
      ...(attrs?.['disabled'] !== undefined && { color: h.reads.theme.disabledFg }),
    })
    .on('input', ({ value: next }) => onInput?.(next));
  return h.view.style(style.relative.view).children(
    value === undefined ? input : input.value(value),
    h.view
      .prop('pointerEvents', 'none')
      .prop('accessibilityElementsHidden', true)
      .style({ ...style.adorn.view, ...style.left.view })
      .children(icon(h, { icon: Search, size: 16, color: h.reads.theme.fgMuted })),
    showClear &&
      Pressable(h, { onPress: () => onClear?.(), props: { hitSlop: 8 } })
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Clear search')
        .style({ ...style.adorn.view, ...style.right.view })
        .children(icon(h, { icon: X, size: 16, color: h.reads.theme.fgMuted })),
  );
}
