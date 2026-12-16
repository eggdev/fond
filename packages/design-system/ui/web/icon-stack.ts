import type { IconStackOptions } from '@repo/design-system/ui/icon-stack-options';
import { iconStack as iconStackStyles } from '@repo/design-system/ui/styles/icon-stack';
import { color } from '@repo/design-system/ui/tokens.stylex';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const edge =
  'M42.2538 2.046C41.4408 1.6325 40.3965 1.6677 39.2612 2.2424L7.9616 18.1934C5.3895 19.5039 3.301 23.1064 3.301 26.2322V64.3226C3.301 66.0677 3.9458 67.2943 4.962 67.8199L1.8363 66.229C0.8201 65.7104 0.1753 64.4771 0.1753 62.732V24.6412C0.1753 21.5085 2.2638 17.913 4.8359 16.6024L36.1355 0.6515C37.2778 0.0698 38.322 0.0416 39.128 0.4551L42.2538 2.046Z';
const face =
  'M42.2545 2.0456C43.2707 2.5643 43.9155 3.7979 43.9155 5.543V43.6337C43.9155 46.7665 41.827 50.3616 39.2549 51.6722L7.9554 67.6235C6.813 68.2052 5.7687 68.2331 4.9628 67.8196C3.9465 67.301 3.3018 66.0673 3.3018 64.3222V26.2318C3.3018 23.0991 5.3903 19.5036 7.9624 18.193L39.2619 2.2421C40.4043 1.6604 41.4486 1.6321 42.2545 2.0456Z';

export function iconStack<M>(h: Html.H<M>, options: IconStackOptions = {}) {
  const layer = (name: string, x: number, y: number, opacity: number, active = false) =>
    h.g
      .key(name)
      .attrs({ opacity: String(opacity), transform: `translate(${x} ${y})` })
      .children(
        ...[edge, face].map((d) =>
          h.path.attrs({
            'data-slot': 'icon-stack-layer',
            d,
            fill: color.bg,
            stroke: 'currentColor',
            'stroke-opacity': active ? '0.3' : '0.2',
            'stroke-width': '0.5',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        ),
      );
  return h.div
    .attrs({ 'data-slot': 'icon-stack' })
    .class(stylex.props(iconStackStyles.root).className, options.className)
    .children(
      h.svg
        .attrs({ 'aria-hidden': 'true', viewBox: '0 0 72 81', fill: 'none' })
        .class(stylex.props(iconStackStyles.svg).className)
        .children(
          h.ellipse
            .attrs({
              cx: '36',
              cy: '76',
              rx: '30',
              ry: '7',
              fill: 'currentColor',
              'fill-opacity': '0.055',
            })
            .class(stylex.props(iconStackStyles.shadow).className),
          layer('back', 0, 0, 0.4),
          layer('mid', 13.65, 6.04, 0.6),
          layer('front', 27.32, 12.08, 0.8, true),
        ),
      options.icon &&
        h.div
          .attrs({ 'data-slot': 'icon-stack-content', 'aria-hidden': 'true' })
          .class(stylex.props(iconStackStyles.content).className)
          .children(icon(h, { icon: options.icon, size: options.iconSize ?? 24 })),
    );
}
