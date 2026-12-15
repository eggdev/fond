import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import * as Theme from '@repo/design-system/ui/native/theme';

export const DisclosureControl = Native.component({
  ...DisclosureState.disclosureSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({ value: $.props.defaultValue ?? [] }),
  update: {
    Toggle: ($, { item }) => {
      const value = DisclosureState.toggleDisclosure($.props, $.model, item);
      if (!value) {
        return $.model;
      }
      const next = ($.props.value === undefined ? $.evolve({ value }) : $).emit(
        DisclosureState.disclosureEvent.Change({ value }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => ({
    value: p.props.value ?? model.value,
    press: p.part(
      'view',
      (view, item: string, disabled: boolean, expanded: boolean, locked = false) =>
        (disabled
          ? view
          : Pressable({ view }, { onPress: DisclosureState.disclosureMessage.Toggle({ item }) })
        )
          .prop('accessibilityRole', 'button')
          .prop('accessible', true)
          .prop('accessibilityState', { disabled: disabled || locked, expanded }),
    ),
    triggerId: (item: string) => p.id('trigger', item),
    panelId: (item: string) => p.id('panel', item),
  }),
});

export type Box<M> = ReturnType<Native.H<M>['view']['attr']>;
export function panel<M>(view: Box<M>, open: boolean, id: string) {
  return view
    .prop('nativeID', id)
    .prop('accessibilityElementsHidden', !open)
    .prop('importantForAccessibility', open ? 'auto' : 'no-hide-descendants')
    .style({ display: open ? 'flex' : 'none' });
}
