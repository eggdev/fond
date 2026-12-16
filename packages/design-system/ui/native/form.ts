import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { NativeNode } from '@effect/ui-native/NativeHost';
import type { FormOptions, FormValues } from '@repo/design-system/ui/field-options';
import * as FormState from '@repo/design-system/ui/form-state';
import { label } from '@repo/design-system/ui/native/label';
import { field } from '@repo/design-system/ui/native/styles/field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';

const focusError = Mount.make(
  'FormFocusError',
  { args: { tick: Schema.Int } },
  (node: NativeNode, args, changes) =>
    Effect.gen(function* () {
      let previous = args.tick;
      yield* Stream.runForEach(changes, ({ tick }) =>
        Effect.gen(function* () {
          if (tick === previous) {
            return;
          }
          previous = tick;
          if (tick > 0) {
            yield* Effect.yieldNow;
            yield* Native.Host.useSync((host) => host.focus(node));
          }
        }),
      );
      return Component.noop;
    }),
);
const Control = Native.component(FormState.formSpec).make({
  ...FormState.formState,
  parts: (p, model) => ({
    state: () => model,
    id: p.id('form'),
    submitting: p.props.submitting === true,
    input: p.part('input', (b, name: string) =>
      b
        .on('input', ({ value }) => FormState.formMessage.Changed({ name, value }))
        .onMount(focusError({ tick: name === model.focusName ? model.focusTick : 0 })),
    ),
    submit: p.part('view', (view) =>
      Pressable(
        { view },
        {
          onPress: p.props.submitting === true ? undefined : FormState.formMessage.Submitted(),
          props: { disabled: p.props.submitting === true },
        },
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityState', {
          disabled: p.props.submitting === true,
          busy: p.props.submitting === true,
        }),
    ),
    reset: p.part('view', (view) =>
      Pressable({ view }, { onPress: FormState.formMessage.Reset() })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button'),
    ),
  }),
});
type Parts = Component.Headless.Parts<typeof Control>;
type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
function context<M>(h: ThemedH<M>, p: Parts) {
  const style = field(h.reads.theme);
  return {
    values: p.state().values,
    errors: p.state().errors,
    isSubmitted: p.state().isSubmitted,
    isSubmitSuccessful: p.state().isSubmitSuccessful,
    submitting: p.submitting,
    root: (el: Box<M> = h.view) => el,
    resetButton: (el: Box<M> = h.view) => p.reset(el),
    submitButton: (el: Box<M> = h.view) => p.submit(el),
    field: (name: string) => {
      const ids = FormState.fieldIds(p.id, name);
      const error = p.state().errors[name];
      const value = p.state().values[name];
      return {
        name,
        value,
        error,
        ...ids,
        item: () => h.view.style(style.item.view),
        label: () => label(h, { htmlFor: ids.formItemId }).style(error ? style.error.text : {}),
        slot: <B extends { prop: (name: string, value: string | undefined) => B }>(el: B) =>
          el
            .prop('nativeID', ids.formItemId)
            .prop('accessibilityLabelledBy', `${ids.formItemId}-label`)
            .prop('accessibilityHint', error),
        control: (
          el: ReturnType<ThemedH<M>['input']['attr']>,
          _options?: { readonly as?: 'input' | 'textarea' },
        ) =>
          p
            .input(el, name)
            .value(String(value ?? ''))
            .prop('nativeID', ids.formItemId)
            .prop('accessibilityLabelledBy', `${ids.formItemId}-label`)
            .prop('accessibilityHint', error),
        description: () =>
          h.text.prop('nativeID', ids.formDescriptionId).style(style.optional.text),
        message: (o: { children?: string } = {}) =>
          (error ?? o.children)
            ? h.text
                .prop('nativeID', ids.formMessageId)
                .prop('accessibilityLiveRegion', 'polite')
                .style(style.message.text)
                .children(error ?? o.children)
            : undefined,
      };
    },
  };
}
export function form<M, V extends FormValues, R = never>(
  h: ThemedH<M>,
  options: FormOptions<M, V, ReturnType<typeof context<M>>, View.Content<M, R>>,
) {
  return Control<M, R>(h, {
    ...FormState.formBindings(options),
    view: (p) => options.view(context(h, p)),
  });
}
