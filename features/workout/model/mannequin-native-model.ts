import * as StageClips from '@features/workout/model/art-stage-clips';
import { MannequinSvgContext } from '@features/workout/model/mannequin-svg-context';
import type { Update } from '@repo/application/ui/update';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as StageRender from '@repo/workout/ui/art-stage-render';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Clock, Effect, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

const FRAME_MS = 33;
const TRANSITION_MS = 460;

export type StageSize = 'compact' | 'default' | 'hero' | 'fullscreen';

const ROTATE_STEP_DEG = 90;

export function renderNativeMannequin(
  props: typeof StageProps.Type,
  model: typeof StageModel.Type,
  darkMode: boolean,
  width: number,
  height: number,
) {
  const current = StageClips.getCachedArtClip(props.clipKey);
  if (model.loadedKey !== props.clipKey || !current) {
    return null;
  }
  const ctx = new MannequinSvgContext();
  const previous =
    model.previousKey === null ? undefined : StageClips.getCachedArtClip(model.previousKey);
  const progress = props.reducedMotion ? 1 : Math.min(1, model.transitionMs / TRANSITION_MS);
  const seconds = props.reducedMotion
    ? StageClips.heroElapsedFor(current.clip)
    : model.elapsedMs / 1000;
  if (current.clip.ride && current.clip.track) {
    const liveRpm =
      props.liveCadenceRpm !== undefined &&
      props.liveCadenceRpm !== null &&
      props.liveCadenceRpm > 0
        ? props.liveCadenceRpm
        : null;
    current.clip.track.setLiveRpm(liveRpm, seconds);
  }
  const phase = StageRender.paintArtDirectedStage({
    ctx,
    clip: current.clip,
    framing: StageMotion.lerpFraming(previous?.framing ?? null, current.framing, progress),
    seconds,
    yaw: model.yawDeg,
    width,
    height,
    closeFraming: true,
    variant: 'sunlit',
    darkMode,
    transitionFromPose:
      previous && progress < 1
        ? StageMotion.evaluateRefinedStageSample(previous.clip, model.previousSeconds).pose
        : null,
    transitionProgress: progress,
    localizedMuscles: true,
    still: props.reducedMotion || props.paused,
  });
  return {
    paths: ctx.paths,
    phase: progress < 1 && previous ? null : phase,
    hold: current.clip.playback === 'hold',
  };
}

const LoadClipArgs = {
  clipKey: Schema.String,
  motionId: StageClips.ArtStageMountArgs.motionId,
  mode: StageClips.ArtStageMountArgs.mode,
  side: StageClips.ArtStageMountArgs.side,
  durationS: StageClips.ArtStageMountArgs.durationS,
  ride: StageClips.ArtStageMountArgs.ride,
};

export const PreloadClipSchema = Schema.Struct(LoadClipArgs);
type LoadClipInput = typeof PreloadClipSchema.Type;

function loadClip(api: typeof WorkoutApi.WorkoutApi.Service, input: LoadClipInput) {
  return StageClips.loadArtClip(api, input).pipe(
    Effect.map((clip) => ({ clipKey: input.clipKey, loaded: clip !== null })),
  );
}

export class LoadMannequinClipCommand extends Command.Service<LoadMannequinClipCommand>()(
  'workout/LoadNativeMannequinClip',
  {
    args: {
      ...LoadClipArgs,
      preload: Schema.Array(PreloadClipSchema),
    },
    success: Schema.Struct({ clipKey: Schema.String, loaded: Schema.Boolean }),
  },
) {
  static readonly layer = this.toLayer(
    Effect.map(
      WorkoutApi.WorkoutApi,
      (api) => (input) =>
        Effect.gen(function* () {
          const result = yield* loadClip(api, input).pipe(
            Effect.catchCause(() => Effect.succeed({ clipKey: input.clipKey, loaded: false })),
          );
          const pending = input.preload.filter(
            (item) => !StageClips.getCachedArtClip(item.clipKey),
          );
          if (pending.length > 0) {
            yield* Effect.forkDetach(
              Effect.forEach(
                pending,
                (item) => loadClip(api, item).pipe(Effect.catchCause(() => Effect.void)),
                {
                  concurrency: 3,
                },
              ).pipe(Effect.asVoid),
            );
          }
          return result;
        }),
    ),
  );
}

export const stageCommandLayers = LoadMannequinClipCommand.layer;

export const StageProps = Schema.Struct({
  ...LoadClipArgs,
  title: Schema.String,
  stepKey: Schema.String,
  slowMo: Schema.Boolean,
  canToggleSlowMo: Schema.Boolean,
  reducedMotion: Schema.Boolean,
  paused: Schema.Boolean,
  liveCadenceRpm: Schema.optional(Schema.NullOr(Schema.Number)),
  preload: Schema.optional(Schema.Array(PreloadClipSchema)),
  compact: Schema.optional(Schema.Boolean),
  size: Schema.optional(Schema.Literals(['compact', 'default', 'hero', 'fullscreen'])),
  badgeLabel: Schema.optional(Schema.String),
});

