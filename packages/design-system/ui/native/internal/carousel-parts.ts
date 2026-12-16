import { Animation } from '@effect/ui-native/kit';
import type { CarouselButtonOptions } from '@repo/design-system/ui/carousel-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { button } from '@repo/design-system/ui/native/styles/button';
import { carousel } from '@repo/design-system/ui/native/styles/carousel';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Options from '@repo/design-system/ui/options';
import { ChevronLeft, ChevronRight } from 'lucide';

/** The y of a cubic bezier curve at x, as CSS `cubic-bezier(x1, y1, x2, y2)` reads it. */
const cubicBezier = (x: number, x1: number, y1: number, x2: number, y2: number) => {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const t = (low + high) / 2;
    const inverse = 1 - t;
    const curveX = 3 * inverse ** 2 * t * x1 + 3 * inverse * t ** 2 * x2 + t ** 3;
    if (curveX < x) {
      low = t;
    } else {
      high = t;
    }
  }
  const t = (low + high) / 2;
  const inverse = 1 - t;
  return 3 * inverse ** 2 * t * y1 + 3 * inverse * t ** 2 * y2 + t ** 3;
};

/** The web slide animation: half a second along `cubic-bezier(0.2, 0, 0.3, 1)`. */
const slide = Animation.timing({
  duration: 500,
  easing: (t) => cubicBezier(t, 0.2, 0, 0.3, 1),
});

/** How the content reaches its offset: with the finger while dragging, and at once under reduced motion. */
export const carouselTransition = (dragging: boolean, reducedMotion: boolean | undefined) =>
  dragging || reducedMotion === true ? Animation.immediate : slide;

type Box<M> = ReturnType<ThemedH<M>['view']['style']>;

/**
 * A previous or next button over the viewport's edge. It draws the secondary icon button
 * of `Button`, and sits at half the viewport's height, moved up by half its own. `press`
 * makes the element a pressable that sends the button's message.
 */
export function carouselControl<M>(
  h: ThemedH<M>,
  side: 'previous' | 'next',
  enabled: boolean,
  options: CarouselButtonOptions | undefined,
  press: (element: Box<M>) => Box<M>,
  label: string,
) {
  const styles = button(h.reads.theme);
  const edge = carousel(h.reads.theme);
  const { variant, size } = Options.buttonParts({
    variant: options?.variant ?? 'secondary',
    size: options?.size ?? 'icon',
  });
  const sizeView = styles[size].view;
  const extent = ('height' in sizeView ? sizeView.height : sizeView.minHeight) ?? 0;
  const tone = styles[variant];
  return h.view
    .style({ ...edge.control.view, ...edge[side].view, marginTop: -extent / 2 })
    .children(
      press(h.view)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled: !enabled })
        .style({
          ...styles.base.view,
          ...tone.view,
          ...styles[size].view,
          ...(enabled ? {} : styles.disabled.view),
        })
        .children(
          icon(h, {
            icon: side === 'previous' ? ChevronLeft : ChevronRight,
            size: 16,
            color: tone.text.color ?? h.reads.theme.fg,
          }),
        ),
    );
}
