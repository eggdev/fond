import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The states a Button takes after a press: a loading label, then the result of the write. */
export function buttonStates<M>(h: ThemedH<M>, press: M) {
  return [
    button(h, {
      variant: 'outline',
      label: 'Save draft',
      loading: true,
      loadingLabel: 'Saving draft…',
    }).key('saving'),
    button(h, {
      variant: 'outline',
      label: 'Save draft',
      status: 'success',
      successLabel: 'Draft saved',
    }).key('saved'),
    button(h, {
      variant: 'outline',
      label: 'Save draft',
      status: 'error',
      errorLabel: 'Retry save',
      onPress: press,
    }).key('failed'),
  ];
}

/** The button page: every variant at every size, then the loading, disabled and result states. */
export function galleryButton<M>(h: ThemedH<M>, press: M) {
  return {
    button: () =>
      h.view.style({ gap: 16 }).children(
        ...(['primary', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const).map(
          (variant) =>
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
              .key(variant)
              .children(
                ...(['sm', 'default', 'lg'] as const).map((size) =>
                  button(h, { variant, size, label: `${variant} ${size}`, onPress: press }).key(
                    size,
                  ),
                ),
                button(h, { variant, size: 'icon', onPress: press, label: '+' }),
              ),
        ),
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
          .children(
            button(h, { loading: true, label: 'Saving' }),
            button(h, { disabled: true, label: 'Disabled' }),
            button(h, { label: 'Custom width', onPress: press }),
            ...buttonStates(h, press),
          ),
      ),
  };
}
