import * as Native from '@effect/ui-native/Native';
import * as IxCollapsibleBannerState from '@repo/design-system/ui/ix-collapsible-banner-state';
import { button } from '@repo/design-system/ui/native/button';
import { ixAccordion } from '@repo/design-system/ui/native/ix-accordion';
import { ixCollapsibleBanner } from '@repo/design-system/ui/native/ix-collapsible-banner';
import { ixShowMore } from '@repo/design-system/ui/native/ix-show-more';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { accordionItems, copy } from '@/src/gallery-copy';

const faq = [
  {
    id: 'deposit',
    title: 'How is the security deposit handled?',
    content:
      'Deposits are held in a separate account and returned within 30 days of move-out, less documented damages.',
  },
  {
    id: 'pets',
    title: 'Are pets allowed?',
    meta: '2 max',
    content: 'Cats and dogs under 50 lbs are welcome with a one-time pet fee and monthly pet rent.',
  },
  {
    id: 'parking',
    title: 'Where can residents park?',
    meta: 'Level 2',
    content:
      'Covered parking is available on levels 1 through 3, with guest spaces near the main entrance.',
  },
  {
    id: 'tour',
    title: 'Can I schedule a tour?',
    content:
      'Tours run daily from 10am to 5pm. Self-guided tours are available with a short registration.',
  },
] as const;

const longSpec = globalThis.Array.from(
  { length: 12 },
  (_, index) => `Line ${index + 1}: inspection note for unit ${200 + index}.`,
).join(' ');

const specs = [
  {
    id: 'a',
    title: 'Amenities',
    content: 'Pool, fitness center, study lounges, and a rooftop terrace.',
  },
  { id: 'b', title: 'Fees', meta: 'Updated', content: longSpec },
  {
    id: 'c',
    title: 'Utilities',
    content: 'Water, trash, and high-speed internet are included in rent.',
  },
] as const;

const BannerDemoMessage = UiSchema.TaggedEnum({
  Restored: {},
  StateChanged: { state: IxCollapsibleBannerState.ixBannerStateSchema },
});

const NativeBannerDemo = Native.component({
  name: 'NativeGalleryIxCollapsibleBannerDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ state: IxCollapsibleBannerState.ixBannerStateSchema }),
  message: BannerDemoMessage,
}).make({
  init: () => ({ state: 'open' as const }),
  update: {
    Restored: ($) => $.evolve({ state: 'open' as const }),
    StateChanged: ($, { state }) => $.evolve({ state }),
  },
  view: (h, model) =>
    h.view.style({ gap: 16 }).children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Restore',
          onPress: BannerDemoMessage.Restored(),
        }),
        h.text.style({ color: h.reads.theme.fgMuted }).children(`state ${model.state}`),
      ),
      ixCollapsibleBanner(h, {
        key: 'maintenance',
        title: copy(h, 'Scheduled maintenance on Friday'),
        description: copy(
          h,
          'Water service to the east building pauses from 9am to noon. Plan around it for showers and laundry.',
        ),
        action: button(h, { variant: 'outline', size: 'sm', label: 'View schedule' }),
        state: model.state,
        onStateChange: (state) => BannerDemoMessage.StateChanged({ state }),
      }),
      ixCollapsibleBanner(h, {
        key: 'parking',
        title: copy(h, 'New guest parking policy'),
        description: copy(h, 'Guest passes are now issued at the front desk and last 24 hours.'),
        defaultState: 'folded',
      }),
      ixCollapsibleBanner(h, {
        key: 'quiet',
        title: copy(h, 'Quiet hours start at 10pm'),
        dismissible: false,
      }),
    ),
});

const sectionParagraph = (section: number) =>
  `Section ${section}: the amenity deck is open from sunrise until ten at night, with shaded seating, a grilling area, and clear signage for quiet hours. Residents can reserve the lounge for gatherings through the front desk, and the fitness room is available around the clock with a key fob. Packages are held at the leasing office and can be collected during business hours.`;

export function galleryIxDisclosure<M>(h: ThemedH<M>) {
  return {
    'ix-accordion': () =>
      h.view.style({ gap: 24 }).children(
        ixAccordion(h, { key: 'faq', items: accordionItems(h, faq), defaultOpen: ['deposit'] }),
        ixAccordion(h, {
          key: 'specs',
          items: accordionItems(h, specs),
          type: 'multiple',
          defaultOpen: ['a', 'b'],
          maxPanelHeight: 120,
          headingLevel: 4,
        }),
      ),
    'ix-collapsible-banner': () =>
      NativeBannerDemo(h, { key: 'native-gallery-ix-collapsible-banner' }),
    'ix-show-more': () =>
      h.view.style({ gap: 24 }).children(
        ixShowMore(h, {
          key: 'guide',
          label: 'Community guide',
          children: copy(h, sectionParagraph(1)),
        }),
        ixShowMore(h, {
          key: 'short',
          label: 'Short note',
          children: copy(h, 'Quiet hours begin at ten.'),
        }),
        ixShowMore(h, {
          key: 'handbook',
          label: 'Full handbook',
          lines: 2,
          maxHeight: 120,
          children: h.view
            .style({ gap: 8 })
            .children(
              h.text.style({ color: h.reads.theme.fg }).children(sectionParagraph(1)),
              h.text.style({ color: h.reads.theme.fg }).children(sectionParagraph(2)),
              h.text.style({ color: h.reads.theme.fg }).children(sectionParagraph(3)),
            ),
        }),
      ),
  };
}
