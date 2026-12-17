import * as CmdAdjust from '@features/workout/model/cmd-adjust';
import * as CmdComplete from '@features/workout/model/cmd-complete';
import * as CmdGenerate from '@features/workout/model/cmd-generate';
import * as CmdHealthDay from '@features/workout/model/cmd-health-day';
import * as CmdHealthProfile from '@features/workout/model/cmd-health-profile';
import * as CmdLoadContext from '@features/workout/model/cmd-load-context';
import * as CmdSaveEquipment from '@features/workout/model/cmd-save-equipment';
import * as CmdSaveSchedule from '@features/workout/model/cmd-save-schedule';
import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as WorkoutSync from '@features/workout/model/workout-sync';
import type { Update } from '@repo/application/ui/update';
import * as CoachCharacter from '@repo/workout/types/coach-character';
import type { LiveWorkoutState } from '@repo/workout/types/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as CoachStorage from '@repo/workout/ui/coach-character-storage';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import { Option, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

export const ViewMode = Schema.Literals(['today', 'player', 'streak', 'gear', 'settings', 'coach']);
export type ViewMode = typeof ViewMode.Type;

export const CoachCreatorTabSchema = Schema.Literals(['body', 'hair', 'outfit', 'gear', 'motion']);
export type CoachCreatorTab = typeof CoachCreatorTabSchema.Type;

export const CoachPreviewMotionSchema = Schema.Literals(['squat', 'ride', 'plank']);
export type CoachPreviewMotion = typeof CoachPreviewMotionSchema.Type;

export const AgentChatEntrySchema = Schema.Struct({
  id: Schema.String,
  role: Schema.Literals(['user', 'assistant']),
  text: Schema.String,
  tag: Schema.NullOr(Schema.String),
});
export type AgentChatEntry = typeof AgentChatEntrySchema.Type;

export const QuickActionIdSchema = Schema.Literals([
  'add_gear',
  'adjust_workout',
  'new_workout',
  'log_active_day',
  'track_meal',
  'add_grocery',
  'add_recipe',
]);

export const Model = Schema.Struct({
  viewMode: ViewMode,
  todayDate: Schema.String,
  query: Schema.String,
  searchOpen: Schema.Boolean,
  quickActionsOpen: Schema.Boolean,
  agentDraft: Schema.String,
  agentMessages: Schema.Array(AgentChatEntrySchema),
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
  coachCharacter: CoachCharacter.CoachCharacterConfigSchema,
  coachCreatorTab: CoachCreatorTabSchema,
  coachPreviewMotion: CoachPreviewMotionSchema,
  coachCreatorSheetOpen: Schema.Boolean,
});
export type WorkoutModelState = typeof Model.Type;

