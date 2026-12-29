import * as Native from '@effect/ui-native/Native';
import * as StageModel from '@features/workout/model/mannequin-native-model';
import { mannequinSvg } from '@features/workout/native/mannequin-svg';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { loadingState } from '@repo/design-system/ui/native/loading-state';
import { progress } from '@repo/design-system/ui/native/progress';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as StageEnv from '@repo/workout/ui/art-stage-env';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import { Component } from 'effect/ui';
import { RotateCw } from 'lucide';

const { nativeMetrics: m } = NativeTokens;

function stageHeight(width: number, viewportHeight: number, size: StageModel.StageSize) {
  const ratio = { compact: 0.62, default: 0.67, hero: 0.77, fullscreen: 0.83 }[size];
  const screenLimit =
    viewportHeight > 0 ? viewportHeight * (size === 'fullscreen' ? 0.62 : 0.54) : 400;
  return Math.max(1, Math.round(Math.min(width * ratio, screenLimit)));
}

function formDetail(
  props: typeof StageModel.StageProps.Type,
  frame: NonNullable<ReturnType<typeof StageModel.renderNativeMannequin>>,
): string {
  if (props.paused) {
    return 'Paused';
  }
  if (props.reducedMotion) {
    return 'Still form';
  }
  if (frame.phase === null) {
    return 'Changing movement…';
  }
  if (frame.hold) {
    return 'Settle into pose · Breathe steadily';
  }
  if (props.ride !== null) {
    return 'Pedal cycle · Breathe steadily';
  }
  return `${frame.phase.phaseLabel} · ${frame.phase.breathCue}`;
}

function stagePlaceholder(
  h: Theme.ThemedH<typeof StageModel.StageMessage.Type>,
  props: typeof StageModel.StageProps.Type,
  model: typeof StageModel.StageModel.Type,
  height: number,
) {
  const hasVisual = props.ride !== null || Boolean(props.motionId);
  return h.view
    .key('stage-placeholder')
    .style({
      ...(props.size === 'fullscreen' ? { flex: 1 } : { height }),
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: m.spacing * 4,
      gap: m.spacing * 2,
    })
    .children(
      hasVisual && !model.loadFailed
        ? loadingState(h, { label: `Loading ${props.title}` })
        : Typography.muted(h).children('Form preview unavailable. Follow the workout cues.'),
      hasVisual &&
        model.loadFailed &&
        button(h, {
          label: 'Retry form preview',
          variant: 'outline',
          onPress: StageModel.StageMessage.RetryRequested(),
        }),
    );
}

function progressLabelFor(hold: boolean, isRide: boolean): string {
  if (hold) {
    return 'Stretch & breath cycle';
  }
  return isRide ? 'Pedal cycle progress' : 'Rep progress';
}

function stageReadout(
  h: Theme.ThemedH<typeof StageModel.StageMessage.Type>,
  props: typeof StageModel.StageProps.Type,
  frame: NonNullable<ReturnType<typeof StageModel.renderNativeMannequin>>,
  slowMo: boolean,
  floorFill: string,
) {
  const { phase } = frame;
  const isRide = props.ride !== null;
  return h.view
    .style({
      paddingHorizontal: m.spacing * 3,
      paddingVertical: m.spacing * 2,
      gap: m.spacing,
      backgroundColor: floorFill,
    })
    .children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 }).children(
        h.view
          .style({ flex: 1, gap: m.spacing / 2 })
          .children(
            phase &&
              Typography.small(h).children(
                phase.muscles.feelLabel === 'Feel: Postural brace'
                  ? 'No muscle cue'
                  : phase.muscles.feelLabel,
              ),
            Typography.muted(h).children(formDetail(props, frame)),
          ),
        !props.reducedMotion &&
          button(h, {
            label: slowMo ? '1× form' : '0.5× form',
            accessibleName: slowMo ? 'Show form at full speed' : 'Show form at half speed',
            variant: 'ghost',
            size: 'default',
            onPress: StageModel.StageMessage.SlowMoToggled(),
          }),
      ),
      phase &&
        !props.reducedMotion &&
        progress(h, {
          size: 'sm',
          label: progressLabelFor(frame.hold, isRide),
          value: Math.round(phase.repProgress * 100),
        }),
    );
}

