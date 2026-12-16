import type { FormOptions, FormValues } from '@repo/design-system/ui/field-options';
import * as FormState from '@repo/design-system/ui/form-state';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { field } from '@repo/design-system/ui/styles/field';
import { label } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const focusError = Mount.make(
  'FormFocusError',
  { args: { tick: Schema.Int } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLFormElement)) {
        return Component.noop;
      }
      let previous = args.tick;
      yield* Stream.runForEach(changes, ({ tick }) =>
        Effect.gen(function* () {
          if (previous === tick) {
            return;
          }
          previous = tick;
          if (tick > 0) {
            yield* Effect.yieldNow;
            node.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
          }
        }),
      );
      return Component.noop;
    }),
);
const Control = Html.component(FormState.formSpec).make({
  ...FormState.formState,
  parts: (p, model) => ({
    state: () => model,
    id: p.id('form'),
    submitting: p.props.submitting === true,
    root: p.part('form', (b) =>
      b
        .attr('novalidate', '')
        .on('submit', FormState.formMessage.Submitted(), { preventDefault: true })
        .onMount(focusError({ tick: model.focusTick })),
    ),
    input: p.part('input', (b, name: string) =>
      b.on('input', ({ value }) => FormState.formMessage.Changed({ name, value })),
    ),
    textarea: p.part('textarea', (b, name: string) =>
      b
        .on('input', ({ value }) => FormState.formMessage.Changed({ name, value }))
        .on(
          'keydown',
          ({ key, meta, ctrl, composing }) =>
            (meta || ctrl) && key === 'Enter' && !composing
              ? FormState.formMessage.Submitted()
              : undefined,
          { preventDefault: true },
        ),
    ),
    reset: p.part('button', (b) =>
      b.attr('type', 'button').on('click', FormState.formMessage.Reset()),
    ),
  }),
});
type Parts = Component.Headless.Parts<typeof Control>;
type Element<M, T extends 'input' | 'textarea' | 'button' | 'form'> = ReturnType<
  Html.H<M>[T]['attr']
>;
function isTextarea<M>(input: Element<M, 'input' | 'textarea'>): input is Element<M, 'textarea'> {
  return input.tag === 'textarea';
}
function context<M>(h: Html.H<M>, p: Parts) {
  return {
    values: p.state().values,
    errors: p.state().errors,
    isSubmitted: p.state().isSubmitted,
    isSubmitSuccessful: p.state().isSubmitSuccessful,
    submitting: p.submitting,
    root: (el: Element<M, 'form'> = h.form) => p.root(el),
    resetButton: (el: Element<M, 'button'> = h.button) => p.reset(el),
    submitButton: (el: Element<M, 'button'> = h.button) =>
      el
        .attr('type', 'submit')
        .attr('aria-busy', p.submitting ? 'true' : undefined)
        .disabled(p.submitting),
    field: (name: string) => {
      const ids = FormState.fieldIds(p.id, name);
      const error = p.state().errors[name];
      const value = p.state().values[name];
      const attributes = {
        id: ids.formItemId,
        'aria-invalid': error ? 'true' : 'false',
        'aria-describedby': error
          ? `${ids.formDescriptionId} ${ids.formMessageId}`
          : ids.formDescriptionId,
      } as const;
      return {
        name,
        value,
        error,
        ...ids,
        item: (o: SurfacePartOptions = {}) =>
          h.div.class(stylex.props(field.item).className, o.className),
        label: (o: SurfacePartOptions = {}) =>
          label(h, { htmlFor: ids.formItemId, className: o.className }).class(
            stylex.props(Boolean(error) && field.error).className,
          ),
        slot: <B extends { attrs: (attrs: typeof attributes) => B }>(element: B) =>
          element.attrs(attributes),
        control: (
          element: Element<M, 'input' | 'textarea'>,
          _options?: { readonly as?: 'input' | 'textarea' },
        ) => {
          const normalized = String(value ?? '');
          return isTextarea(element)
            ? p.textarea(element, name).attrs(attributes).attr('name', name).value(normalized)
            : p.input(element, name).attrs(attributes).attr('name', name).value(normalized);
        },
        description: (o: SurfacePartOptions = {}) =>
          h.p.id(ids.formDescriptionId).class(stylex.props(field.optional).className, o.className),
        message: (o: SurfacePartOptions & { children?: string } = {}) =>
          (error ?? o.children)
            ? h.p
                .id(ids.formMessageId)
                .attrs({ role: error ? 'alert' : undefined, 'aria-live': 'polite' })
                .class(stylex.props(field.message).className, o.className)
                .children(error ?? o.children)
            : undefined,
      };
    },
  };
}
export function form<M, V extends FormValues, R = never>(
  h: Html.H<M>,
  options: FormOptions<M, V, ReturnType<typeof context<M>>, View.Content<M, R>>,
) {
  return Control<M, R>(h, {
    ...FormState.formBindings(options),
    view: (p) => options.view(context(h, p)),
  });
}
