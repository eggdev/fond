import * as BlockProductListingData from '@repo/design-system/ui/block-product-listing-data';
import type { GarmentKind, GarmentPart } from '@repo/design-system/ui/block-product-listing-data';
import { blockProductListingWeb as web } from '@repo/design-system/ui/web/internal/block-product-listing.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function renderPart<M>(
  h: Html.H<M>,
  palette: ReturnType<typeof BlockProductListingData.garmentPalette>,
  part: GarmentPart,
  key: string,
) {
  const [tag, attrs] = part;
  if (tag === 'path') {
    const el = h.path
      .key(key)
      .attr('d', attrs.d)
      .attr('fill', BlockProductListingData.paintGarmentColor(palette, attrs.fill));
    return attrs.strokeWidth === undefined ? el : el.attr('stroke-width', attrs.strokeWidth);
  }
  if (tag === 'rect') {
    const el = h.rect
      .key(key)
      .attr('x', attrs.x)
      .attr('y', attrs.y)
      .attr('width', attrs.width)
      .attr('height', attrs.height)
      .attr('fill', BlockProductListingData.paintGarmentColor(palette, attrs.fill));
    return attrs.rx === undefined ? el : el.attr('rx', attrs.rx);
  }
  return h.circle
    .key(key)
    .attr('cx', attrs.cx)
    .attr('cy', attrs.cy)
    .attr('r', attrs.r)
    .attr('fill', BlockProductListingData.paintGarmentColor(palette, attrs.fill));
}

export function garmentArtWeb<M>(
  h: Html.H<M>,
  options: { readonly kind: GarmentKind; readonly tone: string; readonly view?: 0 | 1 },
) {
  const viewIdx = options.view ?? 0;
  const parts = BlockProductListingData.GARMENTS[options.kind][viewIdx];
  const key = `${options.kind}-${viewIdx}`;
  const palette = BlockProductListingData.garmentPalette(options.tone);

  return h.svg
    .attr('aria-hidden', 'true')
    .attr('viewBox', '0 0 100 125')
    .attr('preserveAspectRatio', 'xMidYMid slice')
    .class(css(web.artSvg))
    .children(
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
      h.g
        .key(`${key}-art`)
        .attr('stroke', palette.outline)
        .attr('stroke-width', '1.2')
        .attr('stroke-linejoin', 'round')
        .children(parts.map((p, i) => renderPart(h, palette, p, `${key}-${i}`))),
    );
}
