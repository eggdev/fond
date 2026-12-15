import type { IxLightboxItem } from '@repo/design-system/ui/ix-lightbox-options';
import { color, space, text } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { input } from '@repo/design-system/ui/web/input';
import { ixDrawer } from '@repo/design-system/ui/web/ix-drawer';
import { ixLightbox } from '@repo/design-system/ui/web/ix-lightbox';
import { ixModal } from '@repo/design-system/ui/web/ix-modal';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: space[3] },
  row: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  stack: { display: 'flex', flexDirection: 'column', gap: space[2] },
  field: { display: 'flex', flexDirection: 'column', gap: space[1] },
  muted: { fontSize: text.caption, color: color.fgMuted },
});

const clauses = globalThis.Array.from(
  { length: 14 },
  (_, index) =>
    `Clause ${index + 1}: residents agree to the community guidelines for unit ${300 + index}.`,
).join(' ');

const lightboxItems: ReadonlyArray<IxLightboxItem> = [
  {
    src: '/ix-blur-a.svg',
    alt: 'Gradient poster',
    caption: 'Gradient poster, 800 by 500',
    width: 800,
    height: 500,
  },
  {
    src: '/ix-blur-b.svg',
    alt: 'Nocturne study',
    caption: 'Nocturne study, 800 by 500',
    width: 800,
    height: 500,
  },
  {
    src: '/ix-blur-c.svg',
    alt: 'Horizon grid',
    caption: 'Horizon grid, 800 by 500',
    width: 800,
    height: 500,
  },
];

const ModalDemoMessage = UiSchema.TaggedEnum({
  TourChanged: { open: Schema.Boolean },
  TermsChanged: { open: Schema.Boolean },
});

const IxModalDemo = Html.component({
  name: 'WebIxModalDemo',
  model: Schema.Struct({ tour: Schema.Boolean, terms: Schema.Boolean }),
  message: ModalDemoMessage,
}).make({
  init: () => ({ tour: false, terms: false }),
  update: {
    TourChanged: ($, { open }) => $.evolve({ tour: open }),
    TermsChanged: ($, { open }) => $.evolve({ terms: open }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.column).className).children(
      h.div.class(stylex.props(layout.row).className).children(
        button(h, {
          label: 'Book a tour',
          variant: 'outline',
          size: 'sm',
          onPress: ModalDemoMessage.TourChanged({ open: true }),
        }),
        button(h, {
          label: 'Read terms',
          variant: 'outline',
          size: 'sm',
          onPress: ModalDemoMessage.TermsChanged({ open: true }),
        }),
        h.span
          .class(stylex.props(layout.muted).className)
          .children(
            `tour ${model.tour ? 'open' : 'closed'}, terms ${model.terms ? 'open' : 'closed'}`,
          ),
      ),
      h.p
        .class(stylex.props(layout.muted).className)
        .children(
          'A modal traps focus, locks scroll and mutes the page behind it. Escape or a click on the scrim closes it.',
        ),
      ixModal(h, {
        key: 'tour',
        open: model.tour,
        onClose: () => ModalDemoMessage.TourChanged({ open: false }),
        title: 'Book a tour',
        description: 'Pick a time and we will confirm by email.',
        initialFocus: 'input',
        footer: h.div.class(stylex.props(layout.row).className).children(
          button(h, {
            label: 'Cancel',
            variant: 'outline',
            size: 'sm',
            onPress: ModalDemoMessage.TourChanged({ open: false }),
          }),
          button(h, {
            label: 'Confirm',
            variant: 'primary',
            size: 'sm',
            onPress: ModalDemoMessage.TourChanged({ open: false }),
          }),
        ),
        children: h.label
          .class(stylex.props(layout.field).className)
          .children(
            h.span.class(stylex.props(layout.muted).className).children('Name'),
            input(h, { size: 'sm' }).attr('placeholder', 'Your name'),
          ),
      }),
      ixModal(h, {
        key: 'terms',
        open: model.terms,
        onClose: () => ModalDemoMessage.TermsChanged({ open: false }),
        title: 'Community terms',
        showClose: false,
        closeOnBackdrop: false,
        maxWidth: 380,
        maxHeight: '320px',
        footer: button(h, {
          label: 'Got it',
          variant: 'outline',
          size: 'sm',
          onPress: ModalDemoMessage.TermsChanged({ open: false }),
        }),
        children: h.p.children(clauses),
      }),
    ),
});

