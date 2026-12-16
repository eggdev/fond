import { Pressable } from '@effect/ui-native/kit';
import * as ButtonFace from '@repo/design-system/ui/button-face';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { button as buttonStyles } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Options from '@repo/design-system/ui/options';
import type { ButtonOptions, ButtonResult } from '@repo/design-system/ui/options';
import { Check, CircleAlert } from 'lucide';

const results = { success: Check, error: CircleAlert } as const;

type Target<M> = ReturnType<ThemedH<M>['view']['style']>;

/**
 * The name the button speaks: its accessible name at rest, and its loading or
 * result label when it has one, so an icon button still says "Saving…".
 */
function spokenName(
  options: Pick<ButtonOptions<never>, 'accessibleName' | 'label' | 'loading' | 'loadingLabel'> &
    ButtonResult,
) {
  const face = ButtonFace.buttonFace(options);
  return face.lead === 'icon'
    ? (options.accessibleName ?? face.label)
    : (face.label ?? options.accessibleName);
}
type Styles = ReturnType<typeof buttonStyles>;
type Parts = ReturnType<typeof Options.buttonParts>;

/** The control's view style: its variant and size, then its states. */
function viewStyle(
  styles: Styles,
  variant: Parts['variant'],
  size: Parts['size'],
  look: ReturnType<typeof ButtonFace.buttonLook>,
) {
  return {
    ...styles.base.view,
    ...styles[variant].view,
    ...styles[size].view,
    ...(look.disabled && styles.disabled.view),
    ...(look.bare && styles.disabledBare.view),
    ...(look.busy && styles.busy.view),
    ...(look.failed && styles.errorBorder.view),
  };
}

export function button<M>(h: ThemedH<M>, options: ButtonOptions<M, Target<M>> = {}) {
  const { variant, size } = Options.buttonParts(options);
  const styles = buttonStyles(h.reads.theme);
  const disabled = options.loading === true || options.disabled === true;
  const look = ButtonFace.buttonLook(options, variant);
  const { failed } = look;
  const hitSlopBySize = {
    sm: { top: 8, bottom: 8, left: 8, right: 8 },
    iconSmall: { top: 8, bottom: 8, left: 8, right: 8 },
    regular: { top: 4, bottom: 4, left: 4, right: 4 },
    icon: { top: 4, bottom: 4, left: 4, right: 4 },
    lg: { top: 2, bottom: 2, left: 2, right: 2 },
  } as const;
  const hitSlop = options.small === true ? hitSlopBySize.sm : hitSlopBySize[size];
  const target = options.element ?? h.view;
  const { face, shown, resting, onPress } = ButtonFace.buttonState(options);
  const baseControl = (
    disabled || resting
      ? target
      : Pressable(h, {
          element: target,
          onPress,
          props: { pressedStyle: { opacity: 0.95 } },
        })
  )
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', spokenName(options))
    .prop('accessibilityLiveRegion', face.live ? 'polite' : undefined)
    .style(viewStyle(styles, variant, size, look))
    .prop('accessibilityState', { disabled: disabled || resting, busy: options.loading === true });
  const control = baseControl.prop('hitSlop', hitSlop);
  const textStyle = {
    ...styles.base.text,
    ...styles[variant].text,
    ...styles[size].text,
    ...(look.disabled && styles.disabled.text),
    ...(look.bare && styles.disabledBare.text),
  };
  const icon = face.lead === 'icon' ? options.icon : face.lead !== 'spinner' && results[face.lead];
  const lead =
    face.lead === 'spinner'
      ? spinner(h, { size: 'sm' })
      : icon &&
        uiIcon(h, { icon, size: 16, color: failed ? h.reads.theme.errorFg : textStyle.color });
  const label = h.text.style(textStyle).forward((text) => control.children(lead, text));
  return shown === undefined ? label : label.children(shown);
}
