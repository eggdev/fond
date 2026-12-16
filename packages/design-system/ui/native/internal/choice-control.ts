import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as ChoiceState from '@repo/design-system/ui/choice-state';

export const ChoiceControl = Native.component(ChoiceState.choiceSpec).make({
  ...ChoiceState.choiceState,
  parts: (p, model) => ({
    values: p.props.value ?? model.values,
    button: p.part('view', (view, value: string, disabled: boolean) =>
      Pressable(
        { view },
        { props: { disabled }, onPress: ChoiceState.ChoiceMessage.Pick({ item: value }) },
      )
        .prop('accessible', true)
        .prop('accessibilityRole', p.props.mode === 'multiple' ? 'button' : 'radio')
        .prop('focusable', !disabled)
        .prop('hitSlop', { top: 6, right: 6, bottom: 6, left: 6 }),
    ),
  }),
});
export type ChoiceView<M> = ReturnType<Native.H<M>['view']['attr']>;
export type ChoiceText<M> = ReturnType<Native.H<M>['text']['attr']>;
