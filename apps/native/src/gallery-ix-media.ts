import * as Native from '@effect/ui-native/Native';
import type { IxLogoMarqueeItemOption } from '@repo/design-system/ui/ix-logo-marquee-options';
import { button } from '@repo/design-system/ui/native/button';
import { ixBlurUpImage } from '@repo/design-system/ui/native/ix-blur-up-image';
import { ixLogoMarquee } from '@repo/design-system/ui/native/ix-logo-marquee';
import { ixSkeletonSwap } from '@repo/design-system/ui/native/ix-skeleton-swap';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const PLACEHOLDER =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='10'%3E%3Crect width='16' height='10' fill='%234f46e5'/%3E%3C/svg%3E";

const DUSK_IMAGE =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='250'%3E%3Crect width='400' height='250' fill='%231e1b4b'/%3E%3C/svg%3E";

const TEAL_IMAGE =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='250'%3E%3Crect width='400' height='250' fill='%230f172a'/%3E%3C/svg%3E";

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

const BlurUpMessage = UiSchema.TaggedEnum({
  ClickedReload: {},
  ClickedRemount: {},
});

const BlurUpImageDemo = Native.component({
  name: 'NativeGalleryIxBlurUpImage',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ version: Schema.Number, generation: Schema.Number }),
  message: BlurUpMessage,
}).make({
  init: () => ({ version: 1, generation: 0 }),
  update: {
    ClickedReload: ($) => $.evolve({ version: (n) => n + 1 }),
    ClickedRemount: ($) => $.evolve({ generation: (n) => n + 1 }),
  },
  view: (h, model) => {
    const captionStyle = { color: h.reads.theme.fgMuted, fontSize: 13, lineHeight: 18 };
    return h.view.style({ width: '100%', gap: 20 }).children(
      h.view.style({ gap: 8 }).children(
        h.text.style(captionStyle).children('With placeholder'),
        ixBlurUpImage(h, {
          key: `placeholder-${model.generation}-${model.version}`,
          src: `${DUSK_IMAGE}#v=${model.version}`,
          alt: 'Mountains at dusk',
          width: 400,
          height: 250,
          placeholder: PLACEHOLDER,
        }),
      ),
      h.view.style({ gap: 8 }).children(
        h.text.style(captionStyle).children('Color only'),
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
      h.view.style({ gap: 8 }).children(
        h.text.style(captionStyle).children('Failed to load'),
        ixBlurUpImage(h, {
          key: `error-${model.generation}`,
          src: BROKEN,
          alt: 'Broken image preview',
          width: 400,
          height: 250,
          radius: 6,
        }),
      ),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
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
    );
  },
});

const SkeletonMessage = UiSchema.TaggedEnum({ Toggled: {} });

const SkeletonSwapDemo = Native.component({
  name: 'NativeGalleryIxSkeletonSwap',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ ready: Schema.Boolean }),
  message: SkeletonMessage,
}).make({
  init: () => ({ ready: false }),
  update: {
    Toggled: ($) => $.evolve({ ready: (r) => !r }),
  },
  view: (h, model) =>
    h.view.style({ width: 360, maxWidth: '100%', gap: 16 }).children(
      ixSkeletonSwap(h, {
        key: 'unit',
        ready: model.ready,
        lines: 3,
        delay: 0,
        minVisible: 0,
        label: 'Unit summary',
        children: h.text
          .style({ color: h.reads.theme.fg, fontSize: 14, lineHeight: 21 })
          .children(
            'Two bedrooms, two baths, and a balcony that faces the courtyard. Hardwood floors run throughout.',
          ),
      }),
      button(h, {
        variant: 'outline',
        size: 'sm',
        label: model.ready ? 'Show skeleton' : 'Show content',
        onPress: SkeletonMessage.Toggled(),
      }),
    ),
});

const MarqueeMessage = UiSchema.TaggedEnum({
  SelectedItem: { label: Schema.String },
});

const LogoMarqueeDemo = Native.component({
  name: 'NativeGalleryIxLogoMarquee',
  reads: Theme.nativeThemeReads,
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
        ? h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
            h.view.style({
              width: 14,
              height: 14,
              borderRadius: 4,
              backgroundColor: h.reads.theme.accent,
            }),
            h.text
              .style({ color: h.reads.theme.fgMuted, fontSize: 13, fontWeight: '500' })
              .children(item.label),
          )
        : null;
    return h.view.style({ width: '100%', gap: 20 }).children(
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
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 13, lineHeight: 18 })
        .children(`Selected: ${model.picked}`),
    );
  },
});

const LoopMessage = UiSchema.TaggedEnum({
  Started: {},
  ToggledPause: {},
});

const LogoMarqueeLoopDemo = Native.component({
  name: 'NativeGalleryIxLogoMarqueeLoop',
  reads: Theme.nativeThemeReads,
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
      ? h.view.style({ width: '100%', gap: 20 }).children(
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
          button(h, {
            variant: 'outline',
            size: 'sm',
            label: model.paused ? 'Resume' : 'Pause',
            onPress: LoopMessage.ToggledPause(),
          }),
        )
      : button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Start',
          onPress: LoopMessage.Started(),
        }),
});

export function galleryIxMedia<M>(h: ThemedH<M>) {
  return {
    'ix-blur-up-image': () => BlurUpImageDemo(h, { key: 'gallery-ix-blur-up-image' }),
    'ix-skeleton-swap': () => SkeletonSwapDemo(h, { key: 'gallery-ix-skeleton-swap' }),
    'ix-logo-marquee': () => LogoMarqueeDemo(h, { key: 'gallery-ix-logo-marquee' }),
    'ix-logo-marquee-loop': () => LogoMarqueeLoopDemo(h, { key: 'gallery-ix-logo-marquee-loop' }),
  };
}
