import * as NativeTokens from '@repo/design-system/ui/native-tokens';

/**
 * The data colors of the blocks, as a map onto the roles of theme.css: a
 * person's tint, a kind of event, a risk or a status. Each hue reads one
 * categorical slot, `data-N-fill` and `data-N-ink`, and each status reads its
 * status role. The values come from the generated palette, so both hosts take
 * them as inline colors and a change to theme.css reaches every block.
 *
 * The hue names stay for the blocks that pick a hue today. A converted block
 * names the role instead: `bg-data-1-fill` or `color.data1Fill` on web,
 * `theme.data1Fill` on native.
 */
export const hues = [
  'amber',
  'sky',
  'emerald',
  'violet',
  'rose',
  'orange',
  'indigo',
  'pink',
  'green',
] as const;
export type Hue = (typeof hues)[number];

/** A categorical slot of theme.css: `data-1-fill` to `data-9-ink`. */
export type DataSlot = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** The slot that each hue reads. Slot order is the chart order: sky, amber, rose, violet first. */
export const hueSlot: Readonly<globalThis.Record<Hue, DataSlot>> = {
  sky: 1,
  amber: 2,
  rose: 3,
  violet: 4,
  emerald: 5,
  orange: 6,
  indigo: 7,
  pink: 8,
  green: 9,
};

const palette = NativeTokens.nativeTokens.dark;

/** A slot at its fill strength, for a mark, and its ink strength, for a line, an icon or text on its tint. */
export const dataColors = (slot: DataSlot) => ({
  fill: palette[`data${slot}Fill`],
  ink: palette[`data${slot}Ink`],
});

/** Each hue at its fill and its ink strength. */
export const hueColors: Readonly<
  globalThis.Record<Hue, { readonly fill: string; readonly ink: string }>
> = {
  amber: dataColors(hueSlot.amber),
  sky: dataColors(hueSlot.sky),
  emerald: dataColors(hueSlot.emerald),
  violet: dataColors(hueSlot.violet),
  rose: dataColors(hueSlot.rose),
  orange: dataColors(hueSlot.orange),
  indigo: dataColors(hueSlot.indigo),
  pink: dataColors(hueSlot.pink),
  green: dataColors(hueSlot.green),
};

/**
 * The same color at a share of full strength over whatever is behind it: a
 * `#rrggbb` hex gains an alpha byte, and a CSS color function such as
 * `oklch()` gains an alpha channel.
 */
export function withAlpha(color: string, alpha: number): string {
  if (/^#[\da-f]{6}$/iu.test(color)) {
    const byte = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
    return `${color}${byte.toString(16).padStart(2, '0')}`;
  }
  return color.replace(/\)$/u, ` / ${alpha})`);
}

/** How a reading stands: fine, worth a look or at risk. */
export type Status = 'good' | 'watch' | 'risk';

export const statusLabel: Readonly<globalThis.Record<Status, string>> = {
  good: 'Good',
  watch: 'Watch',
  risk: 'At risk',
};

/** The dot beside a status label: the success, warning and error roles. The label carries the meaning. */
export const statusDot: Readonly<globalThis.Record<Status, string>> = {
  good: palette.successFg,
  watch: palette.warningFg,
  risk: palette.errorFg,
};
