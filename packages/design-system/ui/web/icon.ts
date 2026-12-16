import * as IconPath from '@repo/design-system/ui/icon-path';
import type { IconOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';

export function icon<M>(h: Html.H<M>, options: IconOptions) {
  const { size, strokeWidth } = IconPath.iconMetrics(options);
  return h.svg
    .attrs({
      width: String(size),
      height: String(size),
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: options.color ?? 'currentColor',
      'stroke-width': String(strokeWidth),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': options.label === undefined ? 'true' : undefined,
      'aria-label': options.label,
      role: options.label ? 'img' : undefined,
      class: options.className,
    })
    .children(
      options.icon.map((shape) =>
        h.path.attrs({ d: IconPath.iconPath(shape), fill: shape[1]['fill']?.toString() }),
      ),
    );
}
