import type { ButtonOptions, ButtonResult } from '@repo/design-system/ui/options';

/**
 * The label a button shows and the icon before it, after its state: the
 * loading label, or the result of its last action, or else its own.
 */
export function buttonFace(
  options: Pick<ButtonOptions<never>, 'label' | 'loading' | 'loadingLabel'> & ButtonResult,
) {
  if (options.loading === true) {
    return { label: options.loadingLabel ?? options.label, lead: 'spinner', live: true } as const;
  }
  if (options.status === 'success') {
    return { label: options.successLabel, lead: 'success', live: true } as const;
  }
  if (options.status === 'error') {
    return { label: options.errorLabel, lead: 'error', live: true } as const;
  }
  return {
    label: options.label,
    lead: 'icon',
    live: options.loadingLabel !== undefined || options.status !== undefined,
  } as const;
}

/** The variants whose fill would hide the error color, so a failed result keeps their own ink. */
const filled = new Set(['primary', 'destructive']);
/** The variants with no fill of their own, which stay bare when disabled. */
const bare = new Set(['ghost', 'link']);

/**
 * The states a button draws beyond its variant: disabled (a quiet fill, or
 * bare for ghost and link), busy while loading, and a failed result.
 */
export function buttonLook(
  options: Pick<ButtonOptions<never>, 'disabled' | 'loading'> & ButtonResult,
  variant: string,
) {
  const disabled = options.disabled === true;
  return {
    disabled,
    bare: disabled && bare.has(variant),
    busy: options.loading === true && !disabled,
    failed: options.status === 'error' && options.loading !== true && !filled.has(variant),
  };
}

/**
 * What a button draws and does in its state: the label it shows (none on an
 * icon-size button, whose state label is spoken only), and whether it rests:
 * a success is a status, not an action, so it takes no press and says so.
 */
export function buttonState<M>(
  options: Pick<ButtonOptions<M>, 'label' | 'loading' | 'loadingLabel' | 'onPress' | 'size'> &
    ButtonResult,
) {
  const face = buttonFace(options);
  const resting = options.status === 'success' && options.loading !== true;
  const iconOnly = options.size === 'icon' || options.size === 'icon-sm';
  return {
    face,
    resting,
    shown: iconOnly && face.lead !== 'icon' ? undefined : face.label,
    onPress: resting ? undefined : options.onPress,
  };
}
