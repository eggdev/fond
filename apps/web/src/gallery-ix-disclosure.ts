import * as IxCollapsibleBannerState from '@repo/design-system/ui/ix-collapsible-banner-state';
import { color, space, text } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { ixAccordion } from '@repo/design-system/ui/web/ix-accordion';
import { ixCollapsibleBanner } from '@repo/design-system/ui/web/ix-collapsible-banner';
import { ixShowMore } from '@repo/design-system/ui/web/ix-show-more';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  accordionColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 120)',
  },
  bannerColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    width: 'calc(var(--spacing) * 120)',
  },
  controls: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  stateText: {
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: space[5],
  },
  showMoreColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[8],
    width: 'calc(var(--spacing) * 105)',
  },
  paragraph: {
    margin: 0,
  },
  paragraphSpaced: {
    margin: 0,
    marginTop: space[2],
  },
});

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

const BannerDemo = Html.component({
  name: 'GalleryIxCollapsibleBannerDemo',
  model: Schema.Struct({ state: IxCollapsibleBannerState.ixBannerStateSchema }),
  message: BannerDemoMessage,
}).make({
  init: () => ({ state: 'open' as const }),
  update: {
    Restored: ($) => $.evolve({ state: 'open' as const }),
    StateChanged: ($, { state }) => $.evolve({ state }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.bannerColumn).className).children(
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Restore',
          onPress: BannerDemoMessage.Restored(),
        }),
        h.span.class(stylex.props(layout.stateText).className).children(`state ${model.state}`),
      ),
      ixCollapsibleBanner(h, {
        key: 'maintenance',
        title: h.text('Scheduled maintenance on Friday'),
        description: h.text(
          'Water service to the east building pauses from 9am to noon. Plan around it for showers and laundry.',
        ),
        action: button(h, { variant: 'outline', size: 'sm', label: 'View schedule' }),
        state: model.state,
        onStateChange: (state) => BannerDemoMessage.StateChanged({ state }),
      }),
      ixCollapsibleBanner(h, {
        key: 'parking',
        title: h.text('New guest parking policy'),
        description: h.text('Guest passes are now issued at the front desk and last 24 hours.'),
        defaultState: 'folded',
      }),
      ixCollapsibleBanner(h, {
        key: 'quiet',
        title: h.text('Quiet hours start at 10pm'),
        dismissible: false,
      }),
    ),
});

const sectionParagraph = (section: number) =>
  `Section ${section}: the amenity deck is open from sunrise until ten at night, with shaded seating, a grilling area, and clear signage for quiet hours. Residents can reserve the lounge for gatherings through the front desk, and the fitness room is available around the clock with a key fob. Packages are held at the leasing office and can be collected during business hours.`;

type AccordionSource = {
  readonly id: string;
  readonly title: string;
  readonly meta?: string;
  readonly content: string;
};

const accordionItems = <M>(h: Html.H<M>, sources: ReadonlyArray<AccordionSource>) =>
  sources.map((source) => ({
    id: source.id,
    title: h.text(source.title),
    content: h.text(source.content),
    ...(source.meta === undefined ? {} : { meta: h.text(source.meta) }),
  }));

function accordionDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.accordionColumn).className).children(
    ixAccordion(h, { key: 'faq', items: accordionItems(h, faq), defaultOpen: ['deposit'] }),
    ixAccordion(h, {
      key: 'specs',
      items: accordionItems(h, specs),
      type: 'multiple',
      defaultOpen: ['a', 'b'],
      maxPanelHeight: 120,
      headingLevel: 4,
    }),
  );
}

function showMoreDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.showMoreColumn).className).children(
    ixShowMore(h, {
      key: 'guide',
      label: 'Community guide',
      children: h.p.class(stylex.props(layout.paragraph).className).children(sectionParagraph(1)),
    }),
    ixShowMore(h, {
      key: 'short',
      label: 'Short note',
      children: h.p
        .class(stylex.props(layout.paragraph).className)
        .children('Quiet hours begin at ten.'),
    }),
    ixShowMore(h, {
      key: 'handbook',
      label: 'Full handbook',
      lines: 2,
      maxHeight: 120,
      children: h.div.children(
        h.p.key('a').class(stylex.props(layout.paragraph).className).children(sectionParagraph(1)),
        h.p
          .key('b')
          .class(stylex.props(layout.paragraphSpaced).className)
          .children(sectionParagraph(2)),
        h.p
          .key('c')
          .class(stylex.props(layout.paragraphSpaced).className)
          .children(sectionParagraph(3)),
      ),
    }),
  );
}

export function galleryIxDisclosure<M>(h: Html.H<M>) {
  return {
    'ix-accordion': () => accordionDemo(h),
    'ix-collapsible-banner': () => BannerDemo(h, { key: 'gallery-ix-collapsible-banner' }),
    'ix-show-more': () => showMoreDemo(h),
  };
}
