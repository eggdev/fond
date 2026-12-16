import { input } from '@repo/design-system/ui/native/input';
import { inputGroup } from '@repo/design-system/ui/native/input-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryInputGroup<M>(h: ThemedH<M>) {
  return {
    'input-group': () =>
      h.view.style({ gap: 16, width: 360 }).children(
        inputGroup(h, {
          prefix: 'https://',
          suffix: '.com',
          children: input(h).prop('placeholder', 'mysite').prop('accessibilityLabel', 'Site'),
        }),
        inputGroup(h, {
          prefix: '$',
          children: input(h).prop('placeholder', '0.00').prop('accessibilityLabel', 'Amount'),
        }),
        inputGroup(h, {
          suffix: 'kg',
          size: 'sm',
          children: input(h, { size: 'sm' })
            .prop('placeholder', 'Weight')
            .prop('accessibilityLabel', 'Weight'),
        }),
        inputGroup(h, {
          prefix: '@',
          error: true,
          children: input(h).prop('value', 'taken-name').prop('accessibilityLabel', 'Handle'),
        }),
        inputGroup(h, {
          prefix: 'ID',
          disabled: true,
          children: input(h, { disabled: true })
            .prop('placeholder', 'Disabled')
            .prop('accessibilityLabel', 'Disabled'),
        }),
      ),
  };
}
