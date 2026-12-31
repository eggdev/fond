import * as CmdGenerate from '@features/workout/model/cmd-generate';
import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as StreakMath from '@repo/workout/types/streak-math';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import type { Layer } from 'effect';
import { Clock, Effect, Option, Schema } from 'effect';
import { Command } from 'effect/ui';

/** A household can have a different plan open from the one being edited. */
export function liveInput(
  model: {
    readonly activeQueuedWorkoutId: string | null;
    readonly liveState: WorkoutTypes.LiveWorkoutState | null;
  },
  queuedWorkoutId: string,
) {
  return model.activeQueuedWorkoutId === queuedWorkoutId && model.liveState !== null
    ? { liveStateJson: JSON.stringify(model.liveState) }
    : {};
}

function syncSwappedLiveState(
  pool: Client.SyncClient,
  snapshot: Queries.WorkoutSyncSnapshot,
  queuedWorkoutId: string,
  steps: ReadonlyArray<PlaybackStep>,
  liveStateJson: string | undefined,
  nowMs: number,
): void {
  if (!liveStateJson) {
    return;
  }
  try {
    const parsedLive = Schema.decodeUnknownOption(WorkoutTypes.LiveWorkoutStateSchema)(
      JSON.parse(liveStateJson),
    );
    if (Option.isNone(parsedLive)) {
      return;
    }
    const swapped = PlaybackReducer.reduceLiveWorkoutState(parsedLive.value, {
      type: 'applyLiveSwap',
      newSteps: steps,
    });
    const stampedJson = CmdSyncLive.stampLiveStateJson(
      JSON.stringify(swapped),
      nowMs,
      CmdSyncLive.currentSyncClientId(),
    );
    pool.run(Contract.syncLivePlayback, {
      id: snapshot.livePlayback?.id ?? `live-${snapshot.spaceId}`,
      spaceId: snapshot.spaceId,
      activeUserId: snapshot.userId,
      queuedWorkoutId,
      status: swapped.status === 'paused' ? 'paused' : 'playing',
      stepIndex: swapped.currentStepIndex,
      stateJson: stampedJson,
      controllerDevice: CmdSyncLive.resolveControllerDevice(),
    });
  } catch {
    // Live sync update is best-effort if the serialized state was stale.
  }
}

function redeemShortenTokenIfNeeded(
  pool: Client.SyncClient,
  snapshot: Queries.WorkoutSyncSnapshot,
  date: string,
  wantsShorten: boolean,
  availableTokens: number,
): void {
  if (!wantsShorten) {
    return;
  }
  const { streak } = snapshot;
  pool.run(Contract.saveStreak, {
    id: streak?.id ?? `streak-${snapshot.userId}`,
    userId: snapshot.userId,
    consecutiveScheduledCount: streak?.consecutiveScheduledCount ?? 0,
    earnedShortenTokens: Math.max(0, availableTokens - 1),
    totalCompleted: streak?.totalCompleted ?? 0,
    scheduledWeekdaysJson:
      streak?.scheduledWeekdaysJson ?? StreakMath.DEFAULT_SCHEDULED_WEEKDAYS_JSON,
    lastEvaluatedDate: streak?.lastEvaluatedDate ?? null,
    completedDatesJson: streak?.completedDatesJson ?? '[]',
    action: 'redeem-shorten',
    actionDate: date,
  });
}

function failMutation(message: string): CmdGenerate.WorkoutMutationResultType {
  return { ok: false, message, swaps: [] };
}

export class AdjustWorkoutCommand extends Command.Service<AdjustWorkoutCommand>()(
  'workout/AdjustWorkoutCommand',
  {
    args: {
      queuedWorkoutId: Schema.String,
      constraintText: Schema.String,
      liveStateJson: Schema.optional(Schema.String),
    },
    success: CmdGenerate.WorkoutMutationResult,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<
    AdjustWorkoutCommand,
    never,
    ClientSync | WorkoutApi.WorkoutApi
  > = this.toLayer(
    Effect.gen(function* () {
      const pool = yield* Client.ClientSync;
      const api = yield* WorkoutApi.WorkoutApi;
      return (args) =>
        Effect.gen(function* () {
          const trimmed = args.constraintText.trim();
          if (trimmed.length === 0) {
            return failMutation('Enter a constraint such as "my calf is sore" or "no jumping".');
          }
          const snapshot = Queries.readPoolSnapshot(pool);
          const target = snapshot.queuedWorkouts.find((item) => item.id === args.queuedWorkoutId);
          if (!target) {
            return failMutation(
              'No queued workout is available to adjust. Open Today and generate a session.',
            );
          }
          const wantsShorten = Helpers.requestsLowEnergyShorten(trimmed);
          const availableTokens = snapshot.streak?.earnedShortenTokens ?? 0;
          if (wantsShorten && availableTokens < 1) {
            return failMutation(
              'Earn a short session by completing 3 consecutive scheduled workouts. Try another adjustment or open Gear to check your streak.',
            );
          }
          const envelope = Helpers.decodePlanEnvelope(target.planJson);
          if (!envelope) {
            return failMutation(
              'This workout plan could not be read. Try generating a fresh session.',
            );
          }
          const response = yield* api.adjust({
            plan: envelope.plan,
            householdEquipment: Helpers.equipmentFromRecords(snapshot.equipment),
            constraintText: trimmed,
          });
          if (!response.ok) {
            return failMutation(response.message);
          }
          const { plan, steps } = response;
          const swaps = [...response.swaps];
          redeemShortenTokenIfNeeded(pool, snapshot, target.date, wantsShorten, availableTokens);

          const durationMinutes = Math.max(
            5,
            Math.round(plan.estimatedSeconds / 60) || Math.round(plan.targetMinutes),
          );
          const priorConstraints = Helpers.parseConstraintsList(target.constraintsJson);

          pool.run(Contract.saveQueuedWorkout, {
            id: target.id,
            userId: target.userId,
            date: target.date,
            archetype: plan.archetype,
            title: plan.title,
            durationMinutes,
            status: target.status,
            shortened: target.shortened || wantsShorten,
            planJson: Helpers.encodePlanEnvelope(plan, steps),
            constraintsJson: JSON.stringify([...priorConstraints, trimmed]),
          });

          const nowMs = yield* Clock.currentTimeMillis;
          syncSwappedLiveState(pool, snapshot, target.id, steps, args.liveStateJson, nowMs);

          const swapText =
            swaps.length > 0
              ? `Updated plan (${swaps.length} exercise ${swaps.length === 1 ? 'swap' : 'swaps'}).`
              : `Updated plan for "${trimmed}".`;

          return {
            ok: true,
            message: swapText,
            swaps,
            adjustedWorkoutId: target.id,
            updatedSteps: [...steps],
          };
        });
    }),
  );
}
