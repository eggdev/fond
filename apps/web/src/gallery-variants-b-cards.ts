import * as WebCard from '@repo/design-system/ui/web/card';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { Cloud, Database } from 'lucide';

const layout = stylex.create({
  panel: {
    display: 'flex',
    width: 344,
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: 16,
    paddingBlock: 24,
    backgroundColor: 'var(--surface)',
    color: 'var(--fg)',
  },
  column: { display: 'flex', flexDirection: 'column', gap: 8, width: '100%' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 8,
    width: '100%',
  },
  tile: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: 'color-mix(in oklab, var(--accent) 10%, transparent)',
    color: 'var(--accent)',
  },
  copy: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  caption: { fontSize: 12, lineHeight: '16px', color: 'var(--fg-muted)' },
  strong: { fontSize: 12, lineHeight: '16px', fontWeight: 500, color: 'var(--fg)' },
  media: { position: 'relative', height: 60, overflow: 'hidden' },
  art: { display: 'block', width: '100%', height: '100%' },
  chip: {
    position: 'absolute',
    bottom: 6,
    left: 8,
    borderRadius: 9999,
    paddingInline: 6,
    paddingBlock: 2,
    fontSize: 9,
    fontWeight: 500,
    lineHeight: '12px',
    color: 'var(--fg-muted)',
    backgroundColor: 'color-mix(in oklab, var(--surface) 90%, transparent)',
    backdropFilter: 'blur(4px)',
  },
  mediaTitle: {
    marginBottom: 4,
    fontSize: 12,
    fontWeight: 600,
    lineHeight: '15px',
    color: 'var(--fg)',
  },
  readTime: { fontSize: 10, color: 'var(--fg-muted)' },
  statValue: { fontSize: 18, fontWeight: 700, lineHeight: '22.5px', color: 'var(--fg)' },
});

// Card - Horizontal: a Card laid out as a row, an icon tile beside a title and a description.
const HorizontalGallery = Html.component({
  name: 'CardHorizontalGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const row = (icon: typeof Cloud, title: string, description: string) =>
      WebCard.card(h, { layout: 'row', flat: true })
        .key(title)
        .children(
          h.div
            .class(stylex.props(layout.tile).className)
            .children(uiIcon(h, { icon, size: 16, strokeWidth: 1.5 })),
          h.div
            .class(stylex.props(layout.copy).className)
            .children(
              h.div.class(stylex.props(layout.strong).className).children(title),
              h.div.class(stylex.props(layout.caption).className).children(description),
            ),
        );
    return h.div
      .class(stylex.props(layout.panel).className)
      .children(
        h.div
          .class(stylex.props(layout.column).className)
          .children(
            row(Database, 'Database', 'Postgres, unlimited storage'),
            row(Cloud, 'Storage', 'S3-compatible object store'),
          ),
      );
  },
});

// Card - Media: a media strip on top, a chip over its corner, and a title and read time under it.
// The strips are inline SVG bars of code, so the demo loads nothing from the network.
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

/** Two bars per row, in the 200 by 120 viewBox, with the source's offsets and tones. */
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
        opacity: '0.6',
      },
      {
        x: left + first + 4,
        y,
        width: Math.min(second, 180 - left),
        height,
        fill: pick(tones, row + 1),
        opacity: '0.35',
      },
    ];
  }).flat();
};

const media = <M>(
  h: Html.H<M>,
  title: string,
  chip: string,
  readTime: string,
  palette: Palette,
  dense: boolean,
) =>
  WebCard.card(h)
    .key(title)
    .children(
      h.div.class(stylex.props(layout.media).className).children(
        h.svg
          .attrs({
            viewBox: '0 0 200 120',
            preserveAspectRatio: 'xMidYMid slice',
            'aria-hidden': 'true',
          })
          .class(stylex.props(layout.art).className)
          .children(
            h.rect.attrs({ width: '200', height: '120', fill: palettes[palette].bg }),
            bars(palette, dense).map((bar, i) =>
              h.rect.key(String(i)).attrs({
                x: String(bar.x),
                y: String(bar.y),
                width: String(bar.width),
                height: String(bar.height),
                rx: '1',
                fill: bar.fill,
                opacity: bar.opacity,
              }),
            ),
          ),
        h.span.class(stylex.props(layout.chip).className).children(chip),
      ),
      WebCard.cardContent(h, { size: 'sm' }).children(
        h.div.class(stylex.props(layout.mediaTitle).className).children(title),
        h.div.class(stylex.props(layout.readTime).className).children(readTime),
      ),
    );

const MediaGallery = Html.component({
  name: 'CardMediaGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div
      .class(stylex.props(layout.panel).className)
      .children(
        h.div
          .class(stylex.props(layout.grid).className)
          .children(
            media(h, 'Getting Started', 'Tutorial', '5 min read', 'blue', false),
            media(h, 'Production Tips', 'Case Study', '8 min read', 'green', true),
          ),
      ),
});

// Card - Stats: four compact flat Cards in a two-column grid, each a label, a figure and a change.
const StatsGallery = Html.component({
  name: 'CardStatsGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const stat = (label: string, value: string, change: string) =>
      WebCard.card(h, { flat: true, size: 'sm' })
        .key(label)
        .children(
          h.div.class(stylex.props(layout.caption).className).children(label),
          h.div.class(stylex.props(layout.statValue).className).children(value),
          h.div.class(stylex.props(layout.strong).className).children(change),
        );
    return h.div
      .class(stylex.props(layout.panel).className)
      .children(
        h.div
          .class(stylex.props(layout.grid).className)
          .children(
            stat('Revenue', '$24.5k', '+12%'),
            stat('Users', '8,291', '+4%'),
            stat('Orders', '1,429', '+8%'),
            stat('Bounce', '42%', '-3%'),
          ),
      );
  },
});

export function galleryCardVariants<M>(h: Html.H<M>) {
  return {
    'card-horizontal': () => HorizontalGallery(h, { key: 'gallery-card-horizontal' }),
    'card-media': () => MediaGallery(h, { key: 'gallery-card-media' }),
    'card-stats': () => StatsGallery(h, { key: 'gallery-card-stats' }),
  };
}
