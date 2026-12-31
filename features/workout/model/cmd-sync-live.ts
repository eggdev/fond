import * as CmdAudioCoach from '@features/workout/model/cmd-audio-coach';
import * as CmdPelotonSensors from '@features/workout/model/cmd-peloton-sensors';
import * as BikeStats from '@features/workout/model/workout-bike-stats';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import type { LiveWorkoutState } from '@repo/workout/types/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as PelotonBridge from '@repo/workout/ui/peloton-bridge';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import type { Layer } from 'effect';
import { Clock, Effect, Option, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { Command } from 'effect/ui';

const decodeLiveState = Schema.decodeUnknownOption(WorkoutTypes.LiveWorkoutStateSchema);

function makeRuntimeClientId(): string {
  try {
    return `client-${SecureRandom.uuidV4Unsafe()}`;
  } catch {
    return 'client-local';
  }
}

const RUNTIME_CLIENT_ID = makeRuntimeClientId();

export function currentSyncClientId(): string {
  return RUNTIME_CLIENT_ID;
}

export function stampLiveStateJson(stateJson: string, nowMs: number, clientId: string): string {
  try {
    const parsed = decodeLiveState(JSON.parse(stateJson));
    if (Option.isNone(parsed)) {
      return stateJson;
    }
    const stamped: LiveWorkoutState = {
      ...parsed.value,
      syncedAtMs: nowMs,
      originClientId: clientId,
    };
    return JSON.stringify(stamped);
  } catch {
    return stateJson;
  }
}

export function resolveControllerDevice(): 'peloton' | 'web' {
  return PelotonBridge.readPelotonSensorStatus().available ? 'peloton' : 'web';
}

export function shouldSyncLiveStep(
  activeQueuedWorkoutId: string | null,
  liveState: LiveWorkoutState,
  changed: boolean,
  requireId: boolean,
  periodicSync: boolean,
): boolean {
  if (activeQueuedWorkoutId === null) {
    return false;
  }
  if (requireId || changed) {
    return true;
  }
  const isController =
    liveState.originClientId === undefined || liveState.originClientId === RUNTIME_CLIENT_ID;
  return (
    periodicSync &&
    isController &&
    liveState.status === 'running' &&
    liveState.totalElapsedMs > 0 &&
    liveState.totalElapsedMs % 10_000 < 1000
  );
}

export class SyncLivePlaybackCommand extends Command.Service<SyncLivePlaybackCommand>()(
  'workout/SyncLivePlaybackCommand',
  {
    args: {
      queuedWorkoutId: Schema.String,
      status: Schema.Literals(['ready', 'playing', 'paused', 'finished']),
      stepIndex: Schema.Int,
      stateJson: Schema.String,
      controllerDevice: Schema.Literals(['phone', 'peloton', 'tablet', 'web']),
    },
    success: Schema.Boolean,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<SyncLivePlaybackCommand, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => (args) =>
        Effect.gen(function* () {
          const snapshot = Queries.readPoolSnapshot(pool);
          if (
            args.status !== 'finished' &&
            snapshot.livePlayback !== null &&
            snapshot.livePlayback.queuedWorkoutId === args.queuedWorkoutId &&
            snapshot.livePlayback.status === 'finished'
          ) {
            return false;
          }
          const nowMs = yield* Clock.currentTimeMillis;
          const stampedJson = stampLiveStateJson(args.stateJson, nowMs, RUNTIME_CLIENT_ID);
          pool.run(Contract.syncLivePlayback, {
            id: snapshot.livePlayback?.id ?? `live-${snapshot.spaceId}`,
            spaceId: snapshot.spaceId,
            activeUserId: snapshot.userId,
            queuedWorkoutId: args.queuedWorkoutId,
            status: args.status,
            stepIndex: Math.max(0, args.stepIndex),
            stateJson: stampedJson,
            controllerDevice: args.controllerDevice,
          });
          return true;
        }),
    ),
  );
}

export const RemoteLiveUpdateSchema = Schema.Struct({
  queuedWorkoutId: Schema.String,
  status: Schema.Literals(['ready', 'playing', 'paused', 'finished']),
  stateJson: Schema.String,
  updatedAt: Schema.String,
  nowMs: Schema.Number,
  localClientId: Schema.String,
});
export type RemoteLiveUpdate = typeof RemoteLiveUpdateSchema.Type;

