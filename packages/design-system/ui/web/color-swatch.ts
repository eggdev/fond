import type { ColorSwatchOptions, ColorPaletteOptions } from '@repo/design-system/ui/options';
import { swatch } from '@repo/design-system/ui/styles/color-swatch';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function colorSwatch<M>(h: Html.H<M>, options: ColorSwatchOptions) {
  const { color, label, size = 'md', showHex } = options;
  return h.div
    .class(stylex.props(swatch.root).className, options.className)
    .children(
      h.div
        .class(stylex.props(swatch.swatch, swatch[size]).className)
        .attr('title', color)
        .style({ backgroundColor: color }),
      (Boolean(label) || showHex === true) &&
        h.div
          .class(stylex.props(swatch.caption).className)
          .children(
            label && h.span.class(stylex.props(swatch.label).className).children(label),
            showHex && h.span.class(stylex.props(swatch.code).className).children(color),
          ),
    );
}

export function colorPalette<M>(h: Html.H<M>, options: ColorPaletteOptions) {
  return h.div
    .class(stylex.props(swatch.palette).className, options.className)
    .children(
      options.colors.map((item, index) =>
        colorSwatch(h, { ...item, size: options.size, showHex: options.showHex }).key(
          String(index),
        ),
      ),
    );
}
