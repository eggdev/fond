import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import type { IxAccordionOptions } from '@repo/design-system/ui/ix-accordion-options';
import * as IxAccordionState from '@repo/design-system/ui/ix-accordion-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixAccordion as ixAccordionStyles } from '@repo/design-system/ui/native/styles/ix-accordion';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxAccordionControl = Native.component({
  ...IxAccordionState.ixAccordionSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({
    internal: IxAccordionState.initialIxAccordionOpen($.props),
    focusSeq: 0,
    focusIndex: 0,
  }),
  update: {
    Toggled: ($, { id }) => {
      const next = IxAccordionState.toggleIxAccordion($.props, $.model, id);
      if (!next) {
        return $.model;
      }
      const step = ($.props.open === undefined ? $.evolve({ internal: next }) : $).emit(
        IxAccordionState.ixAccordionEvents.OpenChanged({ open: next }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    PressedKey: ($) => $.model,
  },
  parts: (p, model) => {
    const open = IxAccordionState.currentIxAccordionOpen(p.props, model);
    return {
      open,
      isOpen: (id: string) => open.includes(id),
      headerId: (id: string) => p.id('header', id),
      panelId: (id: string) => p.id('panel', id),
      header: p.part('view', (view, id: string, expanded: boolean, locked: boolean) =>
        Pressable({ view }, { onPress: IxAccordionState.ixAccordionMessage.Toggled({ id }) })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityState', { expanded, disabled: locked }),
      ),
    };
  },
});

export function ixAccordion<M, R = never>(
  h: ThemedH<M>,
  options: IxAccordionOptions<M, Exclude<View.Content<M, R>, View.Text>>,
) {
  const type = options.type ?? 'single';
  const maxPanelHeight = options.maxPanelHeight ?? 220;
  const collapsible = options.collapsible ?? true;
  const styles = ixAccordionStyles(h.reads.theme);

  const renderTextOrNode = (
    content: Exclude<View.Content<M, R>, View.Text> | string,
    textStyle: Readonly<globalThis.Record<string, unknown>>,
  ) => (typeof content === 'string' ? h.text.style(textStyle).children(content) : content);

  return IxAccordionControl(h, {
    key: options.key,
    props: {
      ids: options.items.map((item) => item.id),
      type,
      defaultOpen: options.defaultOpen ? [...options.defaultOpen] : [],
      ...(options.open === undefined ? {} : { open: [...options.open] }),
      collapsible,
    },
    onEmit: {
      OpenChanged: ({ open }) => options.onOpenChange?.(open),
    },
    view: (parts) =>
      h.view.style(styles.root.view).children(
        options.items.map((item, index) => {
          const open = parts.isOpen(item.id);
          const locked = open && !collapsible && type === 'single';
          const headerId = parts.headerId(item.id);
          const panelId = parts.panelId(item.id);
          return h.view
            .key(item.id)
            .style({
              ...styles.row.view,
              ...(index > 0 && styles.rowDivided.view),
            })
            .children(
              parts
                .header(h.view, item.id, open, locked)
                .prop('nativeID', headerId)
                .prop('aria-controls', panelId)
                .style(styles.header.view)
                .children(
                  h.view.style(styles.title.view).children(
                    renderTextOrNode(item.title, {
                      ...styles.title.text,
                      ...(open && styles.titleOpen.text),
                    }),
                  ),
                  item.meta !== undefined && renderTextOrNode(item.meta, styles.meta.text),
                  h.view
                    .style({
                      ...styles.chevron.view,
                      transform: [{ rotate: open ? '180deg' : '0deg' }],
                    })
                    .children(
                      icon(h, {
                        icon: DisclosureState.disclosureChevron,
                        size: 14,
                        strokeWidth: 1.75,
                        color: h.reads.theme.fgMuted,
                      }),
                    ),
                ),
              h.view
                .prop('nativeID', panelId)
                .prop('accessibilityLabelledBy', headerId)
                .prop('accessibilityElementsHidden', !open)
                .prop('importantForAccessibility', open ? 'auto' : 'no-hide-descendants')
                .style({
                  ...styles.panel.view,
                  maxHeight: maxPanelHeight,
                  display: open ? 'flex' : 'none',
                })
                .children(
                  h.view
                    .style(styles.panelContent.view)
                    .children(renderTextOrNode(item.content, styles.panelContent.text)),
                ),
            );
        }),
      ),
  });
}
