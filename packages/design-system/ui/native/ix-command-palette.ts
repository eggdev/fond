import { Modal, Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxCommandPaletteOptions } from '@repo/design-system/ui/ix-command-palette-options';
import * as IxCommandPaletteState from '@repo/design-system/ui/ix-command-palette-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixCommandPalette as ixCommandPaletteStyles } from '@repo/design-system/ui/native/styles/ix-command-palette';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { constUndefined } from 'effect/Function';
import { Search } from 'lucide';

const Control = Native.component({
  ...IxCommandPaletteState.ixCommandPaletteSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...IxCommandPaletteState.ixCommandPaletteState,
  parts: (p, model) => {
    const results = IxCommandPaletteState.rankCommandItems(p.props.items, model.query);
    const activeId = IxCommandPaletteState.resolveActiveCommandId(results, model.pinnedId);
    return {
      open: p.props.open,
      query: model.query,
      results,
      activeId,
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) =>
            IxCommandPaletteState.ixCommandPaletteMessage.QueryChanged({ value }),
          )
          .on('submit', IxCommandPaletteState.ixCommandPaletteMessage.ConfirmActive()),
      ),
      option: p.part('view', (view, id: string) =>
        Pressable(
          { view },
          { onPress: IxCommandPaletteState.ixCommandPaletteMessage.Selected({ id }) },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'menuitem'),
      ),
      backdrop: p.part('view', (view) =>
        Pressable(
          { view },
          { onPress: IxCommandPaletteState.ixCommandPaletteMessage.Dismissed() },
        ).prop('accessible', false),
      ),
      portal: p.part((builder) =>
        builder.on('requestClose', IxCommandPaletteState.ixCommandPaletteMessage.Dismissed()),
      ),
    };
  },
});

/**
 * A searchable command palette on native, supporting both inline and modal
 * overlay modes with live subsequence filtering and press selection.
 */
export function ixCommandPalette<M>(h: ThemedH<M>, options: IxCommandPaletteOptions<M>) {
  const styles = ixCommandPaletteStyles(h.reads.theme);
  const overlaid = options.open !== undefined;
  const isOpen = overlaid ? options.open === true : true;
  const label = options.label ?? 'Command palette';
  const placeholder = options.placeholder ?? 'Search commands';
  const emptyLabel = options.emptyLabel ?? 'No matching commands';

  return Control(h, {
    key: options.key,
    props: {
      items: options.items.map((item) => ({
        id: item.id,
        label: item.label,
        hint: item.hint,
        keywords: item.keywords,
        shortcut: item.shortcut ? [...item.shortcut] : undefined,
      })),
      overlaid,
      open: isOpen,
    },
    onEmit: {
      Selected: ({ id }) => {
        const item = options.items.find((candidate) => candidate.id === id);
        return item ? options.onSelect?.(item) : undefined;
      },
      Dismissed: () => options.onDismiss?.(),
    },
    view: (parts) => {
      if (overlaid && !parts.open) {
        return h.view;
      }
      const count = parts.results.length;
      const surface = h.view
        .prop('accessibilityLabel', label)
        .prop('accessibilityViewIsModal', overlaid)
        .style({
          ...styles.surface.view,
          ...(overlaid && styles.surfaceOverlay.view),
        })
        .children(
          h.view.style(styles.header.view).children(
            icon(h, { icon: Search, size: 15, color: h.reads.theme.fgMuted }),
            parts.input(
              h.input
                .prop('accessibilityLabel', label)
                .prop('placeholder', placeholder)
                .prop('placeholderTextColor', h.reads.theme.fgMuted)
                .prop('value', parts.query)
                .style({ ...styles.input.view, ...styles.input.text }),
            ),
            h.text.style(styles.count.text).children(String(count)),
          ),
          h.scroll.style(styles.listWrap.view).children(
            h.view.style(styles.list.view).children(
              ...parts.results.map((item) => {
                const active = item.id === parts.activeId;
                return parts
                  .option(
                    h.view
                      .key(item.id)
                      .prop('accessibilityLabel', item.label)
                      .prop('accessibilityState', { selected: active })
                      .style({
                        ...styles.option.view,
                        ...(active && styles.optionActive.view),
                      }),
                    item.id,
                  )
                  .children(
                    h.view
                      .style(styles.optionMain.view)
                      .children(
                        h.text.style(styles.optionLabel.text).children(item.label),
                        Boolean(item.hint) &&
                          h.text.style(styles.optionHint.text).children(item.hint),
                      ),
                    item.shortcut &&
                      h.view
                        .style(styles.shortcutRow.view)
                        .children(
                          ...item.shortcut.map((key) =>
                            h.view
                              .key(key)
                              .style(styles.shortcutKey.view)
                              .children(h.text.style(styles.shortcutKey.text).children(key)),
                          ),
                        ),
                  );
              }),
              count === 0 &&
                h.view
                  .key('empty')
                  .style(styles.empty.view)
                  .children(h.text.style(styles.empty.text).children(emptyLabel)),
            ),
          ),
        );

      if (!overlaid) {
        return surface;
      }
      return h.view.children(
        parts
          .portal(
            Modal(h, {
              onRequestClose: constUndefined,
              transparent: true,
              animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
            }),
          )
          .children(
            h.view
              .style({ flex: 1 })
              .children(
                parts.backdrop(h.view.style(styles.backdrop.view)),
                SafeArea(h)
                  .prop('pointerEvents', 'box-none')
                  .style(styles.layer.view)
                  .children(surface),
              ),
          ),
      );
    },
  });
}
