import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';

const tokens = NativeTokens.nativeTokens.dark;

/**
 * The first five categorical data roles as palette values, for the charts
 * that still compute with a color, such as a radial's canned rows. A chart on
 * the data API names the role instead (`data-1`), so it follows the theme.
 */
export const palette = [
  BlockColors.dataColors(1).fill,
  BlockColors.dataColors(2).fill,
  BlockColors.dataColors(3).fill,
  BlockColors.dataColors(4).fill,
  BlockColors.dataColors(5).fill,
] as const;

/** The one-measure scale, low to high, as palette values: `data-scale-1` to `data-scale-5`. */
export const scale = [
  tokens.dataScale1,
  tokens.dataScale2,
  tokens.dataScale3,
  tokens.dataScale4,
  tokens.dataScale5,
] as const;
