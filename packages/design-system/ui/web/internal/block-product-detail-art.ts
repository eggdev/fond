import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProductDetailData from '@repo/design-system/ui/block-product-detail-data';
import type { StoolPart } from '@repo/design-system/ui/block-product-detail-data';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockProductDetailWeb as web } from '@repo/design-system/ui/web/internal/block-product-detail.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const STAR_PATH = 'M8 1.5l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.1l-3.9 2.2.9-4.3-3.2-3 4.3-.5Z';

function paintStool(
  palette: ReturnType<typeof BlockProductDetailData.stoolPalette>,
  val: string,
): string {
  if (val === 'C') {
    return palette.base;
  }
  if (val === 'D') {
    return palette.darker;
  }
  return val;
}

function renderStoolPart<M>(
  h: Html.H<M>,
  palette: ReturnType<typeof BlockProductDetailData.stoolPalette>,
  part: StoolPart,
  key: string,
) {
  const [tag, attrs] = part;
  if (tag === 'ellipse') {
    return h.ellipse
      .key(key)
      .attr('cx', attrs.cx)
      .attr('cy', attrs.cy)
      .attr('rx', attrs.rx)
      .attr('ry', attrs.ry)
      .attr('fill', paintStool(palette, attrs.fill));
  }
  if (tag === 'rect') {
    return h.rect
      .key(key)
      .attr('x', attrs.x)
      .attr('y', attrs.y)
      .attr('width', attrs.width)
      .attr('height', attrs.height)
      .attr('fill', paintStool(palette, attrs.fill));
  }
  if (tag === 'path') {
    return h.path
      .key(key)
      .attr('d', attrs.d)
      .attr('fill', paintStool(palette, attrs.fill))
      .attr('stroke-width', attrs.strokeWidth)
      .attr('stroke', paintStool(palette, attrs.stroke));
  }
  return h.circle
    .key(key)
    .attr('cx', attrs.cx)
    .attr('cy', attrs.cy)
    .attr('r', attrs.r)
    .attr('fill', paintStool(palette, attrs.fill));
}

export function stoolArtWeb<M>(
  h: Html.H<M>,
  options: { readonly view: number; readonly tone: string; readonly slice?: boolean },
) {
  const palette = BlockProductDetailData.stoolPalette(options.tone);
  const key = `stool-${options.view}`;
  const parts = BlockProductDetailData.stoolParts(options.view === 1 ? 6 : 9);
  let transform: string | undefined;
  if (options.view === 2) {
    transform = 'translate(-50 -62) scale(2)';
  } else if (options.view === 3) {
    transform = 'translate(20 12) scale(0.75)';
  }

  const backdrop =
    options.view === 3
      ? [
          h.rect
            .key(`${key}-tile`)
            .attr('width', '100')
            .attr('height', '125')
            .attr('fill', palette.tile),
          h.rect
            .key(`${key}-floor`)
            .attr('y', '100')
            .attr('width', '100')
            .attr('height', '25')
            .attr('fill', palette.roomFloor),
          h.rect
            .key(`${key}-window`)
            .attr('x', '8')
            .attr('y', '14')
            .attr('width', '26')
            .attr('height', '34')
            .attr('rx', '2')
            .attr('fill', palette.window),
        ]
      : [
          h.rect
            .key(`${key}-tile`)
            .attr('width', '100')
            .attr('height', '125')
            .attr('fill', palette.tile),
          h.ellipse
            .key(`${key}-floor`)
            .attr('cx', '50')
            .attr('cy', '108')
            .attr('rx', '30')
            .attr('ry', '4')
            .attr('fill', palette.floor),
        ];

  const group = transform
    ? h.g.key(`${key}-art`).attr('transform', transform)
    : h.g.key(`${key}-art`);

  return h.svg
    .attr('aria-hidden', 'true')
    .attr('viewBox', '0 0 100 125')
    .attr('preserveAspectRatio', options.slice ? 'xMidYMid slice' : 'xMidYMid meet')
    .class(css(web.artSvg))
    .children(
      ...backdrop,
      group.children(
        h.g
          .key(`${key}-in`)
          .attr('stroke', palette.outline)
          .attr('stroke-width', '1.2')
          .attr('stroke-linejoin', 'round')
          .children(parts.map((p, i) => renderStoolPart(h, palette, p, `${key}-${i}`))),
      ),
    );
}

export function starsWeb<M>(
  h: Html.H<M>,
  options: { readonly value: number; readonly key: string },
) {
  return h.span
    .key(options.key)
    .class(css(web.starsRow))
    .children(
      h.span
        .key('label')
        .class(css(blockChromeWeb.srOnly))
        .children(`Rated ${options.value} out of 5`),
      [0, 1, 2, 3, 4].map((i) => {
        const filled = options.value - i >= 0.5;
        return h.svg
          .key(`star-${i}`)
          .attr('aria-hidden', 'true')
          .attr('viewBox', '0 0 16 16')
          .attr('width', '14')
          .attr('height', '14')
          .children(
            h.path
              .attr('d', STAR_PATH)
              .attr('fill', filled ? BlockColors.hueColors.orange.fill : 'none')
              .attr('stroke', BlockColors.hueColors.orange.fill)
              .attr('stroke-width', '1.2'),
          );
      }),
    );
}
