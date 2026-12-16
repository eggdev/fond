import type {
  IconMorphMode,
  IconMorphPreset,
  IconMorphSlot,
  MorphGlyph,
} from '@repo/design-system/ui/ix-icon-morph-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const NUMBER = /-?\d*\.?\d+/gu;
const CENTER = '12';

type PresetDefinition = {
  readonly mode: IconMorphMode;
  readonly labels: ReadonlyArray<string>;
  readonly glyphs: ReadonlyArray<MorphGlyph>;
};

export const iconMorphPresets: Readonly<globalThis.Record<IconMorphPreset, PresetDefinition>> = {
  'menu-close': {
    mode: 'stroke',
    labels: ['Menu', 'Close'],
    glyphs: [
      {
        rotate: 0,
        d: ['M 4 7 L 20 7', 'M 4 12 L 20 12', 'M 4 17 L 20 17'],
      },
      {
        rotate: 90,
        d: ['M 6.5 6.5 L 17.5 17.5', 'M 12 12 L 12 12', 'M 6.5 17.5 L 17.5 6.5'],
      },
    ],
  },
  'play-pause': {
    mode: 'fill',
    labels: ['Play', 'Pause'],
    glyphs: [
      {
        d: ['M 8 5 L 14 8.5 L 14 15.5 L 8 19 Z', 'M 14 8.5 L 20 12 L 20 12 L 14 15.5 Z'],
      },
      {
        d: ['M 8 5 L 11.5 5 L 11.5 19 L 8 19 Z', 'M 15 5 L 18.5 5 L 18.5 19 L 15 19 Z'],
      },
    ],
  },
  'plus-minus': {
    mode: 'stroke',
    labels: ['Add', 'Remove'],
    glyphs: [
      { rotate: 0, d: ['M 5 12 L 19 12', 'M 12 5 L 12 19'] },
      { rotate: 180, d: ['M 5 12 L 19 12', 'M 5 12 L 19 12'] },
    ],
  },
  'check-close': {
    mode: 'stroke',
    labels: ['Confirm', 'Cancel'],
    glyphs: [
      { d: ['M 5 12.5 L 10 17.5 L 19.5 7', 'M 12 12 L 12 12 L 12 12'] },
      { d: ['M 6.5 6.5 L 12 12 L 17.5 17.5', 'M 17.5 6.5 L 12 12 L 6.5 17.5'] },
    ],
  },
};

function isCollapsed(d: string): boolean {
  const nums = d.match(NUMBER);
  if (!nums || nums.length < 4) {
    return false;
  }
  return nums.every((n, i) => n === nums[i % 2]);
}

export function normalizeIconMorph(
  glyphs: ReadonlyArray<MorphGlyph>,
): ReadonlyArray<ReadonlyArray<IconMorphSlot>> {
  let slots = 0;
  for (const glyph of glyphs) {
    if (glyph.d.length > slots) {
      slots = glyph.d.length;
    }
  }
  return glyphs.map((glyph) =>
    globalThis.Array.from({ length: slots }, (_, i) => {
      const own = glyph.d[i];
      const sibling = glyphs.find((item) => item.d[i] !== undefined)?.d[i] ?? '';
      const d = own ?? sibling.replace(NUMBER, CENTER);
      return { key: i, d, visible: !isCollapsed(d) };
    }),
  );
}

export function toIconMorphIndex(value: number | boolean): number {
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return Math.trunc(value);
}

export function clampIconMorphIndex(raw: number, count: number): number {
  return count === 0 ? 0 : Math.min(Math.max(raw, 0), count - 1);
}

export function nextIconMorphIndex(raw: number, count: number): number {
  if (count === 0) {
    return 0;
  }
  const current = clampIconMorphIndex(raw, count);
  return (((current + 1) % count) + count) % count;
}

export function resolveIconMorph(props: {
  readonly preset?: IconMorphPreset | undefined;
  readonly glyphs?: ReadonlyArray<MorphGlyph> | undefined;
  readonly mode?: IconMorphMode | undefined;
  readonly labels?: ReadonlyArray<string> | undefined;
}) {
  const base = iconMorphPresets[props.preset ?? 'menu-close'];
  return {
    source: props.glyphs ?? base.glyphs,
    names: props.labels ?? base.labels,
    mode: props.mode ?? base.mode,
  };
}

const GlyphSchema = Schema.Struct({
  d: Schema.Array(Schema.String),
  rotate: Schema.optional(Schema.Number),
});

export const ixIconMorphMessage = UiSchema.TaggedEnum({
  ClickedToggle: {},
});

export const ixIconMorphEvents = UiSchema.TaggedEnum({
  ActiveChanged: { index: Schema.Number },
});

export const ixIconMorphSpec = {
  name: 'IxIconMorph',
  props: Schema.Struct({
    preset: Schema.optional(
      Schema.Literals(['menu-close', 'play-pause', 'plus-minus', 'check-close']),
    ),
    glyphs: Schema.optional(Schema.Array(GlyphSchema)),
    mode: Schema.optional(Schema.Literals(['stroke', 'fill'])),
    labels: Schema.optional(Schema.Array(Schema.String)),
    active: Schema.optional(Schema.Union([Schema.Number, Schema.Boolean])),
    defaultActive: Schema.optional(Schema.Union([Schema.Number, Schema.Boolean])),
    size: Schema.Number,
    strokeWidth: Schema.Number,
    showLabel: Schema.Boolean,
    semantics: Schema.Literals(['label', 'pressed', 'expanded']),
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    internal: Schema.Number,
  }),
  message: ixIconMorphMessage,
  events: ixIconMorphEvents,
} as const;

export type IxIconMorphProps = typeof ixIconMorphSpec.props.Type;
export type IxIconMorphModel = typeof ixIconMorphSpec.model.Type;
