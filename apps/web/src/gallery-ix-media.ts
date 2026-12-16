import type { IxLogoMarqueeItemOption } from '@repo/design-system/ui/ix-logo-marquee-options';
import { color, space, text } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { ixBlurUpImage } from '@repo/design-system/ui/web/ix-blur-up-image';
import { ixLogoMarquee } from '@repo/design-system/ui/web/ix-logo-marquee';
import { ixSkeletonSwap } from '@repo/design-system/ui/web/ix-skeleton-swap';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const PLACEHOLDER =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='10'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%234f46e5'/%3E%3Cstop offset='1' stop-color='%23ec4899'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='16' height='10' fill='url(%23g)'/%3E%3C/svg%3E";

const DUSK_IMAGE =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='250'%3E%3Cdefs%3E%3ClinearGradient id='sky' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='%231e1b4b'/%3E%3Cstop offset='1' stop-color='%23ec4899'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='400' height='250' fill='url(%23sky)'/%3E%3Cpath d='M0 200 L120 110 L220 175 L310 95 L400 180 L400 250 L0 250 Z' fill='%230d0e11'/%3E%3C/svg%3E";

const TEAL_IMAGE =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='250'%3E%3Crect width='400' height='250' fill='%230f172a'/%3E%3Ccircle cx='130' cy='125' r='68' fill='%2314b8a6' fill-opacity='0.75'/%3E%3Ccircle cx='255' cy='125' r='56' fill='%2338bdf8' fill-opacity='0.65'/%3E%3C/svg%3E";

const BROKEN = 'data:image/png;base64,AAAA';

const customers: ReadonlyArray<IxLogoMarqueeItemOption> = [
  { id: 'northwind', label: 'Northwind' },
  { id: 'acme', label: 'Acme' },
  { id: 'globex', label: 'Globex' },
  { id: 'initech', label: 'Initech' },
  { id: 'umbrella', label: 'Umbrella' },
  { id: 'hooli', label: 'Hooli' },
  { id: 'stark', label: 'Stark' },
  { id: 'wayne', label: 'Wayne' },
  { id: 'wonka', label: 'Wonka' },
];

const press: ReadonlyArray<IxLogoMarqueeItemOption> = [
  { id: 'daily', label: 'The Daily', href: '#daily' },
  { id: 'weekly', label: 'Weekly Review', href: '#weekly' },
  { id: 'monthly', label: 'Monthly', href: '#monthly' },
  { id: 'tribune', label: 'Tribune', href: '#tribune' },
];

const layout = stylex.create({
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: '100%',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: space[6],
    width: '100%',
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
  },
  caption: {
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: space[5],
    margin: 0,
  },
  actions: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  skeletonWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    width: 'calc(var(--spacing) * 90)',
    maxWidth: '100%',
  },
  bodyText: {
    color: color.fg,
    fontSize: text.caption,
    lineHeight: 'calc(var(--spacing) * 5.25)',
    margin: 0,
  },
  markRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
  },
  markBadge: {
    display: 'inline-block',
    width: 'calc(var(--spacing) * 3.5)',
    height: 'calc(var(--spacing) * 3.5)',
    borderRadius: space[1],
    backgroundColor: color.accent,
  },
});

const BlurUpMessage = UiSchema.TaggedEnum({
  ClickedReload: {},
  ClickedRemount: {},
});

const BlurUpImageDemo = Html.component({
  name: 'GalleryIxBlurUpImage',
  model: Schema.Struct({ version: Schema.Number, generation: Schema.Number }),
  message: BlurUpMessage,
}).make({
  init: () => ({ version: 1, generation: 0 }),
  update: {
    ClickedReload: ($) => $.evolve({ version: (n) => n + 1 }),
    ClickedRemount: ($) => $.evolve({ generation: (n) => n + 1 }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
      h.div.class(stylex.props(layout.grid).className).children(
        h.div.class(stylex.props(layout.card).className).children(
          h.p.class(stylex.props(layout.caption).className).children('With placeholder'),
          ixBlurUpImage(h, {
            key: `placeholder-${model.generation}-${model.version}`,
            src: `${DUSK_IMAGE}#v=${model.version}`,
            alt: 'Mountains at dusk',
            width: 400,
            height: 250,
            placeholder: PLACEHOLDER,
          }),
        ),
        h.div.class(stylex.props(layout.card).className).children(
          h.p.class(stylex.props(layout.caption).className).children('Color only'),
          ixBlurUpImage(h, {
            key: `color-${model.generation}`,
            src: TEAL_IMAGE,
            alt: 'Teal shapes',
            width: 400,
            height: 250,
            color: '#334155',
            radius: 14,
          }),
        ),
        h.div.class(stylex.props(layout.card).className).children(
          h.p.class(stylex.props(layout.caption).className).children('Failed to load'),
          ixBlurUpImage(h, {
            key: `error-${model.generation}`,
            src: BROKEN,
            alt: 'Broken image preview',
            width: 400,
            height: 250,
            radius: 6,
          }),
        ),
      ),
      h.div.class(stylex.props(layout.actions).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reload first image',
          onPress: BlurUpMessage.ClickedReload(),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Remount all',
          onPress: BlurUpMessage.ClickedRemount(),
        }),
      ),
    ),
});

