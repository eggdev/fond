export type MorphGlyph = {
  readonly d: ReadonlyArray<string>;
  readonly rotate?: number | undefined;
};

export type IconMorphMode = 'stroke' | 'fill';

export type IconMorphPreset = 'menu-close' | 'play-pause' | 'plus-minus' | 'check-close';

export type IconMorphSlot = {
  readonly key: number;
  readonly d: string;
  readonly visible: boolean;
};

export type IconMorphSemantics = 'label' | 'pressed' | 'expanded';

export type IxIconMorphOptions<M> = {
  /** Tells two `IxIconMorph` instances in one view apart. */
  readonly key: string;
  readonly preset?: IconMorphPreset | undefined;
  readonly glyphs?: ReadonlyArray<MorphGlyph> | undefined;
  readonly mode?: IconMorphMode | undefined;
  readonly labels?: ReadonlyArray<string> | undefined;
  readonly active?: number | boolean | undefined;
  readonly defaultActive?: number | boolean | undefined;
  readonly onActiveChange?: ((index: number) => M | undefined) | undefined;
  readonly size?: number | undefined;
  readonly strokeWidth?: number | undefined;
  readonly showLabel?: boolean | undefined;
  readonly semantics?: IconMorphSemantics | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
