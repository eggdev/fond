import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import { disclosure } from '@repo/design-system/ui/styles/disclosure';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

export const DisclosureControl = Html.component(DisclosureState.disclosureSpec).make({
  init: ($) => ({ value: $.props.defaultValue ?? [] }),
  update: {
    Toggle: ($, { item }) => {
      const value = DisclosureState.toggleDisclosure($.props, $.model, item);
      if (!value) {
        return $.model;
      }
      return ($.props.value === undefined ? $.evolve({ value }) : $).emit(
        DisclosureState.disclosureEvent.Change({ value }),
      );
    },
  },
  parts: (p, model) => ({
    value: p.props.value ?? model.value,
    triggerId: (item: string) => p.id('trigger', item),
    panelId: (item: string) => p.id('panel', item),
    press: p.part('button', (button, item: string) =>
      button.on('click', DisclosureState.disclosureMessage.Toggle({ item })),
    ),
  }),
});

export type Box<M> = ReturnType<Html.H<M>['div']['attr']>;
export type Trigger<M> = ReturnType<Html.H<M>['button']['attr']>;

export function panel<M>(
  h: Html.H<M>,
  element: Box<M>,
  open: boolean,
  id: string,
  triggerId?: string,
  hideClosed = false,
) {
  return element.forward((content) =>
    h.div
      .id(id)
      .attrs({
        role: triggerId ? 'region' : undefined,
        'aria-labelledby': triggerId,
        'aria-hidden': open ? undefined : 'true',
        inert: open ? undefined : '',
        'data-state': open ? 'open' : 'closed',
      })
      .class(
        stylex.props(
          disclosure.panel,
          open && disclosure.panelOpen,
          hideClosed && !open && disclosure.concealed,
        ).className,
      )
      .children(h.div.class(stylex.props(disclosure.clip).className).children(content)),
  );
}
