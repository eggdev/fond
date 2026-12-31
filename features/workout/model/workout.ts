import * as CmdAdjust from '@features/workout/model/cmd-adjust';
import * as CmdAthPackage from '@features/workout/model/cmd-ath-package';
import * as CmdAudioCoach from '@features/workout/model/cmd-audio-coach';
import * as CmdComplete from '@features/workout/model/cmd-complete';
import * as CmdGenerate from '@features/workout/model/cmd-generate';
import * as CmdHealthDay from '@features/workout/model/cmd-health-day';
import * as CmdHealthProfile from '@features/workout/model/cmd-health-profile';
import * as CmdLiveClock from '@features/workout/model/cmd-live-clock';
import * as CmdLoadContext from '@features/workout/model/cmd-load-context';
import * as CmdPelotonSensors from '@features/workout/model/cmd-peloton-sensors';
import * as CmdSaveEquipment from '@features/workout/model/cmd-save-equipment';
import * as CmdSaveSchedule from '@features/workout/model/cmd-save-schedule';
import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import * as CmdWatchLive from '@features/workout/model/cmd-watch-live';
import * as WorkoutAgent from '@features/workout/model/workout-agent';
import * as BikeStats from '@features/workout/model/workout-bike-stats';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as WorkoutSync from '@features/workout/model/workout-sync';
import type { Update } from '@repo/application/ui/update';
import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import { Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

export const ViewMode = Schema.Literals(['today', 'player', 'streak', 'gear', 'settings']);
export type ViewMode = typeof ViewMode.Type;

export type AgentChatEntry = WorkoutAgent.AgentChatEntry;

export const QuickActionIdSchema = Schema.Literals([
  'add_gear',
  'adjust_workout',
  'new_workout',
  'pilates_workout',
  'log_active_day',
  'track_meal',
  'add_grocery',
  'add_recipe',
]);

export const Model = Schema.Struct({
  viewMode: ViewMode,
  todayDate: Schema.String,
  awaitingPlan: Schema.Boolean,
  query: Schema.String,
  searchOpen: Schema.Boolean,
  quickActionsOpen: Schema.Boolean,
  agentDraft: Schema.String,
  agentMessages: Schema.Array(WorkoutAgent.AgentChatEntrySchema),
  previewIndex: Schema.Int,
  historyPage: Schema.Int,
  studioDark: Schema.Boolean,
  stageSlowMo: Schema.Boolean,
  todayAdjustOpen: Schema.Boolean,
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
  healthStatus: CmdHealthProfile.HealthAuthStatusSchema,
  healthDays: Schema.Array(CmdHealthProfile.HealthDaySummarySchema),
  healthBusy: Schema.Boolean,
  goals: CmdHealthProfile.PersonalGoalsSchema,
  editingGearItem: Schema.NullOr(Schema.String),
  expandedGearItem: Schema.NullOr(Schema.String),
  gearCategory: Schema.Literals(['all', 'weights', 'bands', 'cardio', 'mobility']),
  gearCustomWeightInput: Schema.String,
  gearNoteDraft: Schema.String,
  addGearOpen: Schema.Boolean,
  customGearName: Schema.String,
  customGearStyle: Schema.String,
  customGearWeightsInput: Schema.String,
  customGearNote: Schema.String,
  weightSheetOpen: Schema.Boolean,
  weightInput: Schema.String,
  targetWeightInput: Schema.String,
  ath: CmdAthPackage.AthUiStateSchema,
});
export type WorkoutModelState = typeof Model.Type;

export const Message = UiSchema.TaggedEnum({
  LoadedContext: CmdLoadContext.LoadedContextResult.fields,
  SwitchedView: { mode: ViewMode },
  UpdatedQuery: { query: Schema.String },
  ToggledSearch: { open: Schema.Boolean },
  ToggledQuickActions: { open: Schema.Boolean },
  UpdatedAgentDraft: { text: Schema.String },
  SubmittedAgentPrompt: {
    prompt: Schema.optional(Schema.String),
    queuedWorkoutId: Schema.optional(Schema.String),
  },
  TriggeredQuickAction: { actionId: QuickActionIdSchema },
  CycledPreview: { delta: Schema.Int, total: Schema.Int },
  SelectedPreview: { index: Schema.Int },
  ChangedHistoryPage: { page: Schema.Int },
  ToggledStudioTheme: {},
  ToggledStageSlowMo: {},
  ToggledTodayAdjust: {},
  OpenedStep: { id: Schema.String },
  ClosedStep: {},
  UpdatedConstraint: { text: Schema.String },
  ClickedGenerate: {
    archetype: Schema.optional(WorkoutTypes.WorkoutArchetypeSchema),
    rideStyle: Schema.optional(WorkoutTypes.RideClassStyleSchema),
  },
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
  RemoteLiveUpdated: CmdSyncLive.RemoteLiveUpdateSchema.fields,
  ProjectedJoinClock: CmdSyncLive.LiveClockSampleSchema.fields,
  ToggledPause: {},
  CompletedRepStep: {},
  ClickedNextStep: {},
  ClickedPreviousStep: {},
  Ticked: { deltaMs: Schema.Number },
  PelotonTicked: { deltaMs: Schema.Number },
  PelotonSampled: {
    reading: BikeTelemetry.PelotonSensorReadingSchema,
    deltaMs: Schema.Number,
  },
  ClickedConnectBike: {},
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
  LoadedHealthProfile: { result: CmdHealthProfile.HealthProfileResultSchema },
  ClickedLinkHealth: {},
  ClickedSyncHealth: {},
  ClickedOpenHealthSettings: {},
  UpdatedGoals: {
    goals: CmdHealthProfile.PersonalGoalsSchema,
    notice: Schema.optional(Schema.String),
  },
  ToggledScheduleWeekday: {
    day: Schema.Int,
    currentDays: Schema.Array(Schema.Int),
  },
  OpenedGearEditor: {
    item: Schema.String,
    detailNote: Schema.optional(Schema.String),
  },
  ClosedGearEditor: {},
  ToggledExpandGear: { item: Schema.String },
  SelectedGearCategory: {
    category: Schema.Literals(['all', 'weights', 'bands', 'cardio', 'mobility']),
  },
  UpdatedGearCustomWeight: { text: Schema.String },
  SubmittedGearCustomWeight: {
    item: Schema.String,
    count: Schema.Int,
    currentWeights: Schema.Array(Schema.Number),
    note: Schema.String,
  },
  UpdatedGearNoteDraft: { text: Schema.String },
  SavedGearNoteDraft: {
    item: Schema.String,
    count: Schema.Int,
    weightsJson: Schema.String,
    style: Schema.String,
  },
  ToggledAddGear: { open: Schema.Boolean },
  UpdatedCustomGearName: { name: Schema.String },
  UpdatedCustomGearStyle: { style: Schema.String },
  UpdatedCustomGearWeights: { text: Schema.String },
  UpdatedCustomGearNote: { note: Schema.String },
  SubmittedCustomGear: {},
  OpenedWeightSheet: {},
  ClosedWeightSheet: {},
  UpdatedWeightInput: { text: Schema.String },
  UpdatedTargetWeightInput: { text: Schema.String },
  SubmittedWeight: {},
  AthUi: {
    kind: Schema.Literals([
      'export',
      'pick-file',
      'open-paste',
      'close-paste',
      'discard-paste',
      'draft',
      'submit-paste',
    ]),
    text: Schema.optional(Schema.String),
  },
  SettledAthPackage: { result: CmdAthPackage.AthPackageActionResultSchema },
});
export type WorkoutMessage = typeof Message.Type;

const WorkoutEvent = UiSchema.TaggedEnum({ ChangedStudio: { dark: Schema.Boolean } });

export const workoutDefinition = {
  events: WorkoutEvent,
  name: 'WorkoutScreen',
  queries: {
    sync: { query: Queries.WorkoutSnapshotQuery, args: () => ({}), restore: false as const },
  },
  props: Schema.Struct({
    initialDate: Schema.optional(Schema.String),
    initialStudioDark: Schema.optional(Schema.Boolean),
  }),
  model: Model,
  message: Message,
};

const Definition = Component.define(workoutDefinition);
type Context = Update<typeof Definition>;

function recordActiveDay($: Context) {
  const date = $.model.todayDate;
  if (!date) {
    return $.model;
  }
  return $.evolve({ quickActionsOpen: false, errorMessage: null }).run(
    CmdHealthDay.RecordHealthActiveDayCommand.make({ date }).pipe(
      Command.map((ok) => Message.RecordedHealthDay({ ok })),
    ),
  );
}

function generateSession(
  $: Context,
  { archetype, rideStyle }: Omit<typeof Message.cases.ClickedGenerate.Type, '_tag'>,
) {
  if ($.model.busyAction !== null || !$.model.todayDate) {
    return $.model;
  }
  if ($.model.liveState !== null && $.model.liveState.status !== 'completed') {
    return $.evolve({
      quickActionsOpen: false,
      errorMessage:
        'A workout is in progress. Open Today and finish it before starting a new session.',
    });
  }
  const nextSeed = $.model.seedCounter + 1;
  return $.evolve({
    quickActionsOpen: false,
    viewMode: 'today',
    busyAction: 'generating',
    previewIndex: 0,
    errorMessage: null,
    statusNotice: null,
    seedCounter: nextSeed,
  }).run(
    CmdGenerate.GenerateWorkoutCommand.make({
      date: $.model.todayDate,
      seedOffset: nextSeed,
      ...(archetype === undefined ? {} : { archetype }),
      ...(rideStyle === undefined ? {} : { rideStyle }),
    }).pipe(Command.map((result) => Message.MutationSettled({ result }))),
  );
}

function makeHealthProfileCommand(
  args: Parameters<typeof CmdHealthProfile.HealthProfileCommand.make>[0],
) {
  return CmdHealthProfile.HealthProfileCommand.make(args).pipe(
    Command.map((result) => Message.LoadedHealthProfile({ result })),
  );
}

function makePelotonCommand(action: 'start' | 'poll' | 'request-permission', deltaMs = 0) {
  return CmdPelotonSensors.PelotonSensorCommand.make({ action }).pipe(
    Command.map((reading) => Message.PelotonSampled({ reading, deltaMs })),
  );
}

function runLiveAction(
  $: Context,
  action: PlaybackReducer.LiveWorkoutAction,
  opts?: Parameters<typeof CmdSyncLive.computeLiveActionStep>[2],
) {
  const res = CmdSyncLive.computeLiveActionStep($.model, action, opts);
  if (res === null) {
    return $.model;
  }
  const next = $.evolve({ liveState: res.liveState });
  return res.cmds.length > 0 ? next.run(...res.cmds) : next;
}

export const WorkoutLayer = WorkoutSync.WorkoutSyncLayer;

export const workoutLogic = {
  init: Definition.init(($) =>
    $.set({
      viewMode: 'today',
      todayDate: $.props.initialDate ?? '',
      awaitingPlan: false,
      query: '',
      searchOpen: false,
      quickActionsOpen: false,
      agentDraft: '',
      agentMessages: [],
      previewIndex: 0,
      historyPage: 1,
      studioDark: $.props.initialStudioDark ?? false,
      stageSlowMo: false,
      todayAdjustOpen: false,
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
      healthStatus: { available: false, authorized: false, status: 'unavailable' },
      healthDays: [],
      healthBusy: false,
      goals: HealthBridge.DEFAULT_PERSONAL_GOALS,
      editingGearItem: null,
      expandedGearItem: null,
      gearCategory: 'all',
      gearCustomWeightInput: '',
      gearNoteDraft: '',
      addGearOpen: false,
      customGearName: '',
      customGearStyle: 'Standard',
      customGearWeightsInput: '',
      customGearNote: '',
      weightSheetOpen: false,
      weightInput: '',
      targetWeightInput: '',
      ath: CmdAthPackage.INITIAL_ATH_UI_STATE,
    }).run(
      CmdLoadContext.LoadWorkoutContextCommand.make(
        $.props.initialDate === undefined ? {} : { overrideDate: $.props.initialDate },
      ).pipe(Command.map((res) => Message.LoadedContext(res))),
      makeHealthProfileCommand(
        $.props.initialDate === undefined
          ? { action: 'load' }
          : { action: 'load', date: $.props.initialDate },
      ),
      CmdWatchLive.WatchLivePlaybackCommand.make({}).pipe(
        Command.map((update) => Message.RemoteLiveUpdated(update)),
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
    model.viewMode === 'player' &&
      BikeStats.isActiveRideWorkout(model.liveState) &&
      Subscription.make('workout-peloton-telemetry', model.liveState?.sessionId ?? 'ride', () =>
        Stream.tick(`${BikeStats.PELOTON_POLL_INTERVAL_MS} millis`).pipe(
          Stream.as(Message.PelotonTicked({ deltaMs: BikeStats.PELOTON_POLL_INTERVAL_MS })),
        ),
      ),
  ]),

  update: ($: Context, message: WorkoutMessage) =>
    Message.match(message, {
      LoadedContext: ({ todayDate, shouldAutoQueue, awaitingPlan, voiceEnabled }) => {
        const voicePatch = voiceEnabled === undefined ? {} : { voiceEnabled };
        if (!shouldAutoQueue || $.model.busyAction !== null) {
          return $.evolve({ todayDate, awaitingPlan, ...voicePatch });
        }
        return $.evolve({
          todayDate,
          awaitingPlan,
          ...voicePatch,
          busyAction: 'generating',
          errorMessage: null,
        }).run(
          CmdGenerate.GenerateWorkoutCommand.make({ date: todayDate }).pipe(
            Command.map((result) => Message.MutationSettled({ result, silent: true })),
          ),
        );
      },

      SwitchedView: ({ mode }) => {
        const leavingPlayer = $.model.viewMode === 'player' && mode !== 'player';
        const leavingRide = leavingPlayer && BikeStats.hasRideSteps($.model.liveState?.steps ?? []);
        const next = $.evolve({
          viewMode: mode,
          searchOpen: false,
          selectedStepId: null,
          adjustDrawerOpen: false,
          todayAdjustOpen: false,
          editingGearItem: null,
          expandedGearItem: null,
          gearCustomWeightInput: '',
          addGearOpen: false,
          weightSheetOpen: false,
          statusNotice: null,
          errorMessage: null,
        }).viewTransition(['fond-workout-roll']);
        const cmds = [
          ...(leavingPlayer ? [CmdAudioCoach.stopCoachAudioCommand] : []),
          ...(leavingRide ? [CmdPelotonSensors.stopPelotonCommand] : []),
          ...(mode === 'settings' && $.model.todayDate
            ? [makeHealthProfileCommand({ action: 'load', date: $.model.todayDate })]
            : []),
        ];
        return cmds.length > 0 ? next.run(...cmds) : next;
      },

      UpdatedQuery: ({ query }) => $.evolve({ query }),

      ToggledSearch: ({ open }) => $.evolve({ searchOpen: open, ...(open ? {} : { query: '' }) }),

      CycledPreview: ({ delta, total }) => {
        if (total <= 0) {
          return $.model;
        }
        const next = ($.model.previewIndex + delta + total) % total;
        return $.evolve({ previewIndex: next });
      },

      SelectedPreview: ({ index }) => $.evolve({ previewIndex: Math.max(0, index) }),

      ChangedHistoryPage: ({ page }) => $.evolve({ historyPage: Math.max(1, page) }),

      ToggledStudioTheme: () => {
        const dark = !$.model.studioDark;
        return $.evolve({ studioDark: dark }).emit(WorkoutEvent.ChangedStudio({ dark }));
      },

      ToggledStageSlowMo: () => $.evolve({ stageSlowMo: !$.model.stageSlowMo }),

      ToggledTodayAdjust: () => $.evolve({ todayAdjustOpen: !$.model.todayAdjustOpen }),

      OpenedStep: ({ id }) => $.evolve({ selectedStepId: id }),

      ClosedStep: () => $.evolve({ selectedStepId: null }),

      UpdatedConstraint: ({ text }) => $.evolve({ constraintText: text, errorMessage: null }),

      ClickedGenerate: (payload) => generateSession($, payload),

      ClickedAdjust: ({ queuedWorkoutId, prompt }) => {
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
            ...CmdAdjust.liveInput($.model, queuedWorkoutId),
          }).pipe(Command.map((result) => Message.MutationSettled({ result }))),
        );
      },

      MutationSettled: ({ result, silent }) => {
        if (!result.ok) {
          return $.evolve({
            busyAction: null,
            errorMessage: result.message,
            statusNotice: null,
            agentMessages: WorkoutAgent.appendMutationChatReply(
              $.model.agentMessages,
              $.model.quickActionsOpen,
              false,
              result.message,
              0,
            ),
            ...($.model.viewMode === 'today' ? { todayAdjustOpen: true } : {}),
          });
        }
        const rawNextLive =
          $.model.liveState !== null &&
          result.updatedSteps !== undefined &&
          $.model.activeQueuedWorkoutId === result.adjustedWorkoutId
            ? PlaybackReducer.reduceLiveWorkoutState($.model.liveState, {
                type: 'applyLiveSwap',
                newSteps: Helpers.hydratePlaybackSteps(result.updatedSteps),
              })
            : $.model.liveState;
        const audio =
          rawNextLive !== null && rawNextLive !== $.model.liveState
            ? CmdAudioCoach.drainAudio(
                $.model.voiceEnabled && $.model.viewMode === 'player',
                rawNextLive,
              )
            : { liveState: rawNextLive, command: null };
        const settled = $.evolve({
          busyAction: null,
          errorMessage: null,
          statusNotice: silent === true ? null : result.message,
          lastSwaps: [...result.swaps],
          constraintText: '',
          adjustDrawerOpen: false,
          todayAdjustOpen: false,
          liveState: audio.liveState,
          agentMessages: WorkoutAgent.appendMutationChatReply(
            $.model.agentMessages,
            $.model.quickActionsOpen,
            true,
            result.message,
            result.swaps.length,
          ),
        });
        const liveSwapped = audio.liveState !== null && audio.liveState !== $.model.liveState;
        const cmds = [
          ...(liveSwapped && $.model.activeQueuedWorkoutId !== null && audio.liveState !== null
            ? [CmdSyncLive.makeLiveSyncCommand($.model.activeQueuedWorkoutId, audio.liveState)]
            : []),
          ...(audio.command ? [audio.command] : []),
        ];
        return cmds.length > 0 ? settled.run(...cmds) : settled;
      },

      DismissedAlert: () => $.evolve({ errorMessage: null, statusNotice: null }),

      StartedWorkout: ({ queuedWorkoutId, steps, resumeIndex }) => {
        const hydratedSteps = Helpers.hydratePlaybackSteps(steps);
        const { resumed, liveState: rawLive } = BikeStats.resolveStartedWorkout(
          $.model.liveState,
          $.model.activeQueuedWorkoutId,
          queuedWorkoutId,
          hydratedSteps,
          resumeIndex,
        );
        const { liveState, command: audioCmd } = CmdAudioCoach.drainAudio(
          $.model.voiceEnabled,
          rawLive,
        );
        return $.evolve({
          viewMode: 'player',
          liveState,
          ...(resumed ? {} : { activeQueuedWorkoutId: queuedWorkoutId, selectedStepId: null }),
          errorMessage: null,
          statusNotice: null,
        })
          .viewTransition(['fond-workout-roll'])
          .run(
            CmdSyncLive.makeLiveSyncCommand(queuedWorkoutId, liveState),
            ...(audioCmd ? [audioCmd] : []),
            ...(BikeStats.hasRideSteps(liveState.steps) ? [makePelotonCommand('start')] : []),
          );
      },

      SyncedFromRemote: ({ queuedWorkoutId, stateJson, updatedAt }) => {
        const hydrated = CmdSyncLive.hydrateJoinedLiveState(stateJson);
        if (hydrated === null) {
          return $.model;
        }
        return $.evolve({
          viewMode: 'player',
          activeQueuedWorkoutId: queuedWorkoutId,
          liveState: hydrated,
          appliedRemoteUpdatedAt: updatedAt,
          statusNotice: 'Synced live session from another device.',
        })
          .viewTransition(['fond-workout-roll'])
          .run(
            CmdLiveClock.ReadLiveClockCommand.make({}).pipe(
              Command.map((clock) => Message.ProjectedJoinClock(clock)),
            ),
            ...(BikeStats.isActiveRideWorkout(hydrated) ? [makePelotonCommand('start')] : []),
          );
      },

      ProjectedJoinClock: ({ nowMs }) => {
        const projected = CmdSyncLive.projectJoinedLiveState(
          $.model.liveState,
          $.model.appliedRemoteUpdatedAt,
          nowMs,
        );
        return projected === $.model.liveState ? $.model : $.evolve({ liveState: projected });
      },

      RemoteLiveUpdated: (update) => {
        const result = CmdSyncLive.applyRemoteLiveToModel($.model, update);
        if (result === null) {
          return $.model;
        }
        const next = $.evolve(result.patch);
        return result.cmds.length > 0 ? next.run(...result.cmds) : next;
      },

      ToggledPause: () => {
        const resuming = $.model.liveState?.status === 'paused';
        return runLiveAction($, { type: resuming ? 'resume' : 'pause' }, { stopAudio: !resuming });
      },

      CompletedRepStep: () => runLiveAction($, { type: 'completeRepStep' }, { detect: true }),

      ClickedNextStep: () => runLiveAction($, { type: 'next' }, { detect: true, stopRide: true }),

      ClickedPreviousStep: () => runLiveAction($, { type: 'previous' }),

      Ticked: ({ deltaMs }) =>
        runLiveAction(
          $,
          { type: 'tick', deltaMs },
          { detect: true, stopRide: true, requireId: false, periodicSync: true },
        ),

      PelotonTicked: ({ deltaMs }) =>
        BikeStats.isActiveRideWorkout($.model.liveState)
          ? $.run(makePelotonCommand('poll', deltaMs))
          : $.model,

      PelotonSampled: ({ reading, deltaMs }) => {
        if ($.model.liveState === null) {
          return $.model;
        }
        const { nextLive, shouldSyncRemote } = BikeStats.applyPelotonSample(
          $.model.liveState,
          reading,
          deltaMs,
        );
        if (nextLive === $.model.liveState) {
          return $.model;
        }
        return shouldSyncRemote && $.model.activeQueuedWorkoutId !== null
          ? $.evolve({ liveState: nextLive }).run(
              CmdSyncLive.makeLiveSyncCommand($.model.activeQueuedWorkoutId, nextLive),
            )
          : $.evolve({ liveState: nextLive });
      },

      ClickedConnectBike: () => $.run(makePelotonCommand('request-permission')),

      ToggledVoice: ({ enabled }) =>
        $.evolve({ voiceEnabled: enabled }).run(
          CmdAudioCoach.setVoiceCoachEnabledCommand(
            enabled,
            enabled && $.model.viewMode === 'player',
          ),
        ),

      ToggledAdjustDrawer: ({ open }) => $.evolve({ adjustDrawerOpen: open }),

      ClickedFinishWorkout: (payload) => {
        if ($.model.busyAction !== null) {
          return $.model;
        }
        const recordedActiveKcal = BikeStats.recordedActiveKcalFromLive($.model.liveState);
        return $.evolve({ busyAction: 'completing', errorMessage: null }).run(
          CmdComplete.CompleteWorkoutCommand.make({
            ...payload,
            ...(recordedActiveKcal === undefined ? {} : { recordedActiveKcal }),
            ...($.model.liveState === null
              ? {}
              : { liveStateJson: JSON.stringify($.model.liveState) }),
          }).pipe(Command.map((ok) => Message.CompletedSession({ ok }))),
          CmdAudioCoach.stopCoachAudioCommand,
          ...(BikeStats.hasRideSteps($.model.liveState?.steps ?? [])
            ? [CmdPelotonSensors.stopPelotonCommand]
            : []),
        );
      },

      CompletedSession: () =>
        $.evolve({
          busyAction: null,
          viewMode: 'today',
          liveState: null,
          activeQueuedWorkoutId: null,
          adjustDrawerOpen: false,
          statusNotice: 'Workout logged. Streak updated.',
        }).run(CmdAudioCoach.stopCoachAudioCommand),

      UpdatedEquipment: (payload) =>
        $.evolve({
          errorMessage: null,
          ...(payload.count === 0 && $.model.expandedGearItem === payload.item
            ? { expandedGearItem: null }
            : {}),
          ...(payload.count === 0 && $.model.editingGearItem === payload.item
            ? { editingGearItem: null }
            : {}),
        }).run(CmdSaveEquipment.SaveEquipmentCommand.make(payload).pipe(Command.asNoop)),

      ClickedHealthActiveDay: () => recordActiveDay($),

      RecordedHealthDay: () =>
        $.evolve({ statusNotice: 'Apple Health active day logged to your streak.' }),

      LoadedHealthProfile: ({ result }) =>
        $.evolve({
          healthStatus: result.status,
          healthDays: [...result.days],
          goals: result.goals,
          healthBusy: false,
          ...(result.notice === null ? {} : { statusNotice: result.notice }),
        }),

      ClickedLinkHealth: () =>
        $.model.healthBusy || !$.model.todayDate
          ? $.model
          : $.evolve({ healthBusy: true, errorMessage: null, statusNotice: null }).run(
              makeHealthProfileCommand({ action: 'link', date: $.model.todayDate }),
            ),

      ClickedSyncHealth: () =>
        $.model.healthBusy || !$.model.todayDate
          ? $.model
          : $.evolve({ healthBusy: true, errorMessage: null, statusNotice: null }).run(
              makeHealthProfileCommand({ action: 'sync', date: $.model.todayDate }),
            ),

      ClickedOpenHealthSettings: () =>
        $.model.healthBusy || !$.model.todayDate
          ? $.model
          : $.evolve({ healthBusy: true, errorMessage: null, statusNotice: null }).run(
              makeHealthProfileCommand({ action: 'open-settings' }),
            ),

      UpdatedGoals: ({ goals, notice }) =>
        $.evolve({
          goals,
          ...(notice === undefined ? {} : { statusNotice: notice }),
        }).run(
          CmdHealthProfile.HealthProfileCommand.make({ action: 'save-goals', goals }).pipe(
            Command.asNoop,
          ),
        ),

      ToggledScheduleWeekday: ({ day, currentDays }) => {
        const exists = currentDays.includes(day);
        const next = exists ? currentDays.filter((d) => d !== day) : [...currentDays, day];
        if (next.length === 0) {
          return $.evolve({ statusNotice: 'Keep at least one scheduled training day.' });
        }
        return $.evolve({ statusNotice: 'Weekly training schedule updated.' }).run(
          CmdSaveSchedule.SaveScheduleWeekdaysCommand.make({ weekdays: next }).pipe(Command.asNoop),
        );
      },

      OpenedGearEditor: ({ item, detailNote }) =>
        $.evolve({
          editingGearItem: item,
          gearNoteDraft: detailNote ?? '',
          gearCustomWeightInput: '',
          errorMessage: null,
        }),

      ClosedGearEditor: () =>
        $.evolve({
          editingGearItem: null,
          gearCustomWeightInput: '',
          errorMessage: null,
        }),

      ToggledExpandGear: ({ item }) =>
        $.evolve({
          expandedGearItem: $.model.expandedGearItem === item ? null : item,
          gearCustomWeightInput: '',
          errorMessage: null,
        }),

      SelectedGearCategory: ({ category }) => $.evolve({ gearCategory: category }),

      UpdatedGearCustomWeight: ({ text }) =>
        $.evolve({ gearCustomWeightInput: text, errorMessage: null }),

      SubmittedGearCustomWeight: (payload) => {
        const parsed = Helpers.parseCustomWeightLb($.model.gearCustomWeightInput);
        if (parsed === null) {
          return $.evolve({ errorMessage: 'Enter a valid weight in lb (e.g. 17.5 or 45).' });
        }
        const merged = [...new Set([...payload.currentWeights, parsed])].toSorted((a, b) => a - b);
        return $.evolve({ gearCustomWeightInput: '', errorMessage: null }).run(
          CmdSaveEquipment.SaveEquipmentCommand.make({
            item: payload.item,
            count: Math.max(1, payload.count),
            weightsJson: JSON.stringify(merged),
            note: payload.note,
          }).pipe(Command.asNoop),
        );
      },

      UpdatedGearNoteDraft: ({ text }) => $.evolve({ gearNoteDraft: text }),

      SavedGearNoteDraft: (payload) => {
        const note = Helpers.formatGearNote(payload.style, $.model.gearNoteDraft);
        return $.evolve({
          editingGearItem: null,
          gearCustomWeightInput: '',
          errorMessage: null,
        }).run(
          CmdSaveEquipment.SaveEquipmentCommand.make({
            item: payload.item,
            count: payload.count,
            weightsJson: payload.weightsJson,
            note,
          }).pipe(Command.asNoop),
        );
      },

      ToggledAddGear: ({ open }) =>
        $.evolve({
          addGearOpen: open,
          errorMessage: null,
          ...(open
            ? {}
            : {
                customGearName: '',
                customGearStyle: 'Standard',
                customGearWeightsInput: '',
                customGearNote: '',
              }),
        }),
      UpdatedCustomGearName: ({ name }) => $.evolve({ customGearName: name, errorMessage: null }),
      UpdatedCustomGearStyle: ({ style }) => $.evolve({ customGearStyle: style }),
      UpdatedCustomGearWeights: ({ text }) => $.evolve({ customGearWeightsInput: text }),
      UpdatedCustomGearNote: ({ note }) => $.evolve({ customGearNote: note }),
      SubmittedCustomGear: () => {
        const res = CmdSaveEquipment.resolveCustomGearSubmission({
          name: $.model.customGearName,
          style: $.model.customGearStyle,
          weightsInput: $.model.customGearWeightsInput,
          note: $.model.customGearNote,
        });
        if (!res.ok) {
          return $.evolve({ errorMessage: res.message });
        }
        return $.evolve({
          addGearOpen: false,
          customGearName: '',
          customGearStyle: 'Standard',
          customGearWeightsInput: '',
          customGearNote: '',
          errorMessage: null,
        }).run(
          CmdSaveEquipment.SaveEquipmentCommand.make({
            item: res.item,
            count: 1,
            weightsJson: res.weightsJson,
            note: res.note,
          }).pipe(Command.asNoop),
        );
      },

      OpenedWeightSheet: () =>
        $.evolve({
          weightSheetOpen: true,
          ...CmdHealthProfile.computeWeightSheetDrafts($.model.healthDays, $.model.goals),
        }),

      ClosedWeightSheet: () => $.evolve({ weightSheetOpen: false }),

      UpdatedWeightInput: ({ text }) => $.evolve({ weightInput: text, errorMessage: null }),

      UpdatedTargetWeightInput: ({ text }) =>
        $.evolve({ targetWeightInput: text, errorMessage: null }),

      SubmittedWeight: () => {
        const outcome = CmdHealthProfile.resolveWeightSubmission(
          $.model.weightInput,
          $.model.targetWeightInput,
          $.model.goals,
        );
        if (outcome.kind === 'error') {
          return $.evolve({ errorMessage: outcome.message });
        }
        if (outcome.kind === 'goal-only') {
          return $.evolve({
            weightSheetOpen: false,
            goals: outcome.goals,
            errorMessage: null,
            statusNotice: 'Weight goal updated.',
          }).run(
            CmdHealthProfile.HealthProfileCommand.make({
              action: 'save-goals',
              goals: outcome.goals,
            }).pipe(Command.asNoop),
          );
        }
        const date = $.model.todayDate;
        if (!date) {
          return $.evolve({ errorMessage: 'Your workout day is loading. Try again in a moment.' });
        }
        return $.evolve({
          weightSheetOpen: false,
          goals: outcome.goals,
          errorMessage: null,
        }).run(
          makeHealthProfileCommand({
            action: 'log-weight',
            weightLb: outcome.weightLb,
            date,
            goals: outcome.goals,
          }),
        );
      },

      ToggledQuickActions: ({ open }) => $.evolve({ quickActionsOpen: open, errorMessage: null }),

      AthUi: ({ kind, text }) => {
        const cur = $.model.ath;
        if (kind === 'open-paste' || kind === 'close-paste' || kind === 'discard-paste') {
          return $.evolve({
            ath: {
              ...cur,
              importOpen: kind === 'open-paste',
              importError: null,
              ...(kind === 'discard-paste' ? { importDraft: '' } : {}),
            },
          });
        }
        if (kind === 'draft') {
          return $.evolve({ ath: { ...cur, importDraft: text ?? '', importError: null } });
        }
        if (cur.busy || (kind === 'submit-paste' && cur.importDraft.trim().length === 0)) {
          return $.model;
        }
        let action: 'export' | 'import-file' | 'import-text' = 'import-text';
        if (kind === 'export') {
          action = 'export';
        } else if (kind === 'pick-file') {
          action = 'import-file';
        }
        return $.evolve({ ath: { ...cur, busy: true, importError: null }, errorMessage: null }).run(
          CmdAthPackage.AthPackageCommand.make({
            action,
            todayDate: $.model.todayDate,
            ...(action === 'import-text' ? { rawText: cur.importDraft } : {}),
          }).pipe(Command.map((result) => Message.SettledAthPackage({ result }))),
        );
      },
      SettledAthPackage: ({ result }) => {
        const shouldOpenPaste =
          result.error !== null && result.error.startsWith('File picker is unavailable');
        return $.evolve({
          ath: {
            ...$.model.ath,
            busy: false,
            ...(result.ok && !result.cancelled ? { importOpen: false, importDraft: '' } : {}),
            ...(shouldOpenPaste ? { importOpen: true } : {}),
            importError: result.error,
          },
          healthDays: [...result.days],
          goals: result.goals,
          ...(result.notice === null ? {} : { statusNotice: result.notice }),
        });
      },

      UpdatedAgentDraft: ({ text }) => $.evolve({ agentDraft: text, errorMessage: null }),

      SubmittedAgentPrompt: ({ prompt, queuedWorkoutId }) => {
        const resolved = WorkoutAgent.resolveAgentPromptSubmission(
          $.model.agentMessages,
          prompt ?? $.model.agentDraft,
          queuedWorkoutId,
        );
        if (resolved.kind === 'empty') {
          return $.model;
        }
        if (resolved.kind === 'adjust') {
          return $.evolve({
            agentDraft: '',
            agentMessages: resolved.messages,
            busyAction: 'adjusting',
            errorMessage: null,
          }).run(
            CmdAdjust.AdjustWorkoutCommand.make({
              queuedWorkoutId: resolved.queuedWorkoutId,
              constraintText: resolved.text,
              ...CmdAdjust.liveInput($.model, resolved.queuedWorkoutId),
            }).pipe(Command.map((result) => Message.MutationSettled({ result }))),
          );
        }
        if (resolved.kind === 'open_add_gear') {
          return $.evolve({
            agentDraft: '',
            agentMessages: resolved.messages,
            quickActionsOpen: false,
            viewMode: 'gear',
            addGearOpen: true,
          });
        }
        return $.evolve({ agentDraft: '', agentMessages: resolved.messages });
      },

      TriggeredQuickAction: ({ actionId }) => {
        if (actionId === 'add_gear') {
          return $.evolve({
            quickActionsOpen: false,
            viewMode: 'gear',
            addGearOpen: true,
            errorMessage: null,
          });
        }
        if (actionId === 'adjust_workout') {
          return $.evolve({
            quickActionsOpen: false,
            viewMode: 'today',
            adjustDrawerOpen: true,
            todayAdjustOpen: true,
            errorMessage: null,
          });
        }
        if (actionId === 'new_workout') {
          return generateSession($, {});
        }
        if (actionId === 'pilates_workout') {
          return generateSession($, { archetype: 'pilates_core' });
        }
        if (actionId === 'log_active_day') {
          return recordActiveDay($);
        }
        const actionDef = Helpers.QUICK_ACTIONS.find((entry) => entry.id === actionId);
        const seed = actionDef?.promptSeed ?? '';
        return $.evolve({
          agentDraft: seed,
          errorMessage: null,
        });
      },
    }),
};
