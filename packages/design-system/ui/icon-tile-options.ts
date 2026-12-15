export type IconTileVariant = 'outline' | 'elevated' | 'soft' | 'solid' | 'frame';
export type IconTileSize = 'xs' | 'sm' | 'default' | 'lg' | 'xl';
export type IconTileRadius = 'default' | 'full';

export type IconTileOptions<Element = never> = {
  readonly variant?: IconTileVariant;
  readonly size?: IconTileSize;
  readonly radius?: IconTileRadius;
  readonly className?: string | undefined;
  /**
   * A color that retints the tile (a hex color on native): the glyph color on web and, for soft, the fill and ring on
   * both hosts. Native glyphs take their color from the Icon the caller passes in.
   */
  readonly color?: string | undefined;
  /** Apply the tile treatment to a caller-provided element. */
  readonly element?: Element | undefined;
};
