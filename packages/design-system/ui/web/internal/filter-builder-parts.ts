import * as FilterBuilderOptions from '@repo/design-system/ui/filter-builder-options';
import type {
  FilterBuilderMessage,
  FilterTone,
} from '@repo/design-system/ui/filter-builder-options';
import type { FilterPicker, FilterPickItem } from '@repo/design-system/ui/filter-builder-state';
import { workspaceViews as styles } from '@repo/design-system/ui/styles/workspace-views';
import { icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { workspaceViewsWeb as web } from '@repo/design-system/ui/web/internal/workspace-views.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Ban, Check, CircleDot, Copy, Flag, Search, Trash2, Type } from 'lucide';

export type Style = false | null | undefined | stylex.StaticStyles;
export const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className;

const icons: Readonly<globalThis.Record<string, typeof CircleDot>> = {
  status: CircleDot,
  priority: Flag,
  text: Type,
  copy: Copy,
  ban: Ban,
  trash: Trash2,
};

export const filterIcon = (key: string | undefined) => icons[key ?? 'status'] ?? CircleDot;

const dots: globalThis.Record<FilterTone, typeof styles.dotNeutral> = {
  neutral: styles.dotNeutral,
  info: styles.dotInfo,
  success: styles.dotSuccess,
  warning: styles.dotWarning,
  danger: styles.dotDanger,
};

export const toneDot = (h: Html.H<FilterBuilderMessage>, tone: FilterTone) =>
  h.span.attr('aria-hidden', 'true').class(css(styles.dot, dots[tone]));

const row = (h: Html.H<FilterBuilderMessage>, item: FilterPickItem) =>
  h.button
    .key(item.key)
    .attrs({
      type: 'button',
      role: 'option',
      'aria-selected': item.checked ? 'true' : 'false',
      'data-filter-row': '',
    })
    .class(css(styles.row, web.rowButton, item.danger === true && styles.rowDanger))
    .on('click', item.message)
    .children(
      item.tone !== undefined && toneDot(h, item.tone),
      item.icon !== undefined && icon(h, { icon: filterIcon(item.icon), size: 16 }),
      h.span.class(css(styles.rowLabel)).children(item.label),
      item.checked && icon(h, { icon: Check, size: 16 }),
    );

/**
 * A picker: an optional search box, then one button per row. Enter in the
 * search box takes the first row, Escape closes the picker, and the rows
 * take Tab, Enter and Space as buttons do.
 */
const close = ({ key }: { readonly key: string }) =>
  key === 'Escape' ? FilterBuilderOptions.filterBuilderMessage.Dismissed() : undefined;

export function renderPicker(h: Html.H<FilterBuilderMessage>, picker: FilterPicker, query: string) {
  const panel = h.div
    .attrs({ role: 'group', 'aria-label': picker.label })
    .class(css(styles.panel, web.popup))
    .on('keydown', close);
  if (picker.kind === 'text') {
    return panel.children(
      h.input
        .value(picker.value)
        .attrs({ type: 'text', 'aria-label': picker.label, placeholder: picker.typeValue })
        .class(css(styles.textInput, web.field))
        .on('input', ({ value }: { readonly value: string }) =>
          FilterBuilderOptions.filterBuilderMessage.TypedValue({ uid: picker.uid, text: value }),
        )
        .on('keydown', ({ key }: { readonly key: string }) =>
          key === 'Enter' ? FilterBuilderOptions.filterBuilderMessage.Dismissed() : undefined,
        ),
    );
  }
  const first = picker.items[0];
  const { search } = picker;
  return panel.children(
    search !== undefined &&
      h.label.class(css(styles.panelSearch)).children(
        icon(h, { icon: Search, size: 16 }),
        h.span.class(css(a11y.hidden)).children(picker.label),
        h.input
          .value(query)
          .attrs({
            placeholder: search.placeholder,
            autocomplete: 'off',
            'data-filter-search': '',
          })
          .class(css(styles.searchInput, web.field))
          .on('input', ({ value }: { readonly value: string }) =>
            FilterBuilderOptions.filterBuilderMessage.Searched({ value }),
          )
          .on('keydown', ({ key }: { readonly key: string }) =>
            key === 'Enter' ? first?.message : undefined,
          ),
      ),
    h.div
      .attrs({ role: 'listbox', 'aria-label': picker.label })
      .class(css(web.rowList))
      .children(
        picker.items.length === 0
          ? h.p.class(css(styles.empty)).children(search?.empty ?? '')
          : picker.items.map((item) => row(h, item)),
      ),
  );
}
