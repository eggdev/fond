import { button } from '@repo/design-system/ui/web/button';
import type { Html } from 'effect/ui/html';

/** The states a Button takes after a press: a loading label, then the result of the write. */
export function buttonStates<M>(h: Html.H<M>, press: M) {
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