export const Message = UiSchema.TaggedEnum({
  LoadedContext: { todayDate: Schema.String, shouldAutoQueue: Schema.Boolean },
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
  LoadedHealthProfile: { result: CmdHealthProfile.HealthProfileResultSchema },
  ClickedLinkHealth: {},
  ClickedSyncHealth: {},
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
  UpdatedCoachCharacter: {
    config: CoachCharacter.CoachCharacterConfigSchema,
    notice: Schema.optional(Schema.String),
  },
  SelectedCoachCreatorTab: { tab: CoachCreatorTabSchema },
  SelectedCoachPreviewMotion: { motion: CoachPreviewMotionSchema },
  ToggledCoachCreatorSheet: { open: Schema.Boolean },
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
      quickActionsOpen: false,
      agentDraft: '',
      agentMessages: [],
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
      coachCharacter: CoachStorage.loadCoachCharacter(),
      coachCreatorTab: 'body',
      coachPreviewMotion: 'squat',
      coachCreatorSheetOpen: false,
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
      CmdHealthProfile.HealthProfileCommand.make({ action: 'load' }).pipe(
        Command.map((result) => Message.LoadedHealthProfile({ result })),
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
        editingGearItem: null,
        expandedGearItem: null,
        gearCustomWeightInput: '',
        addGearOpen: false,
        weightSheetOpen: false,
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
        const messageText = result.message ?? 'Could not update workout.';
        const errorChat = $.model.quickActionsOpen
          ? [
              ...$.model.agentMessages,
              {
                id: `a-${$.model.agentMessages.length + 1}`,
                role: 'assistant' as const,
                text: messageText,
                tag: 'Error',
              },
            ]
          : [...$.model.agentMessages];
        return $.evolve({
          busyAction: null,
          errorMessage: result.message,
          statusNotice: null,
          agentMessages: errorChat,
        });
      }
      const nextLive =
        $.model.liveState !== null && result.updatedSteps !== undefined
          ? PlaybackReducer.reduceLiveWorkoutState($.model.liveState, {
              type: 'applyLiveSwap',
              newSteps: result.updatedSteps,
            })
          : $.model.liveState;
      const summaryBase = result.message ?? 'Workout updated.';
      const updatedChat = $.model.quickActionsOpen
        ? [
            ...$.model.agentMessages,
            {
              id: `a-${$.model.agentMessages.length + 1}`,
              role: 'assistant' as const,
              text:
                result.swaps.length > 0
                  ? `${summaryBase} (${result.swaps.length} ${result.swaps.length === 1 ? 'swap' : 'swaps'} applied)`
                  : summaryBase,
              tag: 'Workout updated',
            },
          ]
        : [...$.model.agentMessages];
      return $.evolve({
        busyAction: null,
        errorMessage: null,
        statusNotice: silent === true ? null : result.message,
        lastSwaps: [...result.swaps],
        constraintText: '',
        adjustDrawerOpen: false,
        liveState: nextLive,
        agentMessages: updatedChat,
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
      $.evolve({
        errorMessage: null,
        ...(payload.count === 0 && $.model.expandedGearItem === payload.item
          ? { expandedGearItem: null }
          : {}),
        ...(payload.count === 0 && $.model.editingGearItem === payload.item
          ? { editingGearItem: null }
          : {}),
      }).run(CmdSaveEquipment.SaveEquipmentCommand.make(payload).pipe(Command.asNoop)),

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

    LoadedHealthProfile: ($: Context, { result }: typeof Message.cases.LoadedHealthProfile.Type) =>
      $.evolve({
        healthStatus: result.status,
        healthDays: [...result.days],
        goals: result.goals,
        healthBusy: false,
        ...(result.notice === null ? {} : { statusNotice: result.notice }),
      }),

    ClickedLinkHealth: ($: Context) => {
      if ($.model.healthBusy) {
        return $.model;
      }
      return $.evolve({ healthBusy: true, errorMessage: null, statusNotice: null }).run(
        CmdHealthProfile.HealthProfileCommand.make({ action: 'link' }).pipe(
          Command.map((result) => Message.LoadedHealthProfile({ result })),
        ),
      );
    },

    ClickedSyncHealth: ($: Context) => {
      if ($.model.healthBusy) {
        return $.model;
      }
      const date = $.model.todayDate || '2026-01-01';
      return $.evolve({ healthBusy: true, errorMessage: null, statusNotice: null }).run(
        CmdHealthProfile.HealthProfileCommand.make({ action: 'sync', date }).pipe(
          Command.map((result) => Message.LoadedHealthProfile({ result })),
        ),
      );
    },

    UpdatedGoals: ($: Context, { goals, notice }: typeof Message.cases.UpdatedGoals.Type) =>
      $.evolve({
        goals,
        ...(notice === undefined ? {} : { statusNotice: notice }),
      }).run(
        CmdHealthProfile.HealthProfileCommand.make({ action: 'save-goals', goals }).pipe(
          Command.asNoop,
        ),
      ),

    ToggledScheduleWeekday: (
      $: Context,
      { day, currentDays }: typeof Message.cases.ToggledScheduleWeekday.Type,
    ) => {
      const exists = currentDays.includes(day);
      const next = exists ? currentDays.filter((d) => d !== day) : [...currentDays, day];
      if (next.length === 0) {
        return $.evolve({ statusNotice: 'Keep at least one scheduled training day.' });
      }
      return $.evolve({ statusNotice: 'Weekly training schedule updated.' }).run(
        CmdSaveSchedule.SaveScheduleWeekdaysCommand.make({ weekdays: next }).pipe(Command.asNoop),
      );
    },

    OpenedGearEditor: (
      $: Context,
      { item, detailNote }: typeof Message.cases.OpenedGearEditor.Type,
    ) =>
      $.evolve({
        editingGearItem: item,
        gearNoteDraft: detailNote ?? '',
        gearCustomWeightInput: '',
        errorMessage: null,
      }),

    ClosedGearEditor: ($: Context) =>
      $.evolve({
        editingGearItem: null,
        gearCustomWeightInput: '',
        errorMessage: null,
      }),

    ToggledExpandGear: ($: Context, { item }: typeof Message.cases.ToggledExpandGear.Type) =>
      $.evolve({
        expandedGearItem: $.model.expandedGearItem === item ? null : item,
        gearCustomWeightInput: '',
        errorMessage: null,
      }),

    SelectedGearCategory: (
      $: Context,
      { category }: typeof Message.cases.SelectedGearCategory.Type,
    ) => $.evolve({ gearCategory: category }),

    UpdatedGearCustomWeight: (
      $: Context,
      { text }: typeof Message.cases.UpdatedGearCustomWeight.Type,
    ) => $.evolve({ gearCustomWeightInput: text, errorMessage: null }),

    SubmittedGearCustomWeight: (
      $: Context,
      payload: typeof Message.cases.SubmittedGearCustomWeight.Type,
    ) => {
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

    UpdatedGearNoteDraft: ($: Context, { text }: typeof Message.cases.UpdatedGearNoteDraft.Type) =>
      $.evolve({ gearNoteDraft: text }),

    SavedGearNoteDraft: ($: Context, payload: typeof Message.cases.SavedGearNoteDraft.Type) => {
      const note = Helpers.formatGearNote(payload.style, $.model.gearNoteDraft);
      return $.evolve({ editingGearItem: null, gearCustomWeightInput: '', errorMessage: null }).run(
        CmdSaveEquipment.SaveEquipmentCommand.make({
          item: payload.item,
          count: payload.count,
          weightsJson: payload.weightsJson,
          note,
        }).pipe(Command.asNoop),
      );
    },

    ToggledAddGear: ($: Context, { open }: typeof Message.cases.ToggledAddGear.Type) =>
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

    UpdatedCustomGearName: (
      $: Context,
      { name }: typeof Message.cases.UpdatedCustomGearName.Type,
    ) => $.evolve({ customGearName: name, errorMessage: null }),

    UpdatedCustomGearStyle: (
      $: Context,
      { style }: typeof Message.cases.UpdatedCustomGearStyle.Type,
    ) => $.evolve({ customGearStyle: style }),

    UpdatedCustomGearWeights: (
      $: Context,
      { text }: typeof Message.cases.UpdatedCustomGearWeights.Type,
    ) => $.evolve({ customGearWeightsInput: text }),

    UpdatedCustomGearNote: (
      $: Context,
      { note }: typeof Message.cases.UpdatedCustomGearNote.Type,
    ) => $.evolve({ customGearNote: note }),

    SubmittedCustomGear: ($: Context) => {
      const slug = Helpers.slugifyGearName($.model.customGearName);
      if (slug.length === 0) {
        return $.evolve({ errorMessage: 'Enter a gear name first.' });
      }
      const weights = Helpers.parseWeightListInput($.model.customGearWeightsInput);
      const note = Helpers.formatGearNote($.model.customGearStyle, $.model.customGearNote);
      return $.evolve({
        addGearOpen: false,
        customGearName: '',
        customGearStyle: 'Standard',
        customGearWeightsInput: '',
        customGearNote: '',
        errorMessage: null,
      }).run(
        CmdSaveEquipment.SaveEquipmentCommand.make({
          item: slug,
          count: 1,
          weightsJson: JSON.stringify(weights),
          note,
        }).pipe(Command.asNoop),
      );
    },

    OpenedWeightSheet: ($: Context) => {
      const latestHealthWeight = $.model.healthDays
        .toReversed()
        .find((day) => day.weightLb !== undefined)?.weightLb;
      const currentLb = latestHealthWeight ?? $.model.goals.manualWeightLb;
      const unit = $.model.goals.weightUnit;
      const currentText =
        currentLb === null || currentLb === undefined
          ? ''
          : String(HealthBridge.convertWeightFromLb(currentLb, unit));
      const targetText =
        $.model.goals.targetWeightLb === null
          ? ''
          : String(HealthBridge.convertWeightFromLb($.model.goals.targetWeightLb, unit));
      return $.evolve({
        weightSheetOpen: true,
        weightInput: currentText,
        targetWeightInput: targetText,
      });
    },

    ClosedWeightSheet: ($: Context) => $.evolve({ weightSheetOpen: false }),

    UpdatedWeightInput: ($: Context, { text }: typeof Message.cases.UpdatedWeightInput.Type) =>
      $.evolve({ weightInput: text, errorMessage: null }),

    UpdatedTargetWeightInput: (
      $: Context,
      { text }: typeof Message.cases.UpdatedTargetWeightInput.Type,
    ) => $.evolve({ targetWeightInput: text, errorMessage: null }),

    SubmittedWeight: ($: Context) => {
      const unit = $.model.goals.weightUnit;
      const weightLb = HealthBridge.parseWeightInputToLb($.model.weightInput, unit);
      const targetLb =
        $.model.targetWeightInput.trim().length > 0
          ? HealthBridge.parseWeightInputToLb($.model.targetWeightInput, unit)
          : null;
      if (weightLb === null && $.model.weightInput.trim().length > 0) {
        return $.evolve({ errorMessage: `Enter a valid weight in ${unit}.` });
      }
      const nextGoals = {
        ...$.model.goals,
        targetWeightLb: targetLb,
      };
      if (weightLb === null) {
        return $.evolve({
          weightSheetOpen: false,
          goals: nextGoals,
          errorMessage: null,
          statusNotice: 'Weight goal updated.',
        }).run(
          CmdHealthProfile.HealthProfileCommand.make({
            action: 'save-goals',
            goals: nextGoals,
          }).pipe(Command.asNoop),
        );
      }
      const date = $.model.todayDate || '2026-01-01';
      return $.evolve({
        weightSheetOpen: false,
        goals: nextGoals,
        errorMessage: null,
      }).run(
        CmdHealthProfile.HealthProfileCommand.make({
          action: 'log-weight',
          weightLb,
          date,
          goals: nextGoals,
        }).pipe(Command.map((result) => Message.LoadedHealthProfile({ result }))),
      );
    },

    ToggledQuickActions: ($: Context, { open }: typeof Message.cases.ToggledQuickActions.Type) =>
      $.evolve({ quickActionsOpen: open, errorMessage: null }),

    UpdatedAgentDraft: ($: Context, { text }: typeof Message.cases.UpdatedAgentDraft.Type) =>
      $.evolve({ agentDraft: text, errorMessage: null }),

    SubmittedAgentPrompt: (
      $: Context,
      { prompt, queuedWorkoutId }: typeof Message.cases.SubmittedAgentPrompt.Type,
    ) => {
      const text = (prompt ?? $.model.agentDraft).trim();
      if (text.length === 0) {
        return $.model;
      }
      const nextId = $.model.agentMessages.length + 1;
      const userEntry: AgentChatEntry = {
        id: `u-${nextId}`,
        role: 'user',
        text,
        tag: null,
      };
      const intent = Helpers.classifyAgentPrompt(text);

      if (intent === 'adjust_workout' && queuedWorkoutId !== undefined) {
        return $.evolve({
          agentDraft: '',
          agentMessages: [...$.model.agentMessages, userEntry],
          busyAction: 'adjusting',
          errorMessage: null,
        }).run(
          CmdAdjust.AdjustWorkoutCommand.make({
            queuedWorkoutId,
            constraintText: text,
            ...($.model.liveState === null
              ? {}
              : { liveStateJson: JSON.stringify($.model.liveState) }),
          }).pipe(Command.map((result) => Message.MutationSettled({ result }))),
        );
      }

      if (intent === 'open_add_gear') {
        const reply: AgentChatEntry = {
          id: `a-${nextId + 1}`,
          role: 'assistant',
          text: 'Opening your equipment catalog so you can rack it right away.',
          tag: 'Gear',
        };
        return $.evolve({
          agentDraft: '',
          agentMessages: [...$.model.agentMessages, userEntry, reply],
          quickActionsOpen: false,
          viewMode: 'gear',
          addGearOpen: true,
        });
      }

      const replyMap: globalThis.Record<
        Exclude<Helpers.AgentPromptIntent, 'open_add_gear'>,
        { readonly tag: string; readonly text: string }
      > = {
        adjust_workout: {
          tag: 'Coach',
          text: 'Queue today’s workout on Today first, then tell me any soreness or time limit and I will adjust it live.',
        },
        track_meal: {
          tag: 'Meal logged',
          text: `Captured "${text}". Nutrition tracking will sync this straight to your daily intake log as we build out the Kitchen module.`,
        },
        add_grocery: {
          tag: 'Grocery captured',
          text: `Captured "${text}". Grocery & pantry tracking will sync this into your household list.`,
        },
        add_recipe: {
          tag: 'Recipe saved',
          text: `Captured "${text}". Recipe library will index ingredients and prep steps here next.`,
        },
        general: {
          tag: 'Fond Agent',
          text: 'Got it. Tell me how you feel to adjust today’s workout, or tap a Quick Action below to add gear, track a meal, log groceries, or save a recipe.',
        },
      };
      const matched = replyMap[intent];
      const assistantEntry: AgentChatEntry = {
        id: `a-${nextId + 1}`,
        role: 'assistant',
        text: matched.text,
        tag: matched.tag,
      };
      return $.evolve({
        agentDraft: '',
        agentMessages: [...$.model.agentMessages, userEntry, assistantEntry],
      });
    },

    TriggeredQuickAction: (
      $: Context,
      { actionId }: typeof Message.cases.TriggeredQuickAction.Type,
    ) => {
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
          errorMessage: null,
        });
      }
      if (actionId === 'new_workout') {
        const nextSeed = $.model.seedCounter + 1;
        const date = $.model.todayDate || '2026-01-01';
        return $.evolve({
          quickActionsOpen: false,
          viewMode: 'today',
          busyAction: 'generating',
          errorMessage: null,
          statusNotice: null,
          seedCounter: nextSeed,
        }).run(
          CmdGenerate.GenerateWorkoutCommand.make({
            date,
            seedOffset: nextSeed,
          }).pipe(Command.map((result) => Message.MutationSettled({ result }))),
        );
      }
      if (actionId === 'log_active_day') {
        const date = $.model.todayDate || '2026-01-01';
        return $.evolve({
          quickActionsOpen: false,
          errorMessage: null,
        }).run(
          CmdHealthDay.RecordHealthActiveDayCommand.make({ date }).pipe(
            Command.map((ok) => Message.RecordedHealthDay({ ok })),
          ),
        );
      }
      const actionDef = Helpers.QUICK_ACTIONS.find((entry) => entry.id === actionId);
      const seed = actionDef?.promptSeed ?? '';
      return $.evolve({
        agentDraft: seed,
        errorMessage: null,
      });
    },

    UpdatedCoachCharacter: (
      $: Context,
      { config, notice }: typeof Message.cases.UpdatedCoachCharacter.Type,
    ) => {
      const saved = CoachStorage.saveCoachCharacter(config);
      return $.evolve({
        coachCharacter: saved,
        ...(notice === undefined ? {} : { statusNotice: notice }),
      });
    },

    SelectedCoachCreatorTab: (
      $: Context,
      { tab }: typeof Message.cases.SelectedCoachCreatorTab.Type,
    ) => $.evolve({ coachCreatorTab: tab }),

    SelectedCoachPreviewMotion: (
      $: Context,
      { motion }: typeof Message.cases.SelectedCoachPreviewMotion.Type,
    ) => $.evolve({ coachPreviewMotion: motion }),

    ToggledCoachCreatorSheet: (
      $: Context,
      { open }: typeof Message.cases.ToggledCoachCreatorSheet.Type,
    ) => $.evolve({ coachCreatorSheetOpen: open }),
  },
};
