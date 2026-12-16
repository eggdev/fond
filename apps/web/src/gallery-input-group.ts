import { input } from '@repo/design-system/ui/web/input';
import { inputGroup } from '@repo/design-system/ui/web/input-group';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: { display: 'flex', width: 360, flexDirection: 'column', gap: 16 },
});
export function galleryInputGroup<M>(h: Html.H<M>) {
  return {
    'input-group': () =>
      h.div.class(stylex.props(layout.column).className).children(
        inputGroup(h, {
          prefix: 'https://',
          suffix: '.com',
          children: input(h).attr('placeholder', 'mysite').attr('aria-label', 'Site'),
        }),
        inputGroup(h, {
          prefix: '$',
          children: input(h).attr('placeholder', '0.00').attr('aria-label', 'Amount'),
        }),
        inputGroup(h, {
          suffix: 'kg',
          size: 'sm',
          children: input(h, { size: 'sm' })
            .attr('placeholder', 'Weight')
            .attr('aria-label', 'Weight'),
        }),
        inputGroup(h, {
          prefix: '@',
          error: true,
          children: input(h).attr('value', 'taken-name').attr('aria-label', 'Handle'),
        }),
        inputGroup(h, {
          prefix: 'ID',
          disabled: true,
          children: input(h, { disabled: true })
            .attr('placeholder', 'Disabled')
            .attr('disabled', '')
            .attr('aria-label', 'Disabled'),
        }),
      ),
  };
}