const SkeletonMessage = UiSchema.TaggedEnum({ Toggled: {} });

const SkeletonSwapDemo = Html.component({
  name: 'GalleryIxSkeletonSwap',
  model: Schema.Struct({ ready: Schema.Boolean }),
  message: SkeletonMessage,
}).make({
  init: () => ({ ready: false }),
  update: {
    Toggled: ($) => $.evolve({ ready: (r) => !r }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.skeletonWrap).className).children(
      ixSkeletonSwap(h, {
        key: 'unit',
        ready: model.ready,
        lines: 3,
        delay: 0,
        minVisible: 0,
        label: 'Unit summary',
        children: h.p
          .class(stylex.props(layout.bodyText).className)
          .children(
            'Two bedrooms, two baths, and a balcony that faces the courtyard. Hardwood floors run throughout.',
          ),
      }),
      h.div.class(stylex.props(layout.actions).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: model.ready ? 'Show skeleton' : 'Show content',
          onPress: SkeletonMessage.Toggled(),
        }),
      ),
    ),
});

const MarqueeMessage = UiSchema.TaggedEnum({
  SelectedItem: { label: Schema.String },
});

const LogoMarqueeDemo = Html.component({
  name: 'GalleryIxLogoMarquee',
  model: Schema.Struct({ picked: Schema.String }),
  message: MarqueeMessage,
}).make({
  init: () => ({ picked: 'none' }),
  update: {
    SelectedItem: ($, { label }) => $.evolve({ picked: label }),
  },
  view: (h, model) => {
    const mark = (item: IxLogoMarqueeItemOption) =>
      item.id === 'umbrella' || item.id === 'stark'
        ? h.span
            .class(stylex.props(layout.markRow).className)
            .children(h.span.class(stylex.props(layout.markBadge).className), item.label)
        : null;
    return h.div.class(stylex.props(layout.stack).className).children(
      ixLogoMarquee(h, {
        key: 'customers',
        items: customers,
        mark,
        paused: true,
        label: 'Customers',
        onSelect: (item) => MarqueeMessage.SelectedItem({ label: item.label }),
      }),
      ixLogoMarquee(h, {
        key: 'press',
        items: press,
        paused: true,
        direction: 'right',
        gap: 24,
        label: 'Press',
      }),
      h.p.class(stylex.props(layout.caption).className).children(`Selected: ${model.picked}`),
    );
  },
});

const LoopMessage = UiSchema.TaggedEnum({
  Started: {},
  ToggledPause: {},
});

const LogoMarqueeLoopDemo = Html.component({
  name: 'GalleryIxLogoMarqueeLoop',
  model: Schema.Struct({ started: Schema.Boolean, paused: Schema.Boolean }),
  message: LoopMessage,
}).make({
  init: () => ({ started: false, paused: false }),
  update: {
    Started: ($) => $.evolve({ started: true }),
    ToggledPause: ($) => $.evolve({ paused: (p) => !p }),
  },
  view: (h, model) =>
    model.started
      ? h.div.class(stylex.props(layout.stack).className).children(
          ixLogoMarquee(h, {
            key: 'customers-loop',
            items: customers,
            speed: 11,
            paused: model.paused,
            label: 'Customers',
          }),
          ixLogoMarquee(h, {
            key: 'press-loop',
            items: press,
            direction: 'right',
            gap: 24,
            speed: 11,
            paused: model.paused,
            label: 'Press',
          }),
          h.div.class(stylex.props(layout.actions).className).children(
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: model.paused ? 'Resume' : 'Pause',
              onPress: LoopMessage.ToggledPause(),
            }),
          ),
        )
      : button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Start',
          onPress: LoopMessage.Started(),
        }),
});

export function galleryIxMedia<M>(h: Html.H<M>) {
  return {
    'ix-blur-up-image': () => BlurUpImageDemo(h, { key: 'gallery-ix-blur-up-image' }),
    'ix-skeleton-swap': () => SkeletonSwapDemo(h, { key: 'gallery-ix-skeleton-swap' }),
    'ix-logo-marquee': () => LogoMarqueeDemo(h, { key: 'gallery-ix-logo-marquee' }),
    'ix-logo-marquee-loop': () => LogoMarqueeLoopDemo(h, { key: 'gallery-ix-logo-marquee-loop' }),
  };
}
