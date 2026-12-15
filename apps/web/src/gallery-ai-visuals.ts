import type { LivelinePoint } from '@repo/design-system/ui/liveline-options';
import * as OrbsOptions from '@repo/design-system/ui/orbs-options';
import {
  color,
  font,
  leading,
  radius,
  size,
  space,
  text,
} from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { cursor } from '@repo/design-system/ui/web/cursor';
import { liveline } from '@repo/design-system/ui/web/liveline';
import * as Orbs from '@repo/design-system/ui/web/orbs';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: space[5] },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space[4],
  },
  controls: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space[2],
  },
  familyLabel: {
    width: space[16],
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.fgMuted,
  },
  cursorCol: { display: 'flex', flexDirection: 'column', gap: space[5], maxWidth: '26rem' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: space[4],
  },
  cell: { display: 'flex', flexDirection: 'column', gap: space[1] },
  caption: {
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.fgMuted,
  },
  chartFrame: {
    height: '12rem',
    padding: space[2],
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
});

const FAMILIES = [
  ['Lattice', OrbsOptions.LATTICE_VARIANTS],
  ['Lens', OrbsOptions.LENS_VARIANTS],
  ['Ring', OrbsOptions.RING_VARIANTS],
  ['Helix', OrbsOptions.HELIX_VARIANTS],
  ['Morph', OrbsOptions.MORPH_VARIANTS],
] as const;

const PICK_VARIANTS = ['S4', 'B2', 'C3', 'G3', 'M5'] as const;
const PickVariantSchema = Schema.Literals(PICK_VARIANTS);

const OrbsMessage = UiSchema.TaggedEnum({
  TogglePill: {},
  SelectVariant: { variant: PickVariantSchema },
});

const OrbsDemo = Html.component({
  name: 'GalleryOrbsDemo',
  model: Schema.Struct({ pill: Schema.Boolean, active: PickVariantSchema }),
  message: OrbsMessage,
}).make({
  init: () => ({ pill: true, active: 'B2' as const }),
  update: {
    TogglePill: ($) => $.evolve({ pill: !$.model.pill }),
    SelectVariant: ($, { variant }) => $.evolve({ active: variant }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          label: model.pill ? 'Hide pill' : 'Show pill',
          variant: 'outline',
          size: 'sm',
          onPress: OrbsMessage.TogglePill(),
        }).attr('aria-pressed', model.pill ? 'true' : 'false'),
        PICK_VARIANTS.map((variant) =>
          button(h, {
            label: variant,
            variant: model.active === variant ? 'secondary' : 'ghost',
            size: 'sm',
            onPress: OrbsMessage.SelectVariant({ variant }),
          })
            .key(`pick-${variant}`)
            .attr('aria-pressed', model.active === variant ? 'true' : 'false'),
        ),
        Orbs.orb(h, {
          key: 'active-preview',
          variant: model.active,
          label: model.active === 'B2' ? 'Searching the web…' : undefined,
          pill: model.pill,
        }),
      ),
      FAMILIES.map(([name, variants]) =>
        h.div
          .key(name)
          .class(stylex.props(layout.row).className)
          .children(
            h.span.class(stylex.props(layout.familyLabel).className).children(name),
            variants.map((variant) => Orbs.orb(h, { key: variant, variant, size: 28 })),
          ),
      ),
      h.div
        .key('sizes')
        .class(stylex.props(layout.row).className)
        .children(
          h.span.class(stylex.props(layout.familyLabel).className).children('Sizes'),
          Orbs.orb(h, { key: 'sz-s4', variant: 'S4' }),
          Orbs.orb(h, { key: 'sz-b4', variant: 'B4', size: 40 }),
          Orbs.orb(h, { key: 'sz-c3', variant: 'C3', size: 56 }),
        ),
      h.div
        .key('pills')
        .class(stylex.props(layout.row).className)
        .children(
          h.span.class(stylex.props(layout.familyLabel).className).children('Pills'),
          Orbs.orb(h, { key: 'pill-b2', variant: 'B2', label: 'Searching the web…', pill: true }),
          Orbs.orb(h, { key: 'pill-g3', variant: 'G3', pill: true }),
          Orbs.orb(h, { key: 'pill-m5', variant: 'M5', pill: true }),
        ),
    ),
});

function cursorDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.cursorCol).className).children(
    cursor(h, {
      key: 'agent',
      text: 'Ship it today!',
      label: 'Agent',
      variant: 'default',
      speed: 10,
      delay: 0,
    }),
    cursor(h, {
      key: 'designer',
      text: 'Looks good to me',
      label: 'Designer',
      color: '#f97316',
      variant: 'block',
      speed: 10,
      delay: 0,
    }),
    cursor(h, {
      key: 'reviewer',
      text: 'Verified reduced motion',
      label: 'Reviewer',
      color: '#34d399',
      variant: 'underline',
      speed: 0,
      delay: 0,
      reducedMotion: true,
    }),
  );
}