export const StageModel = Schema.Struct({
  width: Schema.Number,
  artworkHeight: Schema.Number,
  loadedKey: Schema.NullOr(Schema.String),
  loadFailed: Schema.Boolean,
  requestedStep: Schema.NullOr(Schema.String),
  elapsedMs: Schema.Number,
  localSlowMo: Schema.Boolean,
  transitionMs: Schema.Number,
  previousKey: Schema.NullOr(Schema.String),
  previousSeconds: Schema.Number,
  yawDeg: Schema.Number,
  dragStartYaw: Schema.NullOr(Schema.Number),
  dragStartDx: Schema.Number,
  hasCustomYaw: Schema.Boolean,
});

export const StageMessage = UiSchema.TaggedEnum({
  ClipLoaded: { clipKey: Schema.String, stepKey: Schema.String, loaded: Schema.Boolean },
  SlowMoToggled: {},
  RetryRequested: {},
  Resized: { width: Schema.Number },
  MeasuredArtwork: { height: Schema.Number },
  StepChanged: { stepKey: Schema.String },
  Ticked: { stepKey: Schema.String, deltaMs: Schema.Number },
  RotatedCamera: {},
  OrbitStarted: { startDx: Schema.Number },
  OrbitMoved: { dx: Schema.Number, width: Schema.Number },
  OrbitEnded: {},
});

const StageEvents = UiSchema.TaggedEnum({ SlowMoToggled: {} });

export const stageDefinition = {
  name: 'NativeMannequinStage',
  props: StageProps,
  model: StageModel,
  message: StageMessage,
  events: StageEvents,
};

const Definition = Component.define(stageDefinition);
type Context = Update<typeof Definition>;

