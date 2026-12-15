import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { Cloud, Database } from 'lucide';

// The demo panel is 344 wide with 16 of gutter on each side; two cards in a row with an 8 gap
// are 152 wide, and a card's 1 point border leaves 150 for its media strip.
const CARD_INNER_WIDTH = 150;
const MEDIA_HEIGHT = 60;

const panel = (t: NativePalette) => ({
  width: 344,
  paddingHorizontal: 16,
  paddingVertical: 24,
  justifyContent: 'center' as const,
  backgroundColor: t.surface,
});
const pair = { flexDirection: 'row' as const, gap: 8 };
const caption = (t: NativePalette) => ({
  fontFamily: NativeTokens.nativeMetrics.fontFamily,
  fontSize: 12,
  lineHeight: 16,
  color: t.fgMuted,
});
const strong = (t: NativePalette) => ({
  fontFamily: NativeTokens.nativeMetrics.fontFamily,
  fontSize: 12,
  lineHeight: 16,
  fontWeight: '500' as const,
  color: t.fg,
});

const widths = [38, 62, 24, 74, 50, 30, 66, 44, 56, 20, 70, 36];
const palettes = {
  blue: { bg: '#0b1220', tones: ['#5b8def', '#3dd5c0', '#8aa4d6', '#c792ea'] },
  green: { bg: '#06080a', tones: ['#7ee787', '#ffa657', '#79c0ff', '#d2a8ff'] },
} as const;
type Palette = keyof typeof palettes;

const pick = <T>(list: ReadonlyArray<T>, index: number): T => {
  const value = list[index % list.length];
  if (value === undefined) {
    throw new Error('pick: empty list');
  }
  return value;
};

/** The same bars as the web strip, in the 200 by 120 viewBox. */
const bars = (palette: Palette, dense: boolean) => {
  const { tones } = palettes[palette];
  const step = dense ? 5 : 7;
  return globalThis.Array.from({ length: Math.floor(120 / step) }, (_, row) => {
    const left = 10 + (row % 4) * 6;
    const first = pick(widths, row * 3);
    const second = pick(widths, row * 5 + 2);
    const y = 4 + row * step;
    const height = dense ? 2 : 2.5;
    return [
      {
        x: left,
        y,
        width: Math.min(first, 180 - left),
        height,
        fill: pick(tones, row),
        opacity: 0.6,
      },
      {
        x: left + first + 4,
        y,
        width: Math.min(second, 180 - left),
        height,
        fill: pick(tones, row + 1),
        opacity: 0.35,
      },
    ];
  }).flat();
};

// Card - Horizontal: a Card laid out as a row, an icon tile beside a title and a description.
const HorizontalGallery = Native.component({
  name: 'CardHorizontalGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const t = h.reads.theme;
    const row = (icon: typeof Cloud, title: string, description: string) =>
      NativeCard.card(h, { layout: 'row', flat: true })
        .key(title)
        .children(
          h.view
            .style({
              flexShrink: 0,
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 6,
              backgroundColor: `${t.accent}1a`,
            })
            .children(uiIcon(h, { icon, size: 16, strokeWidth: 1.5, color: t.accent })),
          h.view
            .style({ flexDirection: 'column', flexShrink: 1 })
            .children(
              h.text.style(strong(t)).children(title),
              h.text.style(caption(t)).children(description),
            ),
        );
    return h.view
      .style(panel(t))
      .children(
        h.view
          .style({ gap: 8 })
          .children(
            row(Database, 'Database', 'Postgres, unlimited storage'),
            row(Cloud, 'Storage', 'S3-compatible object store'),
          ),
      );
  },
});

// Card - Media: a media strip on top, a chip over its corner, and a title and read time under it.
// The strip is drawn with Views, not SVG, so the native app loads no SVG view.
const mediaStrip = <M>(
  h: ThemedH<M>,
  t: NativePalette,
  palette: Palette,
  chip: string,
  dense: boolean,
) => {
  // The viewBox fills the strip the way `xMidYMid slice` does.
  const scale = Math.max(CARD_INNER_WIDTH / 200, MEDIA_HEIGHT / 120);
  const dx = (CARD_INNER_WIDTH - 200 * scale) / 2;
  const dy = (MEDIA_HEIGHT - 120 * scale) / 2;
  return h.view
    .style({
      position: 'relative',
      height: MEDIA_HEIGHT,
      overflow: 'hidden',
      backgroundColor: palettes[palette].bg,
    })
    .children(
      bars(palette, dense).map((bar, i) =>
        h.view.key(String(i)).style({
          position: 'absolute',
          left: dx + bar.x * scale,
          top: dy + bar.y * scale,
          width: bar.width * scale,
          height: bar.height * scale,
          borderRadius: scale,
          backgroundColor: bar.fill,
          opacity: bar.opacity,
        }),
      ),
      h.view
        .style({
          position: 'absolute',
          bottom: 6,
          left: 8,
          borderRadius: 9999,
          paddingHorizontal: 6,
          paddingVertical: 2,
          // The web chip blurs what is behind it; native draws the same tint without the blur.
          backgroundColor: `${t.surface}e6`,
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 9,
              lineHeight: 12,
              fontWeight: '500',
              color: t.fgMuted,
            })
            .children(chip),
        ),
    );
};

const MediaGallery = Native.component({
  name: 'CardMediaGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const t = h.reads.theme;
    const media = (
      title: string,
      chip: string,
      readTime: string,
      palette: Palette,
      dense: boolean,
    ) =>
      NativeCard.card(h)
        .key(title)
        .children(
          mediaStrip(h, t, palette, chip, dense),
          NativeCard.cardContent(h, { size: 'sm' }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 12,
                lineHeight: 15,
                fontWeight: '600',
                marginBottom: 4,
                color: t.fg,
              })
              .children(title),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 10,
                color: t.fgMuted,
              })
              .children(readTime),
          ),
        );
    return h.view
      .style(panel(t))
      .children(
        h.view
          .style(pair)
          .children(
            h.view
              .style({ flex: 1 })
              .children(media('Getting Started', 'Tutorial', '5 min read', 'blue', false)),
            h.view
              .style({ flex: 1 })
              .children(media('Production Tips', 'Case Study', '8 min read', 'green', true)),
          ),
      );
  },
});

// Card - Stats: four compact flat Cards in a two-column grid, each a label, a figure and a change.
const StatsGallery = Native.component({
  name: 'CardStatsGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const t = h.reads.theme;
    const stat = (label: string, value: string, change: string) =>
      h.view.style({ flex: 1 }).children(
        NativeCard.card(h, { flat: true, size: 'sm' })
          .key(label)
          .children(
            h.text.style(caption(t)).children(label),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 18,
                lineHeight: 22.5,
                fontWeight: '700',
                color: t.fg,
              })
              .children(value),
            h.text.style(strong(t)).children(change),
          ),
      );
    return h.view
      .style(panel(t))
      .children(
        h.view
          .style({ gap: 8 })
          .children(
            h.view
              .style(pair)
              .children(stat('Revenue', '$24.5k', '+12%'), stat('Users', '8,291', '+4%')),
            h.view
              .style(pair)
              .children(stat('Orders', '1,429', '+8%'), stat('Bounce', '42%', '-3%')),
          ),
      );
  },
});

export function galleryCardVariants<M>(h: ThemedH<M>) {
  return {
    'card-horizontal': () => HorizontalGallery(h, { key: 'gallery-card-horizontal' }),
    'card-media': () => MediaGallery(h, { key: 'gallery-card-media' }),
    'card-stats': () => StatsGallery(h, { key: 'gallery-card-stats' }),
  };
}