const BASE_SEC = 1_740_000_000;
const makePoints = (count: number, fn: (i: number) => number): ReadonlyArray<LivelinePoint> =>
  globalThis.Array.from({ length: count }, (_, k) => ({
    time: BASE_SEC - (count - 1 - k),
    value: fn(k),
  }));

const RISING = makePoints(
  60,
  (i) => 100 + 8 * Math.sin(i * 0.35) + 3 * Math.sin(i * 1.7) + i * 0.15,
);
const FALLING = makePoints(60, (i) => -3 - i * 0.07 + 0.5 * Math.sin(i * 0.5));

const LivelineStatesMessage = UiSchema.TaggedEnum({
  ToggleLoading: {},
  ToggleEmpty: {},
});

const LivelineStatesDemo = Html.component({
  name: 'GalleryLivelineStatesDemo',
  model: Schema.Struct({ loading: Schema.Boolean, empty: Schema.Boolean }),
  message: LivelineStatesMessage,
}).make({
  init: () => ({ loading: false, empty: false }),
  update: {
    ToggleLoading: ($) => $.evolve({ loading: !$.model.loading }),
    ToggleEmpty: ($) => $.evolve({ empty: !$.model.empty }),
  },
  view: (h, model) => {
    const cell = (caption: string, chart: View.Content<typeof LivelineStatesMessage.Type>) =>
      h.div
        .key(caption)
        .class(stylex.props(layout.cell).className)
        .children(
          h.span.class(stylex.props(layout.caption).className).children(caption),
          h.div.class(stylex.props(layout.chartFrame).className).children(chart),
        );
    const risingLast = RISING.at(-1)?.value ?? 100;
    const fallingLast = FALLING.at(-1)?.value ?? -5;
    return h.div.class(stylex.props(layout.stack).className).children(
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          label: 'Toggle loading',
          variant: model.loading ? 'secondary' : 'outline',
          size: 'sm',
          onPress: LivelineStatesMessage.ToggleLoading(),
        }).attr('aria-pressed', model.loading ? 'true' : 'false'),
        button(h, {
          label: 'Toggle empty',
          variant: model.empty ? 'secondary' : 'outline',
          size: 'sm',
          onPress: LivelineStatesMessage.ToggleEmpty(),
        }).attr('aria-pressed', model.empty ? 'true' : 'false'),
      ),
      h.div.class(stylex.props(layout.grid).className).children(
        cell(
          'showValue',
          liveline(h, {
            key: 'll-show-value',
            data: RISING,
            value: risingLast,
            showValue: true,
            label: 'showValue chart',
            formatValue: (v) => `$${v.toFixed(2)}`,
          }),
        ),
        cell(
          'valueMomentumColor',
          liveline(h, {
            key: 'll-value-momentum',
            data: FALLING,
            value: fallingLast,
            color: '#8b5cf6',
            showValue: true,
            valueMomentumColor: true,
            badge: false,
            grid: false,
            label: 'valueMomentumColor chart',
            formatValue: (v) => `${v.toFixed(1)}%`,
          }),
        ),
        cell(
          'referenceLine',
          liveline(h, {
            key: 'll-reference',
            data: RISING,
            value: risingLast,
            color: '#f97316',
            fill: false,
            label: 'referenceLine chart',
            referenceLine: { value: 104, label: 'Target' },
          }),
        ),
        cell(
          'loading',
          liveline(h, {
            key: 'll-loading',
            data: [],
            value: 0,
            loading: true,
            label: 'loading chart',
          }),
        ),
        cell(
          'empty',
          liveline(h, {
            key: 'll-empty',
            data: [],
            value: 0,
            emptyText: 'No readings yet',
            label: 'empty chart',
          }),
        ),
        cell(
          'toggled',
          liveline(h, {
            key: 'll-toggled',
            data: model.empty ? [] : RISING,
            value: model.empty ? 0 : risingLast,
            color: '#10b981',
            loading: model.loading,
            emptyText: 'No readings yet',
            label: 'toggled chart',
            referenceLine: { value: 100 },
          }),
        ),
      ),
    );
  },
});

export function galleryAiVisuals<M>(h: Html.H<M>) {
  return {
    orbs: () => OrbsDemo(h, { key: 'gallery-orbs' }),
    cursor: () => cursorDemo(h),
    'liveline-states': () => LivelineStatesDemo(h, { key: 'gallery-liveline-states' }),
  };
}
