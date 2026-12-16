import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import { scrollArea } from '@repo/design-system/ui/web/scroll-area';
import { separator } from '@repo/design-system/ui/web/separator';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const tags = globalThis.Array.from({ length: 50 }, (_, index) => `v1.2.0-beta.${50 - index}`);
const artists = [
  'Ornella Binni',
  'Tom Byrom',
  'Vladimir Malyavko',
  'Aaron Burden',
  'Kari Shea',
  'Sebastian Pichler',
];

const border = {
  borderTopWidth: 1,
  borderRightWidth: 1,
  borderBottomWidth: 1,
  borderLeftWidth: 1,
  borderTopStyle: 'solid',
  borderRightStyle: 'solid',
  borderBottomStyle: 'solid',
  borderLeftStyle: 'solid',
  borderTopColor: color.line,
  borderRightColor: color.line,
  borderBottomColor: color.line,
  borderLeftColor: color.line,
  borderRadius: 'calc(var(--spacing) * 1.6)',
} as const;
const layout = stylex.create({
  demo: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: space[12],
    fontFamily: font.sans,
  },
  tall: { ...border, height: 'calc(var(--spacing) * 72)', width: 'calc(var(--spacing) * 48)' },
  wide: {
    ...border,
    width: 'calc(var(--spacing) * 96)',
    whiteSpace: 'nowrap',
  },
  both: { ...border, height: 'calc(var(--spacing) * 48)', width: 'calc(var(--spacing) * 72)' },
  list: { padding: space[4] },
  heading: {
    margin: 0,
    marginBottom: space[4],
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: 'calc(var(--spacing) * 3.5)',
    fontWeight: weight.medium,
    color: color.fg,
  },
  tag: { fontSize: 'calc(var(--spacing) * 3.5)', lineHeight: space[5], color: color.fg },
  rule: { marginTop: space[2], marginBottom: space[2] },
  strip: { display: 'flex', width: 'max-content', gap: space[4], padding: space[4] },
  figure: { margin: 0, flexShrink: 0 },
  photo: {
    width: 'calc(var(--spacing) * 36)',
    height: 'calc(var(--spacing) * 24)',
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    backgroundColor: color.surface,
  },
  caption: {
    margin: 0,
    paddingTop: space[2],
    fontSize: space[3],
    lineHeight: space[4],
    color: color.fgMuted,
  },
  artist: { fontWeight: weight.semibold, color: color.fg },
  grid: {
    display: 'grid',
    width: 640,
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: space[2],
    padding: space[4],
    fontSize: 'calc(var(--spacing) * 3.5)',
    color: color.fg,
  },
  cell: {
    paddingBlock: space[3],
    paddingInline: space[2],
    lineHeight: space[5],
    borderRadius: 'calc(var(--spacing) * 1.6)',
    backgroundColor: color.surface,
  },
});

/** The scroll area demos of the source gallery: a tall list, a strip of photos and a grid that scrolls both ways. */
export function galleryScrollArea<M>(h: Html.H<M>) {
  return {
    'scroll-area': () =>
      h.div.class(stylex.props(layout.demo).className).children(
        scrollArea(h, { className: stylex.props(layout.tall).className }).children(
          h.div.class(stylex.props(layout.list).className).children(
            h.h4.class(stylex.props(layout.heading).className).children('Tags'),
            tags.flatMap((tag) => [
              h.div.class(stylex.props(layout.tag).className).children(tag),
              separator(h, { className: stylex.props(layout.rule).className }),
            ]),
          ),
        ),
        scrollArea(h, {
          orientation: 'horizontal',
          className: stylex.props(layout.wide).className,
        }).children(
          h.div
            .class(stylex.props(layout.strip).className)
            .children(
              artists.map((artist) =>
                h.figure
                  .class(stylex.props(layout.figure).className)
                  .children(
                    h.div.class(stylex.props(layout.photo).className),
                    h.figcaption
                      .class(stylex.props(layout.caption).className)
                      .children(
                        'Photo by ',
                        h.span.class(stylex.props(layout.artist).className).children(artist),
                      ),
                  ),
              ),
            ),
        ),
        scrollArea(h, {
          orientation: 'both',
          className: stylex.props(layout.both).className,
        }).children(
          h.div
            .class(stylex.props(layout.grid).className)
            .children(
              globalThis.Array.from({ length: 40 }, (_, index) =>
                h.div.class(stylex.props(layout.cell).className).children(`Cell ${index + 1}`),
              ),
            ),
        ),
      ),
  };
}
