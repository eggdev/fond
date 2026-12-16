import type { AccordionOptions } from '@repo/design-system/ui/disclosure-options';
import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import { icon } from '@repo/design-system/ui/native/icon';
import type { Box } from '@repo/design-system/ui/native/internal/disclosure-control';
import * as InternalDisclosureControl from '@repo/design-system/ui/native/internal/disclosure-control';
import { disclosure } from '@repo/design-system/ui/native/styles/disclosure';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

export function accordion<M, R = never>(
  h: ThemedH<M>,
  options: AccordionOptions<M, Box<M>, Box<M>, Exclude<View.Content<M, R>, View.Text>>,
) {
  const { key, disabled = false, type } = options;
  const multiple = type === 'multiple';
  const collapsible = multiple || options.collapsible === true;
  const styles = disclosure(h.reads.theme);
  const variant = options.variant ?? 'default';
  const compact = variant !== 'default';
  return InternalDisclosureControl.DisclosureControl(h, {
    key,
    props: {
      multiple,
      collapsible,
      disabled,
      value: DisclosureState.valueArray(options.value),
      defaultValue: DisclosureState.valueArray(options.defaultValue),
    },
    onEmit: { Change: ({ value }) => options.onValueChange?.(multiple ? value : (value[0] ?? '')) },
    view: (p) =>
      options.view({
        value: p.value,
        root: (element = h.view) => element.style({ direction: options.dir ?? 'inherit' }),
        item: (item) => {
          const open = p.value.includes(item.value);
          const blocked = disabled || item.disabled === true;
          const id = p.triggerId(item.value);
          const panelId = p.panelId(item.value);
          return h.view
            .style({
              ...styles.item.view,
              ...(variant === 'bordered' && styles.itemBordered.view),
              ...(variant === 'flush' && styles.itemFlush.view),
            })
            .children(
              item.view({
                open,
                disabled: blocked,
                trigger: (opt = {}) =>
                  p
                    .press(opt.element ?? h.view, item.value, blocked, open, open && !collapsible)
                    .prop('nativeID', id)
                    .prop('aria-controls', panelId)
                    // The note is read after the name, like the trigger's text on web; a hint can be off.
                    .prop(
                      'accessibilityValue',
                      opt.meta === undefined ? undefined : { text: opt.meta },
                    )
                    .style({
                      ...styles.trigger.view,
                      ...(compact && styles.triggerSmall.view),
                      ...(variant === 'bordered' && styles.triggerBordered.view),
                      ...(variant === 'flush' && styles.triggerFlush.view),
                    })
                    .forward((node) => {
                      const chevron = h.view
                        .style({ transform: [{ rotate: open ? '180deg' : '0deg' }] })
                        .children(
                          icon(h, {
                            icon: DisclosureState.disclosureChevron,
                            size: compact ? 20 : 16,
                            strokeWidth: 1.5,
                            color: compact ? h.reads.theme.fgMuted : undefined,
                          }),
                        );
                      return node.children(
                        opt.meta === undefined
                          ? chevron
                          : h.view.style(styles.end.view).children(
                              h.text
                                .prop('numberOfLines', 1)
                                .style({
                                  ...styles.meta.view,
                                  ...styles.meta.text,
                                  fontVariant: ['tabular-nums'],
                                })
                                .children(opt.meta),
                              chevron,
                            ),
                      );
                    }),
                content: () =>
                  InternalDisclosureControl.panel(
                    h.view
                      .style({
                        ...styles.body.view,
                        ...(compact && styles.bodySmall.view),
                        ...(variant === 'flush' && styles.bodyFlush.view),
                      })
                      .prop('accessibilityLabelledBy', id),
                    open,
                    panelId,
                  ),
              }),
            );
        },
      }),
  });
}
