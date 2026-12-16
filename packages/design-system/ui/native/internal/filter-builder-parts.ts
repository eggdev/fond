import { Pressable } from '@effect/ui-native/kit';
import * as FilterBuilderOptions from '@repo/design-system/ui/filter-builder-options';
import type {
  FilterBuilderMessage,
  FilterTone,
} from '@repo/design-system/ui/filter-builder-options';
import type { FilterPicker, FilterPickItem } from '@repo/design-system/ui/filter-builder-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeInput } from '@repo/design-system/ui/native/internal/specialty-input';
import { workspaceViews } from '@repo/design-system/ui/native/styles/workspace-views';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Ban, Check, CircleDot, Copy, Flag, Search, Trash2, Type } from 'lucide';

const icons: Readonly<globalThis.Record<string, typeof CircleDot>> = {
  status: CircleDot,
  priority: Flag,
  text: Type,
  copy: Copy,
  ban: Ban,
  trash: Trash2,
};

export const filterIcon = (key: string | undefined) => icons[key ?? 'status'] ?? CircleDot;

type Styles = ReturnType<typeof workspaceViews>;

const toneDot = (s: Styles): globalThis.Record<FilterTone, Styles['dotNeutral']> => ({
  neutral: s.dotNeutral,
  info: s.dotInfo,
  success: s.dotSuccess,
  warning: s.dotWarning,
  danger: s.dotDanger,
});

export const nativeToneDot = (h: ThemedH<FilterBuilderMessage>, tone: FilterTone) => {
  const s = workspaceViews(h.reads.theme);
  return h.view.style({ ...s.dot.view, ...toneDot(s)[tone].view });
};

const row = (h: ThemedH<FilterBuilderMessage>, item: FilterPickItem) => {
  const s = workspaceViews(h.reads.theme);
  const { theme } = h.reads;
  const color = item.danger === true ? theme.danger : theme.fg;
  return Pressable(h, { onPress: item.message })
    .key(item.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', item.label)
    .prop('accessibilityState', { selected: item.checked })
    .style(s.row.view)
    .children(
      item.tone !== undefined && nativeToneDot(h, item.tone),
      item.icon !== undefined && icon(h, { icon: filterIcon(item.icon), size: 16, color }),
      h.text.style({ ...s.row.text, ...s.rowLabel.text, color }).children(item.label),
      item.checked && icon(h, { icon: Check, size: 16, color }),
    );
};

/** A picker: an optional search box, then one pressable row per choice. */
export function renderPicker(
  h: ThemedH<FilterBuilderMessage>,
  picker: FilterPicker,
  query: string,
) {
  const s = workspaceViews(h.reads.theme);
  const { theme } = h.reads;
  if (picker.kind === 'text') {
    return h.view.style(s.panel.view).children(
      nativeInput(h, { 'aria-label': picker.label, placeholder: picker.typeValue })
        .prop('placeholderTextColor', theme.fgMuted)
        .value(picker.value)
        .style({ ...s.textInput.view, ...s.textInput.text })
        .on('input', ({ value }: { readonly value: string }) =>
          FilterBuilderOptions.filterBuilderMessage.TypedValue({ uid: picker.uid, text: value }),
        ),
    );
  }
  const first = picker.items[0];
  const { search } = picker;
  return h.view
    .prop('accessibilityRole', 'list')
    .prop('accessibilityLabel', picker.label)
    .style(s.panel.view)
    .children(
      search !== undefined &&
        h.view.style(s.panelSearch.view).children(
          icon(h, { icon: Search, size: 16, color: theme.fgMuted }),
          nativeInput(h, { 'aria-label': picker.label, placeholder: search.placeholder })
            .prop('placeholderTextColor', theme.fgMuted)
            .prop('returnKeyType', 'done')
            .value(query)
            .style({ ...s.searchInput.view, ...s.searchInput.text })
            .on('input', ({ value }: { readonly value: string }) =>
              FilterBuilderOptions.filterBuilderMessage.Searched({ value }),
            )
            .on('submit', () => first?.message),
        ),
      ...(picker.items.length === 0
        ? [h.text.style({ ...s.empty.view, ...s.empty.text }).children(search?.empty ?? '')]
        : picker.items.map((item) => row(h, item))),
    );
}
