import * as ButtonFace from '@repo/design-system/ui/button-face';
import * as Options from '@repo/design-system/ui/options';
import type { ButtonOptions } from '@repo/design-system/ui/options';
import { button as buttonStyles } from '@repo/design-system/ui/styles/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { spinner } from '@repo/design-system/ui/web/spinner';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button as UiButton } from 'effect/ui/kit';
import { Check, CircleAlert } from 'lucide';

const results = { success: Check, error: CircleAlert } as const;

type Link<M> = ReturnType<Html.H<M>['a']['attr']>;
type WebButton<M> = ReturnType<Html.H<M>['button']['attr']>;
/** The button's classes: its variant and size, then its states. */
function buttonClass(
  variant: ReturnType<typeof Options.buttonParts>['variant'],
  size: ReturnType<typeof Options.buttonParts>['size'],
  look: ReturnType<typeof ButtonFace.buttonLook>,
  resting: boolean,
) {
  return stylex.props(
    buttonStyles.base,
    buttonStyles[variant],
    buttonStyles[size],
    look.disabled && buttonStyles.disabled,
    look.bare && buttonStyles.disabledBare,
    look.busy && buttonStyles.busy,
    resting && buttonStyles.resting,
    look.failed && buttonStyles.errorBorder,
  ).className;
}

/** The element a button draws on, with its press: off while disabled, and resting on a success. */
function target<M>(
  h: Html.H<M>,
  element: Link<M> | undefined,
  state: {
    readonly disabled: boolean;
    readonly resting: boolean;
    readonly onPress: M | undefined;
    readonly type: ButtonOptions<M>['type'];
  },
) {
  const { disabled, resting, onPress, type } = state;
  if (!element) {
    // A resting success keeps its focus: the kit marks it aria-disabled, not disabled.
    // For native submit buttons inside a <form>, let the form's submit handler own submission
    // so clicking the button or pressing Enter never double-fires onPress.
    const submitPress = type === 'submit' ? undefined : onPress;
    return UiButton(h, {
      onPress: submitPress,
      props: resting ? { disabled: true, focusableWhenDisabled: true, type } : { disabled, type },
    });
  }
  if (disabled) {
    return element.attrs({ 'aria-disabled': 'true', tabindex: '-1', href: undefined });
  }
  if (resting) {
    // An anchor without href leaves the tab order, so it keeps focus as the <button> path does.
    return element.attrs({ 'aria-disabled': 'true', tabindex: '0', href: undefined });
  }
  return onPress === undefined ? element : element.on('click', onPress);
}

export function button<M>(h: Html.H<M>, options?: ButtonOptions<M>): WebButton<M>;
export function button<M>(h: Html.H<M>, options: ButtonOptions<M, Link<M>>): WebButton<M> | Link<M>;
export function button<M>(h: Html.H<M>, options: ButtonOptions<M, Link<M>> = {}) {
  const { size, variant } = Options.buttonParts(options);
  const disabled = options.loading === true || options.disabled === true;
  const { face, shown, resting, onPress } = ButtonFace.buttonState(options);
  const element = target(h, options.element, { disabled, resting, onPress, type: options.type });
  const look = ButtonFace.buttonLook(options, variant);
  const { failed } = look;
  const styled = element
    .class(buttonClass(variant, size, look, resting), options.className)
    // A busy region holds its live announcements, so a loading label that speaks for itself
    // goes without aria-busy; a bare loading button keeps it as its only signal.
    .attr('aria-busy', options.loading && options.loadingLabel === undefined ? 'true' : undefined)
    // An icon-only button speaks its state label as its name, since it draws none.
    .attr(
      'aria-label',
      shown === face.label ? options.accessibleName : (face.label ?? options.accessibleName),
    )
    .attr('title', options.shortcut ? `${options.label ?? ''} (${options.shortcut})` : undefined)
    .attr('aria-keyshortcuts', options.shortcut);
  const icon = face.lead === 'icon' ? options.icon : face.lead !== 'spinner' && results[face.lead];
  const drawn = icon && uiIcon(h, { icon, size: 16 });
  const tinted =
    drawn && failed ? drawn.class(stylex.props(buttonStyles.errorIcon).className) : drawn;
  const lead =
    face.lead === 'spinner' ? spinner(h, { size: 'sm' }).attr('aria-hidden', 'true') : tinted;
  // A label that changes with the state is spoken where it changes. An icon-only button draws
  // no label, so its live region holds it out of sight and leaves the icon centred.
  const live =
    face.live &&
    h.span
      .attr('aria-live', 'polite')
      .class(shown === undefined ? stylex.props(a11y.hidden).className : undefined)
      .children(shown ?? face.label);
  return styled.children(lead, live || shown);
}