function defaultYawForClip(clipKey: string): number {
  const cached = StageClips.getCachedArtClip(clipKey);
  if (!cached) {
    return Skeleton.CAMERA_YAW.three_quarter;
  }
  return Skeleton.CAMERA_YAW[cached.clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
}

export function isSlowMo(props: typeof StageProps.Type, model: typeof StageModel.Type): boolean {
  return props.canToggleSlowMo ? props.slowMo : model.localSlowMo;
}

export const stageLogic = {
  init: Definition.init(($) => {
    const loaded = StageClips.getCachedArtClip($.props.clipKey);
    return {
      width: 0,
      artworkHeight: 0,
      requestedStep: null,
      loadedKey: loaded ? $.props.clipKey : null,
      loadFailed: false,
      elapsedMs: 0,
      localSlowMo: $.props.slowMo,
      transitionMs: TRANSITION_MS,
      previousKey: null,
      previousSeconds: 0,
      yawDeg: defaultYawForClip($.props.clipKey),
      dragStartYaw: null,
      dragStartDx: 0,
      hasCustomYaw: false,
    };
  }),
  subscriptions: Definition.subscriptions(({ props, model }) => [
    model.requestedStep !== props.stepKey &&
      Subscription.make('native-mannequin-step', props.stepKey, () =>
        Stream.succeed(StageMessage.StepChanged({ stepKey: props.stepKey })),
      ),
    !props.paused &&
      !props.reducedMotion &&
      model.requestedStep === props.stepKey &&
      model.loadedKey === props.clipKey &&
      Subscription.make('native-mannequin-frame', props.stepKey, () =>
        Stream.tick(`${FRAME_MS} millis`).pipe(
          Stream.mapEffect(() => Clock.currentTimeMillis),
          Stream.mapAccum(
            (): number | null => null,
            (last, now) => [
              now,
              last === null
                ? []
                : [
                    StageMessage.Ticked({
                      stepKey: props.stepKey,
                      deltaMs: Math.max(0, Math.min(100, now - last)),
                    }),
                  ],
            ],
          ),
        ),
      ),
  ]),
  update: {
    MeasuredArtwork: ($: Context, { height }: typeof StageMessage.cases.MeasuredArtwork.Type) => {
      const next = Math.max(1, Math.floor(height));
      return next === $.model.artworkHeight ? $.model : $.evolve({ artworkHeight: next });
    },
    Resized: ($: Context, { width }: typeof StageMessage.cases.Resized.Type) => {
      const next = Math.max(0, Math.floor(width));
      return next === $.model.width ? $.model : $.evolve({ width: next });
    },
    RetryRequested: ($: Context) =>
      $.model.loadFailed ? $.evolve({ requestedStep: null, loadFailed: false }) : $.model,
    SlowMoToggled: ($: Context) =>
      $.props.canToggleSlowMo
        ? $.set($.model).emit(StageEvents.SlowMoToggled())
        : $.evolve({ localSlowMo: !$.model.localSlowMo }),
    StepChanged: ($: Context, { stepKey }: typeof StageMessage.cases.StepChanged.Type) => {
      const { props } = $;
      if (stepKey !== props.stepKey || stepKey === $.model.requestedStep) {
        return $.model;
      }
      const cached = StageClips.getCachedArtClip(props.clipKey) !== undefined;
      const previousKey =
        props.reducedMotion || props.paused || $.model.loadedKey === props.clipKey
          ? null
          : $.model.loadedKey;
      const next = $.evolve({
        requestedStep: stepKey,
        loadedKey: cached ? props.clipKey : null,
        loadFailed: false,
        elapsedMs: 0,
        transitionMs: previousKey === null ? TRANSITION_MS : 0,
        previousKey,
        previousSeconds: $.model.elapsedMs / 1000,
        yawDeg: $.model.hasCustomYaw ? $.model.yawDeg : defaultYawForClip(props.clipKey),
      });
      const preload = (props.preload ?? []).filter(
        (item) => !StageClips.getCachedArtClip(item.clipKey),
      );
      if (cached && preload.length === 0) {
        return next;
      }
      return next.run(
        LoadMannequinClipCommand.make({ ...props, preload }).pipe(
          Command.map((result) => StageMessage.ClipLoaded({ ...result, stepKey })),
        ),
      );
    },
    ClipLoaded: (
      $: Context,
      { clipKey, stepKey, loaded }: typeof StageMessage.cases.ClipLoaded.Type,
    ) => {
      if ($.props.stepKey !== stepKey || $.props.clipKey !== clipKey) {
        return $.model;
      }
      return $.evolve({
        loadedKey: loaded ? clipKey : null,
        loadFailed: !loaded,
        yawDeg: $.model.hasCustomYaw ? $.model.yawDeg : defaultYawForClip(clipKey),
      });
    },
    Ticked: ($: Context, { stepKey, deltaMs }: typeof StageMessage.cases.Ticked.Type) =>
      stepKey !== $.props.stepKey || $.props.paused || $.props.reducedMotion
        ? $.model
        : $.evolve({
            elapsedMs: $.model.elapsedMs + deltaMs * (isSlowMo($.props, $.model) ? 0.5 : 1),
            transitionMs: Math.min(TRANSITION_MS, $.model.transitionMs + deltaMs),
          }),
    RotatedCamera: ($: Context) =>
      $.evolve({
        yawDeg: FigureGeometry.normalizeOrbitYaw($.model.yawDeg + ROTATE_STEP_DEG),
        dragStartYaw: null,
        dragStartDx: 0,
        hasCustomYaw: true,
      }),
    OrbitStarted: ($: Context, { startDx }: typeof StageMessage.cases.OrbitStarted.Type) =>
      $.evolve({
        dragStartYaw: $.model.yawDeg,
        dragStartDx: startDx,
        hasCustomYaw: true,
      }),
    OrbitMoved: ($: Context, { dx, width }: typeof StageMessage.cases.OrbitMoved.Type) => {
      const baseYaw = $.model.dragStartYaw ?? $.model.yawDeg;
      return $.evolve({
        yawDeg: FigureGeometry.orbitYaw(baseYaw, dx - $.model.dragStartDx, width),
        hasCustomYaw: true,
      });
    },
    OrbitEnded: ($: Context) => $.evolve({ dragStartYaw: null, dragStartDx: 0 }),
  },
};

function buildClipInput(step: PlaybackStep): LoadClipInput {
  const clip = StageClips.clipSpec(step);
  return { ...clip, clipKey: StageClips.cacheKeyFor(clip) };
}

export function buildStageProps(
  step: PlaybackStep,
  paused: boolean,
  extras?: {
    readonly slowMo?: boolean;
    readonly canToggleSlowMo?: boolean;
    readonly reducedMotion?: boolean;
    readonly nextStep?: PlaybackStep | null;
    readonly compact?: boolean;
    readonly size?: StageSize;
    readonly badgeLabel?: string;
    readonly preloadSteps?: ReadonlyArray<PlaybackStep>;
    readonly liveCadenceRpm?: number | null;
  },
): typeof StageProps.Type {
  const primary = buildClipInput(step);
  const pending = [...(extras?.preloadSteps ?? []), ...(extras?.nextStep ? [extras.nextStep] : [])];
  const preload = [
    ...new Map(
      pending
        .map(buildClipInput)
        .filter((item) => item.clipKey !== primary.clipKey)
        .map((item) => [item.clipKey, item]),
    ).values(),
  ];

  return {
    ...primary,
    title: step.title,
    paused,
    stepKey: JSON.stringify([step.id, step.index, primary.clipKey]),
    slowMo: extras?.slowMo ?? false,
    canToggleSlowMo: extras?.canToggleSlowMo ?? false,
    reducedMotion: extras?.reducedMotion ?? false,
    ...(preload.length > 0 ? { preload } : {}),
    ...(extras?.liveCadenceRpm === undefined ? {} : { liveCadenceRpm: extras.liveCadenceRpm }),
    ...(extras?.compact === undefined ? {} : { compact: extras.compact }),
    ...(extras?.size === undefined ? {} : { size: extras.size }),
    ...(extras?.badgeLabel === undefined ? {} : { badgeLabel: extras.badgeLabel }),
  };
}
