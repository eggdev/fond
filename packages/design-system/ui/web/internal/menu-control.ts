import * as MenuState from '@repo/design-system/ui/menu-state';
import { Struct } from 'effect';
import { constUndefined } from 'effect/Function';
import { Html } from 'effect/ui/html';
import { Menu as KitMenu } from 'effect/ui/kit';

/** A kit `Menu` with a controllable `open` and an exit hold. See `menuSpec`. */
export const MenuControl = Html.component(MenuState.menuSpec).make({
  init: ($) => ({ open: $.props.defaultOpen ?? false, held: false }),
  update: {
    RequestedOpen: ($) =>
      ($.props.open === undefined
        ? $.evolve({ open: true, held: false })
        : $.evolve({ held: false })
      ).emit(MenuState.menuEvent.OpenChanged({ open: true })),
    RequestedClose: ($) => {
      const held = ($.props.open ?? $.model.open) && $.props.exitMotion === true;
      const step = (
        $.props.open === undefined ? $.evolve({ open: false, held }) : $.evolve({ held })
      ).emit(MenuState.menuEvent.OpenChanged({ open: false }));
      return held ? step.run(MenuState.menuReleaseExit.make()) : step;
    },
    Picked: ($, { value, checked }) =>
      $.emit(MenuState.menuEvent.Picked(checked === undefined ? { value } : { value, checked })),
    Exited: ($) => $.evolve({ held: false }),
  },
  parts: (p, model) =>
    p.child(KitMenu, {
      props: {
        ...Struct.omit(p.props, ['open', 'defaultOpen', 'exitMotion']),
        open: p.props.open ?? model.open,
        holdExit: model.held,
      },
      onEmit: {
        RequestedOpen: () => MenuState.menuMessage.RequestedOpen(),
        RequestedClose: () => MenuState.menuMessage.RequestedClose(),
        Picked: ({ value, checked }) =>
          MenuState.menuMessage.Picked(checked === undefined ? { value } : { value, checked }),
        Highlighted: constUndefined,
        RequestedQuery: constUndefined,
        Settled: constUndefined,
      },
      parts: (kit) => kit,
    }),
});