const DrawerDemoMessage = UiSchema.TaggedEnum({
  FiltersChanged: { open: Schema.Boolean },
  MenuChanged: { open: Schema.Boolean },
});

const IxDrawerDemo = Html.component({
  name: 'WebIxDrawerDemo',
  model: Schema.Struct({ filters: Schema.Boolean, menu: Schema.Boolean }),
  message: DrawerDemoMessage,
}).make({
  init: () => ({ filters: false, menu: false }),
  update: {
    FiltersChanged: ($, { open }) => $.evolve({ filters: open }),
    MenuChanged: ($, { open }) => $.evolve({ menu: open }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.column).className).children(
      h.div.class(stylex.props(layout.row).className).children(
        button(h, {
          label: 'Open filters',
          variant: 'outline',
          size: 'sm',
          onPress: DrawerDemoMessage.FiltersChanged({ open: true }),
        }),
        button(h, {
          label: 'Open menu',
          variant: 'outline',
          size: 'sm',
          onPress: DrawerDemoMessage.MenuChanged({ open: true }),
        }),
        h.span
          .class(stylex.props(layout.muted).className)
          .children(
            `filters ${model.filters ? 'open' : 'closed'}, menu ${model.menu ? 'open' : 'closed'}`,
          ),
      ),
      h.p
        .class(stylex.props(layout.muted).className)
        .children(
          'The page behind a drawer goes inert while it is open. Press Escape or drag the header toward the edge to close it.',
        ),
      ixDrawer(h, {
        key: 'filters',
        open: model.filters,
        onOpenChange: (open) => DrawerDemoMessage.FiltersChanged({ open }),
        title: 'Filters',
        description: 'Narrow the listings',
        footer: button(h, {
          label: 'Apply',
          variant: 'outline',
          size: 'sm',
          onPress: DrawerDemoMessage.FiltersChanged({ open: false }),
        }),
        children: h.div
          .class(stylex.props(layout.stack).className)
          .children(
            button(h, { label: 'Studio', variant: 'outline', size: 'sm' }),
            button(h, { label: 'One bedroom', variant: 'outline', size: 'sm' }),
            button(h, { label: 'Two bedroom', variant: 'outline', size: 'sm' }),
            h.p
              .class(stylex.props(layout.muted).className)
              .children('Pet friendly, covered parking and in-unit laundry are on by default.'),
          ),
      }),
      ixDrawer(h, {
        key: 'menu',
        open: model.menu,
        onOpenChange: (open) => DrawerDemoMessage.MenuChanged({ open }),
        side: 'left',
        width: 280,
        title: 'Menu',
        closeLabel: 'Close menu',
        children: h.p
          .class(stylex.props(layout.muted).className)
          .children('Tours, applications, payments and maintenance requests.'),
      }),
    ),
});

const LightboxDemoMessage = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  IndexChanged: { index: Schema.Number },
});

const IxLightboxDemo = Html.component({
  name: 'WebIxLightboxDemo',
  model: Schema.Struct({ open: Schema.Boolean, index: Schema.Number }),
  message: LightboxDemoMessage,
}).make({
  init: () => ({ open: false, index: 0 }),
  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    IndexChanged: ($, { index }) => $.evolve({ index }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.column).className).children(
      h.div.class(stylex.props(layout.row).className).children(
        button(h, {
          label: 'Open image',
          variant: 'outline',
          size: 'sm',
          onPress: LightboxDemoMessage.Opened(),
        }),
        h.span
          .class(stylex.props(layout.muted).className)
          .children(model.open ? `viewer open (${model.index + 1}/3)` : 'viewer closed'),
      ),
      ixLightbox(h, {
        key: 'poster',
        open: model.open,
        onClose: () => LightboxDemoMessage.Closed(),
        items: lightboxItems,
        index: model.index,
        onIndexChange: (index) => LightboxDemoMessage.IndexChanged({ index }),
        origin: '#lightbox-origin',
      }),
    ),
});

export function galleryIxOverlays<M>(h: Html.H<M>) {
  return {
    'ix-modal': () => IxModalDemo(h, {}),
    'ix-drawer': () => IxDrawerDemo(h, {}),
    'ix-lightbox': () => IxLightboxDemo(h, {}),
  };
}
