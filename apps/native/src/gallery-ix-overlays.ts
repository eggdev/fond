import * as Native from '@effect/ui-native/Native';
import type { IxLightboxItem } from '@repo/design-system/ui/ix-lightbox-options';
import { button } from '@repo/design-system/ui/native/button';
import { input } from '@repo/design-system/ui/native/input';
import { ixDrawer } from '@repo/design-system/ui/native/ix-drawer';
import { ixLightbox } from '@repo/design-system/ui/native/ix-lightbox';
import { ixModal } from '@repo/design-system/ui/native/ix-modal';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const clauses = globalThis.Array.from(
  { length: 6 },
  (_, index) =>
    `Clause ${index + 1}: residents agree to the community guidelines for unit ${300 + index}.`,
).join(' ');

const lightboxItems: ReadonlyArray<IxLightboxItem> = [
  {
    src: '/ix-blur-a.svg',
    alt: 'Gradient poster',
    caption: 'Gradient poster, 800 by 500',
    width: 320,
    height: 200,
  },
  {
    src: '/ix-blur-b.svg',
    alt: 'Nocturne study',
    caption: 'Nocturne study, 800 by 500',
    width: 320,
    height: 200,
  },
  {
    src: '/ix-blur-c.svg',
    alt: 'Horizon grid',
    caption: 'Horizon grid, 800 by 500',
    width: 320,
    height: 200,
  },
];

const ModalDemoMessage = UiSchema.TaggedEnum({
  TourChanged: { open: Schema.Boolean },
  TermsChanged: { open: Schema.Boolean },
});

const IxModalDemo = Native.component({
  name: 'NativeIxModalDemo',
  model: Schema.Struct({ tour: Schema.Boolean, terms: Schema.Boolean }),
  message: ModalDemoMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ tour: false, terms: false }),
  update: {
    TourChanged: ($, { open }) => $.evolve({ tour: open }),
    TermsChanged: ($, { open }) => $.evolve({ terms: open }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 12 }).children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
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
      ),
      text(h)
        .style({ color: h.reads.theme.fgMuted })
        .children(
          `tour ${model.tour ? 'open' : 'closed'}, terms ${model.terms ? 'open' : 'closed'}`,
        ),
      ixModal(h, {
        key: 'tour',
        open: model.tour,
        onClose: () => ModalDemoMessage.TourChanged({ open: false }),
        title: 'Book a tour',
        description: 'Pick a time and we will confirm by email.',
        footer: h.view.style({ flexDirection: 'row', gap: 8 }).children(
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
        children: h.view
          .style({ flexDirection: 'column', gap: 4 })
          .children(
            text(h).style({ color: h.reads.theme.fgMuted }).children('Name'),
            input(h, { size: 'sm' }).prop('placeholder', 'Your name'),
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
        maxHeight: 320,
        footer: button(h, {
          label: 'Got it',
          variant: 'outline',
          size: 'sm',
          onPress: ModalDemoMessage.TermsChanged({ open: false }),
        }),
        children: text(h).children(clauses),
      }),
    ),
});

const DrawerDemoMessage = UiSchema.TaggedEnum({
  FiltersChanged: { open: Schema.Boolean },
  MenuChanged: { open: Schema.Boolean },
});

const IxDrawerDemo = Native.component({
  name: 'NativeIxDrawerDemo',
  model: Schema.Struct({ filters: Schema.Boolean, menu: Schema.Boolean }),
  message: DrawerDemoMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ filters: false, menu: false }),
  update: {
    FiltersChanged: ($, { open }) => $.evolve({ filters: open }),
    MenuChanged: ($, { open }) => $.evolve({ menu: open }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 12 }).children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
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
      ),
      text(h)
        .style({ color: h.reads.theme.fgMuted })
        .children(
          `filters ${model.filters ? 'open' : 'closed'}, menu ${model.menu ? 'open' : 'closed'}`,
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
        children: h.view
          .style({ flexDirection: 'column', gap: 8 })
          .children(
            button(h, { label: 'Studio', variant: 'outline', size: 'sm' }),
            button(h, { label: 'One bedroom', variant: 'outline', size: 'sm' }),
            button(h, { label: 'Two bedroom', variant: 'outline', size: 'sm' }),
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
        children: text(h)
          .style({ color: h.reads.theme.fgMuted })
          .children('Tours, applications, payments and maintenance requests.'),
      }),
    ),
});

const LightboxDemoMessage = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  IndexChanged: { index: Schema.Number },
});

const IxLightboxDemo = Native.component({
  name: 'NativeIxLightboxDemo',
  model: Schema.Struct({ open: Schema.Boolean, index: Schema.Number }),
  message: LightboxDemoMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ open: false, index: 0 }),
  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    IndexChanged: ($, { index }) => $.evolve({ index }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 12 }).children(
      button(h, {
        label: 'Open image',
        variant: 'outline',
        size: 'sm',
        onPress: LightboxDemoMessage.Opened(),
      }),
      text(h)
        .style({ color: h.reads.theme.fgMuted })
        .children(model.open ? `viewer open (${model.index + 1}/3)` : 'viewer closed'),
      ixLightbox(h, {
        key: 'poster',
        open: model.open,
        onClose: () => LightboxDemoMessage.Closed(),
        items: lightboxItems,
        index: model.index,
        onIndexChange: (index) => LightboxDemoMessage.IndexChanged({ index }),
      }),
    ),
});

export function galleryIxOverlays<M>(h: ThemedH<M>) {
  return {
    'ix-modal': () => IxModalDemo(h, {}),
    'ix-drawer': () => IxDrawerDemo(h, {}),
    'ix-lightbox': () => IxLightboxDemo(h, {}),
  };
}