export const LiveClockSampleSchema = Schema.Struct({
  nowMs: Schema.Number,
  localClientId: Schema.String,
});

function syncStatusFor(state: LiveWorkoutState): 'ready' | 'playing' | 'paused' | 'finished' {
  if (state.status === 'completed') {
    return 'finished';
  }
  if (state.status === 'paused') {
    return 'paused';
  }
  if (state.status === 'idle') {
    return 'ready';
  }
  return 'playing';
}

export function makeLiveSyncCommand(queuedWorkoutId: string, state: LiveWorkoutState) {
  return SyncLivePlaybackCommand.make({
    queuedWorkoutId,
    status: syncStatusFor(state),
    stepIndex: state.currentStepIndex,
    stateJson: JSON.stringify(state),
    controllerDevice: resolveControllerDevice(),
  }).pipe(Command.asNoop);
}

export function computeLiveActionStep(
  model: {
    readonly liveState: LiveWorkoutState | null;
    readonly activeQueuedWorkoutId: string | null;
    readonly voiceEnabled: boolean;
  },
  action: PlaybackReducer.LiveWorkoutAction,
  opts?: {
    readonly detect?: boolean;
    readonly stopAudio?: boolean;
    readonly stopRide?: boolean;
    readonly requireId?: boolean;
    readonly periodicSync?: boolean;
  },
) {
  const { liveState, activeQueuedWorkoutId, voiceEnabled } = model;
  const requireId = opts?.requireId !== false;
  if (liveState === null || (requireId && activeQueuedWorkoutId === null)) {
    return null;
  }
  const step = CmdAudioCoach.stepLivePlayback(
    liveState,
    action,
    voiceEnabled,
    opts?.detect === true,
  );
  const nextLiveState: LiveWorkoutState = requireId
    ? { ...step.liveState, originClientId: RUNTIME_CLIENT_ID }
    : step.liveState;
  const shouldSync = shouldSyncLiveStep(
    activeQueuedWorkoutId,
    nextLiveState,
    step.changed,
    requireId,
    opts?.periodicSync === true,
  );
  const trailAudio = opts?.stopAudio === true ? CmdAudioCoach.stopCoachAudioCommand : step.audioCmd;
  const stopRide =
    opts?.stopRide === true && step.completed && BikeStats.hasRideSteps(nextLiveState.steps);
  const cmds = [
    ...(shouldSync && activeQueuedWorkoutId !== null
      ? [makeLiveSyncCommand(activeQueuedWorkoutId, nextLiveState)]
      : []),
    ...(trailAudio === null ? [] : [trailAudio]),
    ...(stopRide ? [CmdPelotonSensors.stopPelotonCommand] : []),
  ];
  return { liveState: nextLiveState, cmds };
}

export function decodeRemoteLiveState(stateJson: string): LiveWorkoutState | null {
  try {
    const parsed = decodeLiveState(JSON.parse(stateJson));
    return Option.isSome(parsed) ? parsed.value : null;
  } catch {
    return null;
  }
}

