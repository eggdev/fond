import * as Native from '@effect/ui-native/Native';
import * as StageModel from '@features/workout/model/mannequin-native-model';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { PlaybackStep } from '@repo/workout/types/workout';
import { Component } from 'effect/ui';
import { RotateCw } from 'lucide';

const { nativeMetrics: m } = NativeTokens;

function svgBrush<T>(value: T, processColor: (value: T) => unknown) {
  if (value === null || value === undefined || value === 'none') {
    return null;
  }
  const payload = processColor(value);
  return payload === null || payload === undefined ? null : { type: 0, payload };
}

const mannequinSvgView = Native.defineView(
  () => new Native.ViewElement<never, never>('mannequinSvg'),
  {
    viewName: (_, host) => (host.os === 'android' ? 'RNSVGSvgViewAndroid' : 'RNSVGSvgView'),
    defaults: {
      minX: 0,
      minY: 0,
      vbWidth: StageModel.STAGE_WIDTH,
      vbHeight: StageModel.STAGE_HEIGHT,
      align: 'xMidYMid',
      meetOrSlice: 0,
    },
  },
);

const mannequinPathView = Native.defineView(
  () => new Native.Element<never, never>('mannequinPath'),
  {
    viewName: 'RNSVGPath',
    defaults: { strokeLinecap: 1, strokeLinejoin: 1, fill: null },
    props: {
      fill: (node, value, host) => host.set(node, 'fill', svgBrush(value, host.color)),
      stroke: (node, value, host) => host.set(node, 'stroke', svgBrush(value, host.color)),
    },
  },
);

const NativeMannequinStageComponent = Native.component({
  ...StageModel.stageDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...StageModel.stageLogic,
    view: (h, model) => {
      const t = h.reads.theme;
      const entries = StageModel.renderNativeMannequinPaths(
        h.props.clipKey,
        model.loadedKey,
        model.tick,
        model.cameraIndex,
      );
      const compact = h.props.compact === true;
      const svgWidth = compact ? m.spacing * 60 : m.spacing * 72;
      const svgHeight = compact ? m.spacing * 40 : m.spacing * 48;

      return h.view
        .style({
          backgroundColor: t.surface,
          borderRadius: m.radiusSurface,
          borderWidth: m.hairline,
          borderColor: t.line,
          overflow: 'hidden',
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: m.spacing * 3,
              paddingTop: m.spacing * 2,
            })
            .children(
              badge(h, {
                variant: h.props.isRide ? 'primary' : 'outline',
                size: 'sm',
                label: h.props.badgeLabel ?? (h.props.isRide ? 'Peloton' : '3D form'),
              }),
              entries !== null &&
                button(h, {
                  label: 'Rotate',
                  accessibleName: 'Rotate view',
                  variant: 'ghost',
                  size: 'sm',
                  icon: RotateCw,
                  onPress: StageModel.StageMessage.RotatedCamera(),
                }),
            ),
          entries === null
            ? h.view
                .style({
                  height: svgHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: m.spacing * 4,
                })
                .children(
                  Typography.muted(h).children(
                    h.props.motionId
                      ? `Loading form demo for ${h.props.title}…`
                      : 'Follow spoken cues and form notes below.',
                  ),
                )
            : h.view
                .style({
                  height: svgHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingBottom: m.spacing * 2,
                })
                .children(
                  mannequinSvgView
                    .style({ width: svgWidth, height: svgHeight })
                    .prop('bbWidth', svgWidth)
                    .prop('bbHeight', svgHeight)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'image')
                    .prop('accessibilityLabel', `${h.props.title} 3D movement demonstration`)
                    .children(
                      entries.map((entry, idx) =>
                        mannequinPathView
                          .key(`p-${idx}`)
                          .prop('d', entry.d)
                          .prop('fill', entry.fill)
                          .prop('stroke', entry.stroke)
                          .prop('strokeWidth', entry.strokeWidth)
                          .prop('opacity', entry.opacity),
                      ),
                    ),
                ),
        );
    },
  })
  .pipe(Component.provide(StageModel.LoadMannequinClipCommand.layer));

export function nativeMannequinStage<M>(
  h: Theme.ThemedH<M>,
  options: {
    readonly step: PlaybackStep;
    readonly paused: boolean;
    readonly compact?: boolean;
    readonly badgeLabel?: string;
  },
) {
  const props = StageModel.buildStageProps(options.step, options.paused, {
    ...(options.compact === undefined ? {} : { compact: options.compact }),
    ...(options.badgeLabel === undefined ? {} : { badgeLabel: options.badgeLabel }),
  });
  return NativeMannequinStageComponent(h, {
    key: props.clipKey,
    props,
  });
}
