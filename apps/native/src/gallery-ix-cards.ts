import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { ixPollResults } from '@repo/design-system/ui/native/ix-poll-results';
import { ixSnapCarousel } from '@repo/design-system/ui/native/ix-snap-carousel';
import { ixSwipeDeck } from '@repo/design-system/ui/native/ix-swipe-deck';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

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

function snapCarouselDemo<M>(h: ThemedH<M>) {
  const { theme } = h.reads;
  const slide = (unit: { readonly name: string; readonly detail: string }) =>
    h.view
      .style({
        height: 128,
        justifyContent: 'flex-end',
        borderRadius: NativeTokens.nativeMetrics.radiusControl,
        borderWidth: 1,
        borderColor: theme.line,
        backgroundColor: theme.surface,
        padding: 16,
      })
      .children(
        h.text
          .style({
            color: theme.fg,
            fontSize: NativeTokens.nativeMetrics.textLabel,
            fontWeight: '500',
          })
          .children(unit.name),
        h.text
          .style({ color: theme.fgMuted, fontSize: NativeTokens.nativeMetrics.textCaption })
          .children(unit.detail),
      );
  return h.view.style({ width: 420, maxWidth: '100%', gap: 32 }).children(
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

function swipeDeckDemo<M>(h: ThemedH<M>) {
  const { theme } = h.reads;
  return h.view.style({ width: 420, maxWidth: '100%' }).children(
    ixSwipeDeck(h, {
      key: 'deck',
      items: applicants,
      itemKey: (item) => item.id,
      itemLabel: (item) => item.name,
      label: 'Listings to review',
      children: (item) =>
        h.view.style({ flex: 1, justifyContent: 'flex-end', padding: 16 }).children(
          h.text
            .style({
              color: theme.fg,
              fontSize: NativeTokens.nativeMetrics.textLabel,
              fontWeight: '500',
            })
            .children(item.name),
          h.text
            .style({ color: theme.fgMuted, fontSize: NativeTokens.nativeMetrics.textCaption })
            .children(item.note),
        ),
    }),
  );
}

function pollResultsDemo<M>(h: ThemedH<M>) {
  return h.view.style({ width: 360, maxWidth: '100%' }).children(
    ixPollResults(h, {
      key: 'poll',
      label: 'Which space should be refreshed first?',
      options: pollOptions,
    }),
  );
}

export function galleryIxCards<M>(h: ThemedH<M>) {
  return {
    'ix-snap-carousel': () => snapCarouselDemo(h),
    'ix-swipe-deck': () => swipeDeckDemo(h),
    'ix-poll-results': () => pollResultsDemo(h),
  };
}
