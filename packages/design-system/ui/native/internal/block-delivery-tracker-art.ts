import * as BlockDeliveryTrackerData from '@repo/design-system/ui/block-delivery-tracker-data';
import type { SupplyKind } from '@repo/design-system/ui/block-delivery-tracker-data';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function rectD(x: number, y: number, w: number, h: number): string {
  return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
}

function circleD(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}

function ellipseD(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
}

function supplyShapes(
  kind: SupplyKind,
  p: ReturnType<() => (typeof BlockDeliveryTrackerData.SUPPLY_PALETTES)[SupplyKind]>,
) {
  if (kind === 'gloves') {
    return [
      ChartSvg.chartPath
        .key('g1')
        .prop('d', rectD(22, 44, 56, 44))
        .prop('fill', p.paler)
        .prop('stroke', p.outline)
        .prop('strokeWidth', 1.2),
      ChartSvg.chartPath
        .key('g2')
        .prop('d', rectD(22, 44, 56, 10))
        .prop('fill', p.base)
        .prop('stroke', p.outline)
        .prop('strokeWidth', 1.2),
      ChartSvg.chartPath
        .key('g3')
        .prop('d', 'M44 40 Q44 30 50 30 Q56 30 56 40 V50 H44 Z')
        .prop('fill', p.base)
        .prop('stroke', p.outline)
        .prop('strokeWidth', 1.2),
    ];
  }
  if (kind === 'thermometer') {
    return [
      ChartSvg.chartPath
        .key('t1')
        .prop('d', rectD(44, 22, 12, 70))
        .prop('fill', p.paler)
        .prop('stroke', p.outline)
        .prop('strokeWidth', 1.2),
      ChartSvg.chartPath
        .key('t2')
        .prop('d', rectD(47, 50, 6, 40))
        .prop('fill', p.base)
        .prop('stroke', p.outline)
        .prop('strokeWidth', 1.2),
      ChartSvg.chartPath
        .key('t3')
        .prop('d', circleD(50, 94, 9))
        .prop('fill', p.base)
        .prop('stroke', p.outline)
        .prop('strokeWidth', 1.2),
    ];
  }
  return [
    ChartSvg.chartPath
      .key('b1')
      .prop('d', circleD(50, 62, 26))
      .prop('fill', p.paler)
      .prop('stroke', p.outline)
      .prop('strokeWidth', 1.2),
    ChartSvg.chartPath
      .key('b2')
      .prop('d', circleD(50, 62, 10))
      .prop('fill', '#ffffff')
      .prop('stroke', p.outline)
      .prop('strokeWidth', 1.2),
    ChartSvg.chartPath
      .key('b3')
      .prop('d', 'M74 70 L90 92 L80 98 L66 78')
      .prop('fill', p.paler)
      .prop('stroke', p.outline)
      .prop('strokeWidth', 1.2),
  ];
}

export function supplyArtNative<M>(h: ThemedH<M>, kind: SupplyKind) {
  const p = BlockDeliveryTrackerData.SUPPLY_PALETTES[kind];
  const shapes = supplyShapes(kind, p);

  return h.view
    .prop('accessibilityElementsHidden', true)
    .style({ width: 40, height: 48 })
    .children(
      ChartSvg.chartSurface
        .prop('vbWidth', 100)
        .prop('vbHeight', 125)
        .prop('bbWidth', 40)
        .prop('bbHeight', 48)
        .style({ width: 40, height: 48 })
        .children(
          ChartSvg.chartPath
            .key('tile')
            .prop('d', rectD(0, 0, 100, 125))
            .prop('fill', p.tile),
          ChartSvg.chartPath
            .key('floor')
            .prop('d', ellipseD(50, 108, 30, 4))
            .prop('fill', p.floor),
          ...shapes,
        ),
    );
}
