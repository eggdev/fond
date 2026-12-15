import type { MediaTrack } from '@repo/design-system/ui/block-media-player-data';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

function coverShapes(track: MediaTrack, fromHex: string, toHex: string) {
  if (track.art === 'sun') {
    return [
      ChartSvg.chartPath
        .key('sun')
        .prop(
          'd',
          dotPath({
            x: 64,
            y: 40,
            r: 20,
            fill: toHex,
            stroke: toHex,
            kind: 'circle',
            active: true,
          }),
        )
        .prop('fill', toHex),
      ChartSvg.chartPath
        .key('hill-1')
        .prop('d', 'M0 72 Q25 60 50 70 T100 66 V100 H0z')
        .prop('fill', toHex)
        .prop('fillOpacity', 0.45),
      ChartSvg.chartPath
        .key('hill-2')
        .prop('d', 'M0 84 Q30 74 60 82 T100 80 V100 H0z')
        .prop('fill', toHex)
        .prop('fillOpacity', 0.75),
    ];
  }
  if (track.art === 'waves') {
    return [
      ...[0, 1, 2, 3].map((i) =>
        ChartSvg.chartPath
          .key(`wave-${i}`)
          .prop(
            'd',
            `M0 ${38 + i * 14} Q12.5 ${30 + i * 14} 25 ${38 + i * 14} T50 ${38 + i * 14} T75 ${38 + i * 14} T100 ${38 + i * 14}`,
          )
          .prop('fill', 'none')
          .prop('stroke', fromHex)
          .prop('strokeWidth', 4 - i * 0.6)
          .prop('strokeLinecap', 1)
          .prop('strokeOpacity', 1 - i * 0.18),
      ),
      ChartSvg.chartPath
        .key('moon')
        .prop(
          'd',
          dotPath({
            x: 24,
            y: 22,
            r: 7,
            fill: fromHex,
            stroke: fromHex,
            kind: 'circle',
            active: true,
          }),
        )
        .prop('fill', fromHex)
        .prop('fillOpacity', 0.8),
    ];
  }
  return [
    ...[34, 26, 18, 10].map((r, i) =>
      ChartSvg.chartPath
        .key(`ring-${r}`)
        .prop(
          'd',
          dotPath({
            x: 50,
            y: 50,
            r,
            fill: 'none',
            stroke: toHex,
            kind: 'circle',
            active: true,
          }),
        )
        .prop('fill', 'none')
        .prop('stroke', toHex)
        .prop('strokeWidth', 3.5)
        .prop('strokeOpacity', 0.4 + i * 0.2),
    ),
    ChartSvg.chartPath
      .key('dot')
      .prop(
        'd',
        dotPath({
          x: 50,
          y: 50,
          r: 4,
          fill: toHex,
          stroke: toHex,
          kind: 'circle',
          active: true,
        }),
      )
      .prop('fill', toHex),
  ];
}

export function mediaCoverNativeSvg(track: MediaTrack, size = 180) {
  const fromHex = nativeColor(track.from);
  const toHex = nativeColor(track.to);
  const gradId = `media-cover-${track.id}`;
  const shapes = coverShapes(track, fromHex, toHex);

  return ChartSvg.chartSurface
    .style({ width: size, height: size })
    .prop('vbWidth', 100)
    .prop('vbHeight', 100)
    .prop('bbWidth', size)
    .prop('bbHeight', size)
    .children(
      ChartSvg.chartDefs.children(
        ChartSvg.chartGradient(gradId, false, [
          [0, fromHex, 1],
          [1, toHex, 0.55],
        ]),
      ),
      ChartSvg.chartPath.key('bg').prop('d', 'M0,0 H100 V100 H0 Z').prop('fill', `url(#${gradId})`),
      ...shapes,
    );
}
