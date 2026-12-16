import { Animation, Pressable } from '@effect/ui-native/kit';
import type { NumberInputOptions } from '@repo/design-system/ui/field-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeInput } from '@repo/design-system/ui/native/internal/specialty-input';
import { specialty } from '@repo/design-system/ui/native/styles/specialty-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as SpecialtyInput from '@repo/design-system/ui/specialty-input';
import { Minus, Plus } from 'lucide';

const digits = '0123456789'.split('');
const roll = Animation.timing({ duration: 500, easing: (t) => 1 - (1 - t) ** 3 });
function roller<M>(h: ThemedH<M>, value: number) {
  const chars = String(value).split('');
  const line = 20;
  const text = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: line,
    color: h.reads.theme.fg,
    fontVariant: ['tabular-nums'],
  } as const;
  return h.view
    .prop('pointerEvents', 'none')
    .prop('importantForAccessibility', 'no-hide-descendants')
    .prop('accessibilityElementsHidden', true)
    .style({ flexDirection: 'row' })
    .children(
      chars.map((char, index) => {
        const n = digits.indexOf(char);
        if (n === -1) {
          return h.text
            .key(`c${chars.length - index}`)
            .style(text)
            .children(char);
        }
        return h.view
          .key(`d${chars.length - index}`)
          .style({ height: line, overflow: 'hidden' })
          .children(
            h.text.style({ ...text, opacity: 0 }).children('0'),
            h.view
              .style({ position: 'absolute', top: 0, left: 0 })
              .pipe(Animation.style({ transform: [{ translateY: -n * line }] }, roll))
              .children(digits.map((d) => h.text.key(d).style(text).children(d))),
          );
      }),
    );
}
export function numberInput<M>(h: ThemedH<M>, options: NumberInputOptions<M> = {}) {
  const a = SpecialtyInput.numberActions(options);
  const style = specialty(h.reads.theme);
  const step = (decrease: boolean) => {
    const blocked = decrease ? a.atMin : a.atMax;
    const side = decrease ? style.minus : style.plus;
    const label = decrease
      ? (options.decrementLabel ?? 'Decrease')
      : (options.incrementLabel ?? 'Increase');
    return Pressable(h, {
      props: { disabled: blocked },
      onPress: () => a.stepBy(decrease ? -1 : 1),
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', label)
      .prop('accessibilityState', { disabled: blocked })
      .style({
        ...style.step.view,
        ...(a.pill ? style.roundStep.view : side.view),
      })
      .children(
        icon(h, {
          icon: decrease ? Minus : Plus,
          size: a.pill ? 16 : 14,
          color: blocked ? h.reads.theme.disabledFg : h.reads.theme.fgMuted,
        }),
      );
  };
  const input = nativeInput(h, options.attrs)
    .value(String(a.value))
    .prop('editable', !a.disabled)
    .prop('keyboardType', a.pill ? 'number-pad' : 'numeric')
    .prop('selectTextOnFocus', a.pill)
    .prop('accessibilityLabel', options.attrs?.['aria-label'] ?? 'Number')
    .prop('accessibilityValue', { now: a.value, min: a.min, max: a.max })
    .on('input', ({ value }) => a.edit(value))
    .on('keyPress', ({ key }) => {
      if (key === 'ArrowUp') {
        return a.stepBy(1);
      }
      return key === 'ArrowDown' ? a.stepBy(-1) : undefined;
    });
  const center = a.pill
    ? h.view
        .style(style.roller.view)
        .children(
          roller(h, a.value),
          input.style({ ...style.rollerEdit.view, ...style.rollerEdit.text, left: 0, top: 0 }),
        )
    : input.style({
        ...style.plain.view,
        ...style.plain.text,
        ...style.number.view,
        ...style.number.text,
        paddingVertical: 0,
      });
  return h.view
    .style({
      ...style.shell.view,
      ...(a.pill ? style.pill.view : style.boxed.view),
      ...(a.disabled && style.disabled.view),
    })
    .children(step(true), center, step(false));
}
