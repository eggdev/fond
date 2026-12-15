import type { NativeSelectOptions, SelectOption } from '@repo/design-system/ui/select-options';
import { selectInput } from '@repo/design-system/ui/styles/select-input';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

function isSelectOption(value: unknown): value is SelectOption {
  return (
    typeof value === 'object' &&
    value !== null &&
    'value' in value &&
    typeof value.value === 'string' &&
    'label' in value &&
    typeof value.label === 'string'
  );
}

export function nativeSelect<M, R = never>(h: Html.H<M>, options: NativeSelectOptions<M, R>) {
  const select = h.select
    .class(
      stylex.props(
        selectInput.native,
        options.disabled && selectInput.nativeDisabled,
        options.error && selectInput.error,
      ).className,
      options.className,
    )
    .attrs(options.attrs ?? {})
    .attr('aria-invalid', options.error ? 'true' : undefined)
    .disabled(options.disabled === true);

  const controlled = options.value === undefined ? select : select.value(options.value);
  const changed = options.onChange
    ? controlled.on('change', ({ value }: { value: string }) => options.onChange?.(value))
    : controlled;

  return h.div.class(stylex.props(selectInput.wrapper).className).children(
    changed.children(
      ...options.children.map((child) =>
        isSelectOption(child)
          ? h.option
              .attr('value', child.value)
              .disabled(child.disabled === true)
              .children(child.label)
          : child,
      ),
    ),
    h.div
      .class(stylex.props(selectInput.overlayChevron).className)
      .attr('aria-hidden', 'true')
      .children(
        h.svg
          .attrs({
            xmlns: 'http://www.w3.org/2000/svg',
            width: '16',
            height: '16',
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': '2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          })
          .children(h.path.attr('d', 'm6 9 6 6 6-6')),
      ),
  );
}
