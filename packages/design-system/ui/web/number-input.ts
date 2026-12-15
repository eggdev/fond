import type { NumberInputOptions } from '@repo/design-system/ui/field-options';
import * as SpecialtyInput from '@repo/design-system/ui/specialty-input';
import { specialty } from '@repo/design-system/ui/styles/specialty-input';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Minus, Plus } from 'lucide';

const select = Mount.make('NumberInputSelect', {}, (node: unknown) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLInputElement)) {
      return Component.noop;
    }
    const onFocus = () => {
      node.value = node.getAttribute('aria-valuenow') ?? node.value;
      node.select();
    };
    node.addEventListener('focus', onFocus);
    yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener('focus', onFocus)));
    return yield* Effect.never;
  }).pipe(Effect.scoped),
);
const digits = '0123456789'.split('');
function roller<M>(h: Html.H<M>, value: number) {
  const chars = String(value).split('');
  return h.span
    .attr('aria-hidden', 'true')
    .class(stylex.props(specialty.digits).className)
    .children(
      chars.map((ch, index) => {
        const n = digits.indexOf(ch);
        if (n === -1) {
          return h.span.key(`c${chars.length - index}`).children(ch);
        }
        return h.span
          .key(`d${chars.length - index}`)
          .class(stylex.props(specialty.digit).className)
          .children(
            h.span.class(stylex.props(specialty.sizer).className).children('0'),
            h.span
              .class(stylex.props(specialty.column).className)
              .style({ transform: `translateY(-${n * 10}%)` })
              .children(digits.map((d) => h.span.key(d).children(d))),
          );
      }),
    );
}
export function numberInput<M>(h: Html.H<M>, options: NumberInputOptions<M> = {}) {
  const a = SpecialtyInput.numberActions(options);
  const step = (decrease: boolean) => {
    const side = decrease ? specialty.minus : specialty.plus;
    const label = decrease
      ? (options.decrementLabel ?? 'Decrease')
      : (options.incrementLabel ?? 'Increase');
    return h.button
      .attrs({ type: 'button', 'aria-label': label })
      .disabled(decrease ? a.atMin : a.atMax)
      .class(stylex.props(specialty.step, a.pill ? specialty.roundStep : side).className)
      .on('click', () => a.stepBy(decrease ? -1 : 1))
      .children(icon(h, { icon: decrease ? Minus : Plus, size: a.pill ? 16 : 14 }));
  };
  const input = h.input
    .attrs(options.attrs ?? {})
    .disabled(a.disabled)
    .value(String(a.value))
    .on('input', ({ value }) => a.edit(value));
  const center = a.pill
    ? h.span.class(stylex.props(specialty.roller).className).children(
        roller(h, a.value),
        input
          .attrs({
            type: 'text',
            inputmode: 'numeric',
            role: 'spinbutton',
            'aria-valuenow': String(a.value),
            'aria-valuemin': a.min?.toString(),
            'aria-valuemax': a.max?.toString(),
          })
          .class(stylex.props(specialty.rollerEdit).className)
          .onMount(select())
          .on(
            'keydown',
            ({ key }) => {
              if (key === 'ArrowUp') {
                return a.stepBy(1);
              }
              return key === 'ArrowDown' ? a.stepBy(-1) : undefined;
            },
            { preventDefault: true },
          ),
      )
    : input
        .attrs({
          type: 'number',
          min: a.min?.toString(),
          max: a.max?.toString(),
          step: String(a.step),
        })
        .class(stylex.props(specialty.plain, specialty.number).className);
  return h.div
    .class(
      stylex.props(
        specialty.shell,
        a.pill ? specialty.pill : specialty.boxed,
        a.disabled && specialty.disabled,
      ).className,
      options.className,
    )
    .children(step(true), center, step(false));
}
