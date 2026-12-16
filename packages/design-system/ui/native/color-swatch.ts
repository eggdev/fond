import { swatch } from '@repo/design-system/ui/native/styles/color-swatch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ColorSwatchOptions, ColorPaletteOptions } from '@repo/design-system/ui/options';
import { formatHex8, parse } from 'culori';

export function colorSwatch<M>(h: ThemedH<M>, options: ColorSwatchOptions) {
  const styles = swatch(h.reads.theme);
  const { color, label, size = 'md', showHex } = options;
  return h.view.style(styles.root.view).children(
    h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', label ?? color)
      .style({ ...styles[size].view, backgroundColor: formatHex8(parse(color)) ?? color }),
    (Boolean(label) || showHex === true) &&
      h.view
        .style(styles.caption.view)
        .children(
          Boolean(label) && h.text.style(styles.label.text).children(label),
          showHex && h.text.style(styles.code.text).children(color),
        ),
  );
}

export function colorPalette<M>(h: ThemedH<M>, options: ColorPaletteOptions) {
  const styles = swatch(h.reads.theme);
  return h.view
    .style(styles.palette.view)
    .children(
      options.colors.map((item, index) =>
        colorSwatch(h, { ...item, size: options.size, showHex: options.showHex }).key(
          String(index),
        ),
      ),
    );
}
