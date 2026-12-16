import * as Native from '@effect/ui-native/Native';
import * as BlockBillingOverviewData from '@repo/design-system/ui/block-billing-overview-data';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { formatHex } from 'culori';

const gradientNode = Native.defineView(
  () => new Native.Element<never, never>('billingCardGradient'),
  { viewName: 'RNSVGLinearGradient' },
);

/** The card's art is 224 by 144, as on the web. */
const CARD_WIDTH = 224;
const CARD_HEIGHT = 144;

/** Fabric's gradient prop is alternating offsets and signed ARGB colors; this one runs corner to corner. */
function diagonalGradient(name: string) {
  const gradient = BlockBillingOverviewData.CARD_ART.stops.flatMap(([color, offset, opacity]) => {
    const hex = formatHex(color);
    if (!hex) {
      throw new Error(`Invalid SVG gradient color ${color}`);
    }
    const rgb = Number.parseInt(hex.slice(1), 16);
    return [offset, (Math.round(opacity * 255) << 24) | rgb];
  });
  return gradientNode
    .key(name)
    .prop('name', name)
    .prop('x1', '0%')
    .prop('y1', '0%')
    .prop('x2', '100%')
    .prop('y2', '100%')
    .prop('gradient', gradient);
}

/** The gradient behind the card: one rectangle filled corner to corner, drawn under the card's text. */
export const cardArtSurface = (id: string) => {
  const name = `${id}-card-art`;
  return ChartSvg.chartSurface
    .key(name)
    .style({ position: 'absolute', top: 0, left: 0, width: CARD_WIDTH, height: CARD_HEIGHT })
    .prop('vbWidth', CARD_WIDTH)
    .prop('vbHeight', CARD_HEIGHT)
    .prop('bbWidth', CARD_WIDTH)
    .prop('bbHeight', CARD_HEIGHT)
    .children(
      ChartSvg.chartDefs.children(diagonalGradient(name)),
      ChartSvg.chartPath
        .key(`${name}-fill`)
        .prop('d', `M0 0H${CARD_WIDTH}V${CARD_HEIGHT}H0Z`)
        .prop('fill', `url(#${name})`),
    );
};
