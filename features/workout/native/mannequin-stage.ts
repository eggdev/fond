import * as Native from '@effect/ui-native/Native';
import * as StageModel from '@features/workout/model/mannequin-native-model';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { spinner } from '@repo/design-system/ui/native/spinner';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import { Component } from 'effect/ui';
import { RotateCw } from 'lucide';

const { nativeMetrics: m } = NativeTokens;

function resolveStageDimensions(
  theme: {
    readonly isWide?: boolean;
    readonly viewportWidth?: number;
    readonly viewportHeight?: number;
  },
  compact: boolean,
  size: StageModel.StageSize | undefined,
): { readonly width: number; readonly height: number } {
  const mode: StageModel.StageSize = size ?? (compact ? 'compact' : 'default');
  if (theme.isWide === true) {
    const vw = theme.viewportWidth ?? 1280;
    const vh = theme.viewportHeight ?? 720;
    if (mode === 'fullscreen') {
      const maxWidth = Math.round(vw * 0.56);
      const maxHeight = Math.round(vh * 0.68);
      const height = Math.max(m.spacing * 88, Math.min(maxHeight, Math.round(maxWidth * 0.75)));
      return { width: Math.round(height * (4 / 3)), height };
    }
    if (mode === 'hero') {
      const maxWidth = Math.round(vw * 0.48);
      const maxHeight = Math.round(vh * 0.56);
      const height = Math.max(m.spacing * 78, Math.min(maxHeight, Math.round(maxWidth * 0.75)));
      return { width: Math.round(height * (4 / 3)), height };
    }
    if (mode === 'compact') {
      return { width: m.spacing * 80, height: m.spacing * 60 };
    }
    return { width: m.spacing * 96, height: m.spacing * 72 };
  }
  if (mode === 'compact') {
    return { width: m.spacing * 60, height: m.spacing * 40 };
  }
  return { width: m.spacing * 72, height: m.spacing * 48 };
}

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
        model.yawDeg,
      );
      const { width: svgWidth, height: svgHeight } = resolveStageDimensions(
        t,
        h.props.compact === true,
        h.props.size,
      );
      const angleDeg = FigureGeometry.normalizeOrbitYaw(model.yawDeg);
      const orbitLabel = model.hasCustomYaw ? `Drag 360° · ${angleDeg}°` : 'Drag 360°';
      const hasVisual = h.props.isRide || Boolean(h.props.motionId);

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
              gap: m.spacing * 2,
            })
            .children(
              badge(h, {
                variant: h.props.isRide ? 'primary' : 'outline',
                size: 'sm',
                label: h.props.badgeLabel ?? (h.props.isRide ? 'Peloton' : '3D form'),
              }),
              entries !== null &&
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: m.spacing * 2,
                  })
                  .children(
                    Typography.muted(h).children(orbitLabel),
                    button(h, {
                      label: 'Rotate',
                      accessibleName: 'Rotate view',
                      variant: 'ghost',
                      size: 'sm',
                      icon: RotateCw,
                      onPress: StageModel.StageMessage.RotatedCamera(),
                    }),
                  ),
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
                  hasVisual && !model.loadFailed
                    ? spinner(h, {
                        size: t.isWide === true ? 'lg' : 'md',
                        label: `Loading ${h.props.title}`,
                      })
                    : Typography.muted(h).children('Follow spoken cues and form notes below.'),
                )
            : NativeMotion.orbitPan(h, {
                onStart: (g) => StageModel.StageMessage.OrbitStarted({ startDx: g.dx }),
                onMove: (g) => StageModel.StageMessage.OrbitMoved({ dx: g.dx, width: svgWidth }),
                onEnd: StageModel.StageMessage.OrbitEnded(),
                onCancel: StageModel.StageMessage.OrbitEnded(),
              })
                .style({
                  height: svgHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingBottom: m.spacing * 2,
                })
                .prop('accessible', true)
                .prop('accessibilityRole', 'adjustable')
                .prop(
                  'accessibilityLabel',
                  `${h.props.title} 3D movement demonstration. Drag left or right to rotate 360 degrees.`,
                )
                .children(
                  mannequinSvgView
                    .style({ width: svgWidth, height: svgHeight })
                    .prop('bbWidth', svgWidth)
                    .prop('bbHeight', svgHeight)
                    .prop('pointerEvents', 'none')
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
  .pipe(Component.provide(StageModel.stageCommandLayers));

export function nativeMannequinStage<M>(
  h: Theme.ThemedH<M>,
  options: {
    readonly step: PlaybackStep;
    readonly paused: boolean;
    readonly compact?: boolean;
    readonly size?: StageModel.StageSize;
    readonly badgeLabel?: string;
    readonly preloadSteps?: ReadonlyArray<PlaybackStep>;
  },
) {
  const props = StageModel.buildStageProps(options.step, options.paused, {
    ...(options.compact === undefined ? {} : { compact: options.compact }),
    ...(options.size === undefined ? {} : { size: options.size }),
    ...(options.badgeLabel === undefined ? {} : { badgeLabel: options.badgeLabel }),
    ...(options.preloadSteps === undefined ? {} : { preloadSteps: options.preloadSteps }),
  });
  return NativeMannequinStageComponent(h, {
    key: props.clipKey,
    props,
  });
}
