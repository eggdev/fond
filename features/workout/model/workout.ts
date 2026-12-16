import * as CmdAdjust from '@features/workout/model/cmd-adjust';
import * as CmdComplete from '@features/workout/model/cmd-complete';
import * as CmdGenerate from '@features/workout/model/cmd-generate';
import * as CmdHealthDay from '@features/workout/model/cmd-health-day';
import * as CmdLoadContext from '@features/workout/model/cmd-load-context';
import * as CmdSaveEquipment from '@features/workout/model/cmd-save-equipment';
import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import * as Queries from '@features/workout/model/workout-queries';
import * as WorkoutSync from '@features/workout/model/workout-sync';
import type { Update } from '@repo/application/ui/update';
import type { LiveWorkoutState } from '@repo/workout/types/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import { Option, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

export const ViewMode = Schema.Literals(['today', 'player', 'gear']);
export type ViewMode = typeof ViewMode.Type;

export const Model = Schema.Struct({
  viewMode: ViewMode,
  todayDate: Schema.String,
  query: Schema.String,
  searchOpen: Schema.Boolean,
  previewIndex: Schema.Int,
  selectedStepId: Schema.NullOr(Schema.String),
  constraintText: Schema.String,
  adjustDrawerOpen: Schema.Boolean,
  busyAction: Schema.NullOr(Schema.Literals(['generating', 'adjusting', 'completing'])),
  errorMessage: Schema.NullOr(Schema.String),
  statusNotice: Schema.NullOr(Schema.String),
  lastSwaps: Schema.Array(Queries.SwapSummarySchema),
  voiceEnabled: Schema.Boolean,
  liveState: Schema.NullOr(WorkoutTypes.LiveWorkoutStateSchema),
  activeQueuedWorkoutId: Schema.NullOr(Schema.String),
  seedCounter: Schema.Int,
  appliedRemoteUpdatedAt: Schema.NullOr(Schema.String),
});
export type WorkoutModelState = typeof Model.Type;

export const Message = UiSchema.TaggedEnum({
  LoadedContext: { todayDate: Schema.String, shouldAutoQueue: Schema.Boolean },
  SwitchedView: { mode: ViewMode },
  UpdatedQuery: { query: Schema.String },
  ToggledSearch: { open: Schema.Boolean },
  CycledPreview: { delta: Schema.Int, total: Schema.Int },
  OpenedStep: { id: Schema.String },
  ClosedStep: {},
  UpdatedConstraint: { text: Schema.String },
  ClickedGenerate: { archetype: Schema.optional(WorkoutTypes.WorkoutArchetypeSchema) },
  ClickedAdjust: {
    queuedWorkoutId: Schema.String,
    prompt: Schema.optional(Schema.String),
  },
  MutationSettled: {
    result: CmdGenerate.WorkoutMutationResult,
    silent: Schema.optional(Schema.Boolean),
  },
  DismissedAlert: {},
  StartedWorkout: {
    queuedWorkoutId: Schema.String,
    steps: Schema.Array(WorkoutTypes.PlaybackStepSchema),
    resumeIndex: Schema.optional(Schema.Int),
  },
  SyncedFromRemote: {
    queuedWorkoutId: Schema.String,
    stateJson: Schema.String,
    updatedAt: Schema.String,
  },
  ToggledPause: {},
  CompletedRepStep: {},
  ClickedNextStep: {},
  ClickedPreviousStep: {},
  Ticked: { deltaMs: Schema.Number },
  ToggledVoice: { enabled: Schema.Boolean },
  ToggledAdjustDrawer: { open: Schema.Boolean },
  ClickedFinishWorkout: {
    queuedWorkoutId: Schema.String,
    date: Schema.String,
    archetype: WorkoutTypes.WorkoutArchetypeSchema,
    title: Schema.String,
    durationMinutes: Schema.Int,
    shortened: Schema.Boolean,
    planJson: Schema.String,
  },
  CompletedSession: { ok: Schema.Boolean },
  UpdatedEquipment: {
    item: Schema.String,
    count: Schema.Int,
    weightsJson: Schema.String,
    note: Schema.String,
  },
  ClickedHealthActiveDay: {},
  RecordedHealthDay: { ok: Schema.Boolean },
});
export type WorkoutMessage = typeof Message.Type;

export const workoutDefinition = {
  name: 'WorkoutScreen',
  queries: {
    sync: { query: Queries.WorkoutSnapshotQuery, args: () => ({}), restore: false as const },
  },
  props: Schema.Struct({
    initialDate: Schema.optional(Schema.String),
  }),
  model: Model,
  message: Message,
};

