import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import { ixPollResults } from '@repo/design-system/ui/web/ix-poll-results';
import { ixSnapCarousel } from '@repo/design-system/ui/web/ix-snap-carousel';
import { ixSwipeDeck } from '@repo/design-system/ui/web/ix-swipe-deck';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  carouselColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[8],
    width: 'calc(var(--spacing) * 105)',
  },
  deckWrap: {
    width: 'calc(var(--spacing) * 105)',
  },
  pollWrap: {
    width: 'calc(var(--spacing) * 90)',
  },
  slideCard: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    height: 'calc(var(--spacing) * 32)',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    padding: space[4],
  },
  deckCardBody: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    height: '100%',
    padding: space[4],
  },
  title: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
  },
  detail: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
  },
});

const units = [
  { name: 'Studio', detail: '420 sq ft, north light' },
  { name: 'One bedroom', detail: '640 sq ft, balcony' },
  { name: 'Two bedroom', detail: '910 sq ft, corner unit' },
  { name: 'Penthouse', detail: '1,320 sq ft, terrace' },
] as const;

const applicants = [
  { id: 'a', name: 'Maple Court', note: '2 bed, 1,020 sq ft, courtyard view' },
  { id: 'b', name: 'Harbor Lofts', note: '1 bed, 740 sq ft, waterfront' },
  { id: 'c', name: 'Juniper Row', note: 'Studio, 480 sq ft, rooftop access' },
  { id: 'd', name: 'Cedar Flats', note: '3 bed, 1,340 sq ft, garden level' },
  { id: 'e', name: 'Birch Terrace', note: '2 bed, 960 sq ft, corner unit' },
] as const;

const pollOptions = [
  { id: 'lobby', label: 'Lobby', votes: 42 },
  { id: 'gym', label: 'Fitness center', votes: 87 },
  { id: 'roof', label: 'Rooftop deck', votes: 131 },
  { id: 'study', label: 'Study lounge', votes: 64 },
] as const;

function snapCarouselDemo<M>(h: Html.H<M>) {
  const slide = (unit: { readonly name: string; readonly detail: string }) =>
    h.div
      .class(stylex.props(layout.slideCard).className)
      .children(
        h.span.class(stylex.props(layout.title).className).children(unit.name),
        h.span.class(stylex.props(layout.detail).className).children(unit.detail),
      );
  return h.div.class(stylex.props(layout.carouselColumn).className).children(
    ixSnapCarousel(h, {
      key: 'plain',
      label: 'Floor plans',
      slides: units.map(slide),
    }),
    ixSnapCarousel(h, {
      key: 'peek',
      label: 'Floor plans, peeking',
      peek: 28,
      defaultIndex: 1,
      slides: units.map(slide),
    }),
  );
}

function swipeDeckDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.deckWrap).className).children(
    ixSwipeDeck(h, {
      key: 'deck',
      items: applicants,
      itemKey: (item) => item.id,
      itemLabel: (item) => item.name,
      label: 'Listings to review',
      children: (item) =>
        h.div
          .class(stylex.props(layout.deckCardBody).className)
          .children(
            h.span.class(stylex.props(layout.title).className).children(item.name),
            h.span.class(stylex.props(layout.detail).className).children(item.note),
          ),
    }),
  );
}

function pollResultsDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.pollWrap).className).children(
    ixPollResults(h, {
      key: 'poll',
      label: 'Which space should be refreshed first?',
      options: pollOptions,
    }),
  );
}

export function galleryIxCards<M>(h: Html.H<M>) {
  return {
    'ix-snap-carousel': () => snapCarouselDemo(h),
    'ix-swipe-deck': () => swipeDeckDemo(h),
    'ix-poll-results': () => pollResultsDemo(h),
  };
}