const NativeMannequinStageComponent = Native.component({
  ...StageModel.stageDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...StageModel.stageLogic,
    view: (h, model) => {
      const t = h.reads.theme;
      const darkMode = t.scheme === 'dark';
      const studio = StageEnv.resolveCloseStageColors(darkMode);
      const slowMo = StageModel.isSlowMo(h.props, model);
      const svgWidth = model.width || Math.max(1, (t.viewportWidth || 400) - m.spacing * 10);
      const size = h.props.size ?? (h.props.compact ? 'compact' : 'default');
      const fillPlayer = size === 'fullscreen';
      const svgHeight =
        fillPlayer && model.artworkHeight
          ? model.artworkHeight
          : stageHeight(svgWidth, t.viewportHeight ?? 0, size);
      const frame = StageModel.renderNativeMannequin(h.props, model, darkMode, svgWidth, svgHeight);
      const angleDeg = FigureGeometry.normalizeOrbitYaw(model.yawDeg);
      const orbitLabel = model.hasCustomYaw ? `Drag 360° · ${angleDeg}°` : 'Drag 360°';
      const isRide = h.props.ride !== null;

      return h.view
        .prop('testID', 'workout-stage')
        .on('layout', ({ layout }) =>
          StageModel.StageMessage.Resized({ width: layout.width - 2 * m.hairline }),
        )
        .style({
          ...(fillPlayer ? { flex: 1 } : {}),
          backgroundColor: studio.skyTop,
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
              flexWrap: 'wrap',
              paddingHorizontal: m.spacing * 3,

              gap: m.spacing * 2,
            })
            .children(
              badge(h, {
                variant: isRide ? 'primary' : 'outline',
                size: 'sm',
                label: h.props.badgeLabel ?? (isRide ? 'Peloton' : '3D form'),
              }),
              frame !== null &&
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: m.spacing * 2,
                  })
                  .children(
                    Typography.muted(h).children(orbitLabel),
                    iconButton(h, {
                      ariaLabel: 'Rotate view',
                      variant: 'ghost',
                      size: 'xl',
                      onPress: StageModel.StageMessage.RotatedCamera(),
                    }).children(icon(h, { icon: RotateCw, size: m.textTitle, color: t.fg })),
                  ),
            ),
          frame === null
            ? stagePlaceholder(h, h.props, model, svgHeight)
            : NativeMotion.orbitPan(h, {
                onStart: (g) => StageModel.StageMessage.OrbitStarted({ startDx: g.dx }),
                onMove: (g) => StageModel.StageMessage.OrbitMoved({ dx: g.dx, width: svgWidth }),
                onEnd: StageModel.StageMessage.OrbitEnded(),
                onCancel: StageModel.StageMessage.OrbitEnded(),
              })
                .key('stage-orbit')
                .on('layout', ({ layout }) =>
                  StageModel.StageMessage.MeasuredArtwork({ height: layout.height }),
                )
                .style({
                  ...(fillPlayer ? { flex: 1, overflow: 'hidden' } : { height: svgHeight }),
                  alignItems: 'center',
                  justifyContent: 'center',
                })
                .prop('accessible', true)
                .prop('accessibilityRole', 'image')
                .prop(
                  'accessibilityLabel',
                  `${h.props.title} 3D movement demonstration. Drag left or right to rotate 360 degrees.`,
                )
                .children(mannequinSvg(frame.paths, svgWidth, svgHeight)),
          frame !== null && stageReadout(h, h.props, frame, slowMo, studio.floorFill),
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
    readonly slowMo?: boolean;
    readonly onToggleSlowMo?: M;
    readonly nextStep?: PlaybackStep | null;
    readonly preloadSteps?: ReadonlyArray<PlaybackStep>;
    readonly liveCadenceRpm?: number | null;
  },
) {
  const props = StageModel.buildStageProps(options.step, options.paused, {
    ...options,
    reducedMotion: h.reads.theme.reducedMotion ?? false,
    canToggleSlowMo: options.onToggleSlowMo !== undefined,
  });
  return NativeMannequinStageComponent(h, {
    props,
    onEmit: { SlowMoToggled: () => options.onToggleSlowMo },
  });
}