const Definition = Component.define(workoutDefinition);
type Context = Update<typeof Definition>;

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

function makeLiveSyncCommand(queuedWorkoutId: string, state: LiveWorkoutState) {
  return CmdSyncLive.SyncLivePlaybackCommand.make({
    queuedWorkoutId,
    status: syncStatusFor(state),
    stepIndex: state.currentStepIndex,
    stateJson: JSON.stringify(state),
    controllerDevice: 'web',
  }).pipe(Command.asNoop);
}

const decodeLiveState = Schema.decodeUnknownOption(WorkoutTypes.LiveWorkoutStateSchema);

export const WorkoutLayer = WorkoutSync.WorkoutSyncLayer;

export const workoutLogic = {
  init: Definition.init(($) =>
    $.set({
      viewMode: 'today',
      todayDate: $.props.initialDate ?? '',
      query: '',
      searchOpen: false,
      previewIndex: 0,
      selectedStepId: null,
      constraintText: '',
      adjustDrawerOpen: false,
      busyAction: null,
      errorMessage: null,
      statusNotice: null,
      lastSwaps: [],
      voiceEnabled: true,
      liveState: null,
      activeQueuedWorkoutId: null,
      seedCounter: 0,
      appliedRemoteUpdatedAt: null,
    }).run(
      CmdLoadContext.LoadWorkoutContextCommand.make(
        $.props.initialDate === undefined ? {} : { overrideDate: $.props.initialDate },
      ).pipe(
        Command.map((res) =>
          Message.LoadedContext({
            todayDate: res.todayDate,
            shouldAutoQueue: res.shouldAutoQueue,
          }),
        ),
      ),
    ),
  ),

  subscriptions: Definition.subscriptions(({ model }) => [
    model.viewMode === 'player' &&
      model.liveState !== null &&
      model.liveState.status === 'running' &&
      Subscription.make('workout-player-clock', model.liveState.sessionId, () =>
        Stream.tick('1 second').pipe(Stream.as(Message.Ticked({ deltaMs: 1000 }))),
      ),
  ]),

  update: {
    LoadedContext: (
      $: Context,
      { todayDate, shouldAutoQueue }: typeof Message.cases.LoadedContext.Type,
    ) => {
      if (!shouldAutoQueue || $.model.busyAction !== null) {
        return $.evolve({ todayDate });
      }
      return $.evolve({ todayDate, busyAction: 'generating', errorMessage: null }).run(
        CmdGenerate.GenerateWorkoutCommand.make({ date: todayDate }).pipe(
          Command.map((result) => Message.MutationSettled({ result, silent: true })),
        ),
      );
    },

    SwitchedView: ($: Context, { mode }: typeof Message.cases.SwitchedView.Type) =>
      $.evolve({
        viewMode: mode,
        searchOpen: false,
        selectedStepId: null,
        adjustDrawerOpen: false,
        statusNotice: null,
        errorMessage: null,
      }).viewTransition(['fond-workout-roll']),

    UpdatedQuery: ($: Context, { query }: typeof Message.cases.UpdatedQuery.Type) =>
      $.evolve({ query }),

    ToggledSearch: ($: Context, { open }: typeof Message.cases.ToggledSearch.Type) =>
      $.evolve({ searchOpen: open, ...(open ? {} : { query: '' }) }),

    CycledPreview: ($: Context, { delta, total }: typeof Message.cases.CycledPreview.Type) => {
      if (total <= 0) {
        return $.model;
      }
      const next = ($.model.previewIndex + delta + total) % total;
      return $.evolve({ previewIndex: next });
    },

    OpenedStep: ($: Context, { id }: typeof Message.cases.OpenedStep.Type) =>
      $.evolve({ selectedStepId: id }),

    ClosedStep: ($: Context) => $.evolve({ selectedStepId: null }),

    UpdatedConstraint: ($: Context, { text }: typeof Message.cases.UpdatedConstraint.Type) =>
      $.evolve({ constraintText: text, errorMessage: null }),

    ClickedGenerate: ($: Context, { archetype }: typeof Message.cases.ClickedGenerate.Type) => {
      if ($.model.busyAction !== null) {
        return $.model;
      }
      const nextSeed = $.model.seedCounter + 1;
      const date = $.model.todayDate || '2026-01-01';
      return $.evolve({
        busyAction: 'generating',
        errorMessage: null,
        statusNotice: null,
        seedCounter: nextSeed,
      }).run(
        CmdGenerate.GenerateWorkoutCommand.make({
          date,
          seedOffset: nextSeed,
          ...(archetype === undefined ? {} : { archetype }),
        }).pipe(Command.map((result) => Message.MutationSettled({ result }))),
      );
    },

    ClickedAdjust: (
      $: Context,
      { queuedWorkoutId, prompt }: typeof Message.cases.ClickedAdjust.Type,
    ) => {
      if ($.model.busyAction !== null) {
        return $.model;
      }
      const text = (prompt ?? $.model.constraintText).trim();
      return $.evolve({
        constraintText: text,
        busyAction: 'adjusting',
        errorMessage: null,
        statusNotice: null,
      }).run(
        CmdAdjust.AdjustWorkoutCommand.make({
          queuedWorkoutId,
          constraintText: text,
          ...($.model.liveState === null
            ? {}
            : { liveStateJson: JSON.stringify($.model.liveState) }),
        }).pipe(Command.map((result) => Message.MutationSettled({ result }))),
      );
    },

    MutationSettled: (
      $: Context,
      { result, silent }: typeof Message.cases.MutationSettled.Type,
    ) => {
      if (!result.ok) {
        return $.evolve({
          busyAction: null,
          errorMessage: result.message,
          statusNotice: null,
        });
      }
      const nextLive =
        $.model.liveState !== null && result.updatedSteps !== undefined
          ? PlaybackReducer.reduceLiveWorkoutState($.model.liveState, {
              type: 'applyLiveSwap',
              newSteps: result.updatedSteps,
            })
          : $.model.liveState;
      return $.evolve({
        busyAction: null,
        errorMessage: null,
        statusNotice: silent === true ? null : result.message,
        lastSwaps: [...result.swaps],
        constraintText: '',
        adjustDrawerOpen: false,
        liveState: nextLive,
      });
    },

    DismissedAlert: ($: Context) => $.evolve({ errorMessage: null, statusNotice: null }),

    StartedWorkout: (
      $: Context,
      { queuedWorkoutId, steps, resumeIndex }: typeof Message.cases.StartedWorkout.Type,
    ) => {
      const canResume =
        $.model.liveState !== null &&
        $.model.activeQueuedWorkoutId === queuedWorkoutId &&
        $.model.liveState.status !== 'completed' &&
        resumeIndex === undefined;
      if (canResume && $.model.liveState !== null) {
        const resumed =
          $.model.liveState.status === 'paused'
            ? PlaybackReducer.reduceLiveWorkoutState($.model.liveState, { type: 'resume' })
            : $.model.liveState;
        return $.evolve({
          viewMode: 'player',
          liveState: resumed,
          errorMessage: null,
          statusNotice: null,
        })
          .viewTransition(['fond-workout-roll'])
          .run(makeLiveSyncCommand(queuedWorkoutId, resumed));
      }
      const created = PlaybackReducer.createLiveWorkoutState(queuedWorkoutId, steps);
      const started = PlaybackReducer.reduceLiveWorkoutState(
        created,
        resumeIndex !== undefined && resumeIndex > 0
          ? { type: 'jumpTo', stepIndex: resumeIndex }
          : { type: 'start' },
      );
      return $.evolve({
        viewMode: 'player',
        activeQueuedWorkoutId: queuedWorkoutId,
        liveState: started,
        selectedStepId: null,
        errorMessage: null,
        statusNotice: null,
      })
        .viewTransition(['fond-workout-roll'])
        .run(makeLiveSyncCommand(queuedWorkoutId, started));
    },

    SyncedFromRemote: (
      $: Context,
      { queuedWorkoutId, stateJson, updatedAt }: typeof Message.cases.SyncedFromRemote.Type,
    ) => {
      try {
        const parsed = decodeLiveState(JSON.parse(stateJson));
        if (Option.isNone(parsed)) {
          return $.model;
        }
        return $.evolve({
          viewMode: 'player',
          activeQueuedWorkoutId: queuedWorkoutId,
          liveState: parsed.value,
          appliedRemoteUpdatedAt: updatedAt,
          statusNotice: 'Synced live session from another device.',
        }).viewTransition(['fond-workout-roll']);
      } catch {
        return $.model;
      }
    },

    ToggledPause: ($: Context) => {
      if ($.model.liveState === null || $.model.activeQueuedWorkoutId === null) {
        return $.model;
      }
      const next = PlaybackReducer.reduceLiveWorkoutState($.model.liveState, {
        type: $.model.liveState.status === 'paused' ? 'resume' : 'pause',
      });
      return $.evolve({ liveState: next }).run(
        makeLiveSyncCommand($.model.activeQueuedWorkoutId, next),
      );
    },

    CompletedRepStep: ($: Context) => {
      if ($.model.liveState === null || $.model.activeQueuedWorkoutId === null) {
        return $.model;
      }
      const next = PlaybackReducer.reduceLiveWorkoutState($.model.liveState, {
        type: 'completeRepStep',
      });
      return $.evolve({ liveState: next }).run(
        makeLiveSyncCommand($.model.activeQueuedWorkoutId, next),
      );
    },

    ClickedNextStep: ($: Context) => {
      if ($.model.liveState === null || $.model.activeQueuedWorkoutId === null) {
        return $.model;
      }
      const next = PlaybackReducer.reduceLiveWorkoutState($.model.liveState, { type: 'next' });
      return $.evolve({ liveState: next }).run(
        makeLiveSyncCommand($.model.activeQueuedWorkoutId, next),
      );
    },

    ClickedPreviousStep: ($: Context) => {
      if ($.model.liveState === null || $.model.activeQueuedWorkoutId === null) {
        return $.model;
      }
      const next = PlaybackReducer.reduceLiveWorkoutState($.model.liveState, { type: 'previous' });
      return $.evolve({ liveState: next }).run(
        makeLiveSyncCommand($.model.activeQueuedWorkoutId, next),
      );
    },

    Ticked: ($: Context, { deltaMs }: typeof Message.cases.Ticked.Type) => {
      if ($.model.liveState === null) {
        return $.model;
      }
      const prev = $.model.liveState;
      const next = PlaybackReducer.reduceLiveWorkoutState(prev, { type: 'tick', deltaMs });
      const changedStepOrStatus =
        next.currentStepIndex !== prev.currentStepIndex || next.status !== prev.status;
      if (changedStepOrStatus && $.model.activeQueuedWorkoutId !== null) {
        return $.evolve({ liveState: next }).run(
          makeLiveSyncCommand($.model.activeQueuedWorkoutId, next),
        );
      }
      return $.evolve({ liveState: next });
    },

    ToggledVoice: ($: Context, { enabled }: typeof Message.cases.ToggledVoice.Type) =>
      $.evolve({ voiceEnabled: enabled }),

    ToggledAdjustDrawer: ($: Context, { open }: typeof Message.cases.ToggledAdjustDrawer.Type) =>
      $.evolve({ adjustDrawerOpen: open }),

    ClickedFinishWorkout: ($: Context, payload: typeof Message.cases.ClickedFinishWorkout.Type) => {
      if ($.model.busyAction !== null) {
        return $.model;
      }
      return $.evolve({ busyAction: 'completing', errorMessage: null }).run(
        CmdComplete.CompleteWorkoutCommand.make({
          queuedWorkoutId: payload.queuedWorkoutId,
          date: payload.date,
          archetype: payload.archetype,
          title: payload.title,
          durationMinutes: payload.durationMinutes,
          shortened: payload.shortened,
          planJson: payload.planJson,
          ...($.model.liveState === null
            ? {}
            : { liveStateJson: JSON.stringify($.model.liveState) }),
        }).pipe(Command.map((ok) => Message.CompletedSession({ ok }))),
      );
    },

    CompletedSession: ($: Context) =>
      $.evolve({
        busyAction: null,
        viewMode: 'today',
        liveState: null,
        activeQueuedWorkoutId: null,
        adjustDrawerOpen: false,
        statusNotice: 'Workout logged. Streak updated.',
      }),

    UpdatedEquipment: ($: Context, payload: typeof Message.cases.UpdatedEquipment.Type) =>
      $.evolve({ statusNotice: 'Household gear saved.' }).run(
        CmdSaveEquipment.SaveEquipmentCommand.make(payload).pipe(Command.asNoop),
      ),

    ClickedHealthActiveDay: ($: Context) => {
      const date = $.model.todayDate || '2026-01-01';
      return $.evolve({ errorMessage: null }).run(
        CmdHealthDay.RecordHealthActiveDayCommand.make({ date }).pipe(
          Command.map((ok) => Message.RecordedHealthDay({ ok })),
        ),
      );
    },

    RecordedHealthDay: ($: Context) =>
      $.evolve({ statusNotice: 'Apple Health active day logged to your streak.' }),
  },
};
