import type { CollapsibleOptions } from '@repo/design-system/ui/disclosure-options';
import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import type { Box, Trigger } from '@repo/design-system/ui/web/internal/disclosure-control';
import * as InternalDisclosureControl from '@repo/design-system/ui/web/internal/disclosure-control';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function collapsible<M, R = never>(
  h: Html.H<M>,
  options: CollapsibleOptions<M, Box<M>, Trigger<M>, View.Content<M, R>>,
) {
  const { key, disabled = false } = options;
  return InternalDisclosureControl.DisclosureControl(h, {
    key,
    props: {
      multiple: false,
      collapsible: true,
      disabled,
      value: DisclosureState.collapsibleValue(options.open),
      defaultValue: DisclosureState.collapsibleValue(options.defaultOpen),
    },
    onEmit: { Change: ({ value }) => options.onOpenChange?.(value.length > 0) },
    view: (p) => {
      const open = p.value.length > 0;
      const state = open ? 'open' : 'closed';
      return options.view({
        open,
        disabled,
        root: (element = h.div) =>
          element.attrs({ 'data-state': state, 'data-disabled': disabled ? '' : undefined }),
        trigger: (element = h.button) =>
          p
            .press(element, 'panel')
            .id(p.triggerId('panel'))
            .attrs({
              type: 'button',
              disabled: disabled ? '' : undefined,
              'aria-controls': p.panelId('panel'),
              'aria-expanded': open ? 'true' : 'false',
              'data-state': state,
            }),
        content: (element = h.div) =>
          InternalDisclosureControl.panel(
            h,
            element.attr('data-state', state),
            open,
            p.panelId('panel'),
            undefined,
            true,
          ),
      });
    },
  });
}
