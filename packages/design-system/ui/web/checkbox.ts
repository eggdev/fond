import * as CheckboxState from '@repo/design-system/ui/checkbox-state';
import type { CheckboxOptions } from '@repo/design-system/ui/choice-options';
import { checks } from '@repo/design-system/ui/styles/checkbox';
import { choice } from '@repo/design-system/ui/styles/choice-group';
import { CheckboxInput } from '@repo/design-system/ui/web/internal/checkbox-input';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

type CheckProps = typeof CheckboxState.checkSpec.props.Type;
type CardIds = { readonly title: string; readonly description: string };

/** The title and description ids of a card, which name and describe its control. */
const cardIds = <M>(h: Html.H<M>, props: CheckProps): CardIds => {
  const base = props.id ?? props.label ?? 'card';
  return { title: h.id(`${base}-title`), description: h.id(`${base}-description`) };
};

/** A card names its control by the title and describes it by the description. */
const cardNames = (
  props: CheckProps,
  ids: CardIds,
): globalThis.Record<string, string | undefined> =>
  props.card === true
    ? {
        'aria-labelledby': ids.title,
        'aria-describedby': props.description === undefined ? undefined : ids.description,
      }
    : {};

/** A card: the label wraps the control, so a click anywhere on it toggles the box. */
const checkCard = <M>(
  h: Html.H<M>,
  button: View.Content<M, never>,
  props: CheckProps,
  ids: CardIds,
  checked: boolean,
  disabled: boolean,
) =>
  h.label
    .class(
      stylex.props(choice.card, checked && choice.cardOn, disabled && choice.disabled).className,
      props.className,
    )
    .children(
      button,
      h.span.class(stylex.props(choice.cardCopy).className).children(
        h.span
          .id(ids.title)
          .class(stylex.props(choice.cardTitle, disabled && choice.disabledText).className)
          .children(props.label ?? ''),
        props.description !== undefined &&
          h.span
            .id(ids.description)
            .class(stylex.props(choice.cardDescription, disabled && choice.disabledText).className)
            .children(props.description),
      ),
    );

export const CheckControl = Html.component(CheckboxState.checkSpec).make({
  ...CheckboxState.checkState,
  view: (h, model) => {
    const { props } = h;
    const value = CheckboxState.checkValue(props, model.checked);
    const checked = value === true;
    const mixed = value === 'indeterminate';
    const isSwitch = props.kind === 'switch';
    const booleanState = checked ? 'checked' : 'unchecked';
    const state = mixed ? 'indeterminate' : booleanState;
    const aria = checked ? 'true' : 'false';
    const disabled = props.disabled === true;
    const ids = cardIds(h, props);
    const button = h.button
      .class(
        stylex.props(
          checks.base,
          isSwitch ? checks.track : checks.box,
          checked && checks.on,
          disabled && checks.disabled,
        ).className,
        props.className,
      )
      .attrs({
        ...props.attrs,
        ...cardNames(props, ids),
        id: props.id,
        type: 'button',
        role: props.kind,
        'aria-checked': mixed ? 'mixed' : aria,
        'aria-required': props.required ? 'true' : undefined,
        'data-state': state,
        'data-disabled': disabled ? '' : undefined,
        value: props.value ?? 'on',
      })
      .disabled(disabled)
      .on('click', CheckboxState.CheckMessage.Changed({ checked: !checked }))
      .on(
        'keydown',
        ({ key }) =>
          !isSwitch && key === 'Enter' ? CheckboxState.CheckMessage.PressedEnter() : undefined,
        { preventDefault: true },
      )
      .onMount(
        CheckboxInput({
          checked,
          mixed,
          disabled,
          required: props.required === true,
          name: props.name,
          value: props.value ?? 'on',
        }),
      )
      .children(
        isSwitch
          ? h.span
              .class(stylex.props(checks.thumb, checked && checks.thumbOn).className)
              .attr('data-state', state)
          : h.svg
              .attrs({
                width: '16',
                height: '16',
                viewBox: '0 0 14 14',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': '2',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
                'aria-hidden': 'true',
              })
              .children(
                h.path.class(stylex.props(checks.path).className).attrs({
                  d: 'M2 6l4 4 6-6',
                  pathLength: '1',
                  'stroke-dasharray': '1',
                  'stroke-dashoffset': checked || mixed ? '0' : '1',
                  opacity: checked || mixed ? '1' : '0',
                }),
              ),
      );
    if (props.card === true) {
      return checkCard(h, button, props, ids, checked, disabled);
    }
    return props.label === undefined
      ? button
      : h.label
          .class(stylex.props(checks.row).className)
          .children(button, h.span.children(props.label));
  },
});

export function checkbox<M>(h: Html.H<M>, options: CheckboxOptions<M>) {
  return CheckControl(h, CheckboxState.checkOptions('checkbox', options));
}