export function parseRemoteAnchorMs(updatedAt: string): number | undefined {
  const parsed = Date.parse(updatedAt);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export type RemoteSyncOutcome =
  | { readonly kind: 'noop' }
  | { readonly kind: 'finished' }
  | {
      readonly kind: 'updated';
      readonly liveState: LiveWorkoutState;
      readonly stepTransitioned: boolean;
      readonly paused: boolean;
    };

export function resolveRemoteLiveUpdate(
  local: LiveWorkoutState | null,
  activeQueuedWorkoutId: string | null,
  update: RemoteLiveUpdate,
): RemoteSyncOutcome {
  if (local === null || activeQueuedWorkoutId !== update.queuedWorkoutId) {
    return { kind: 'noop' };
  }
  const decoded = decodeRemoteLiveState(update.stateJson);
  if (decoded?.originClientId !== undefined && decoded.originClientId === update.localClientId) {
    return { kind: 'noop' };
  }
  if (update.status === 'finished') {
    return { kind: 'finished' };
  }
  if (decoded === null) {
    return { kind: 'noop' };
  }
  const remoteUpdatedAtMs = parseRemoteAnchorMs(update.updatedAt);
  const merged = PlaybackReducer.mergeRemoteLiveWorkoutState(local, decoded, {
    nowMs: update.nowMs,
    ...(remoteUpdatedAtMs === undefined ? {} : { remoteUpdatedAtMs }),
    localClientId: update.localClientId,
  });
  if (!merged.changed) {
    return { kind: 'noop' };
  }
  return {
    kind: 'updated',
    liveState: merged.state,
    stepTransitioned: merged.stepTransitioned,
    paused: merged.paused,
  };
}

export function hydrateJoinedLiveState(stateJson: string): LiveWorkoutState | null {
  const decoded = decodeRemoteLiveState(stateJson);
  if (decoded === null) {
    return null;
  }
  return {
    ...decoded,
    steps: Helpers.hydratePlaybackSteps(decoded.steps),
    pendingAudioQueue: [],
  };
}

export function projectJoinedLiveState(
  liveState: LiveWorkoutState | null,
  appliedRemoteUpdatedAt: string | null,
  nowMs: number,
): LiveWorkoutState | null {
  if (liveState === null) {
    return null;
  }
  const anchorMs = parseRemoteAnchorMs(appliedRemoteUpdatedAt ?? '');
  return PlaybackReducer.projectLiveWorkoutState(liveState, anchorMs, nowMs);
}

type RemoteModelUpdate = {
  readonly patch: {
    readonly viewMode?: 'today';
    readonly liveState?: LiveWorkoutState | null;
    readonly activeQueuedWorkoutId?: string | null;
    readonly adjustDrawerOpen?: boolean;
    readonly appliedRemoteUpdatedAt: string;
    readonly statusNotice?: string;
  };
  readonly cmds: ReadonlyArray<
    typeof CmdAudioCoach.stopCoachAudioCommand | typeof CmdPelotonSensors.stopPelotonCommand
  >;
};

export function applyRemoteLiveToModel(
  model: {
    readonly viewMode: string;
    readonly voiceEnabled: boolean;
    readonly liveState: LiveWorkoutState | null;
    readonly activeQueuedWorkoutId: string | null;
  },
  update: RemoteLiveUpdate,
): RemoteModelUpdate | null {
  const outcome = resolveRemoteLiveUpdate(model.liveState, model.activeQueuedWorkoutId, update);
  if (outcome.kind === 'noop') {
    if (model.liveState !== null && model.activeQueuedWorkoutId === update.queuedWorkoutId) {
      return { patch: { appliedRemoteUpdatedAt: update.updatedAt }, cmds: [] };
    }
    return null;
  }
  if (outcome.kind === 'finished') {
    const wasRide = BikeStats.hasRideSteps(model.liveState?.steps ?? []);
    return {
      patch: {
        viewMode: 'today',
        liveState: null,
        activeQueuedWorkoutId: null,
        adjustDrawerOpen: false,
        appliedRemoteUpdatedAt: update.updatedAt,
        statusNotice: 'Workout completed on another device.',
      },
      cmds: [
        CmdAudioCoach.stopCoachAudioCommand,
        ...(wasRide ? [CmdPelotonSensors.stopPelotonCommand] : []),
      ],
    };
  }
  const hydrated: LiveWorkoutState = {
    ...outcome.liveState,
    steps: Helpers.hydratePlaybackSteps(outcome.liveState.steps),
  };
  const audio = CmdAudioCoach.drainAudio(
    model.voiceEnabled && model.viewMode === 'player' && !outcome.paused,
    hydrated,
    { stepTransitioned: outcome.stepTransitioned, completed: hydrated.status === 'completed' },
  );
  const stopRide = hydrated.status === 'completed' && BikeStats.hasRideSteps(hydrated.steps);
  const audioCmd = outcome.paused ? CmdAudioCoach.stopCoachAudioCommand : audio.command;
  return {
    patch: { liveState: audio.liveState, appliedRemoteUpdatedAt: update.updatedAt },
    cmds: [
      ...(audioCmd === null ? [] : [audioCmd]),
      ...(stopRide ? [CmdPelotonSensors.stopPelotonCommand] : []),
    ],
  };
}
