import type {
  IxActivity,
  IxActivityHook,
  IxActivityInput,
  IxActivityLinger,
  IxActivityPhase,
} from '@repo/design-system/ui/ix-live-activity-options';
import { Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';

export const ixActivityPhaseSchema = Schema.Literals(['running', 'success', 'error']);

export const ixActivitySchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  detail: Schema.optional(Schema.String),
  progress: Schema.optional(Schema.NullOr(Schema.Number)),
  phase: ixActivityPhaseSchema,
  action: Schema.optional(Schema.Struct({ label: Schema.String })),
});

export const ixActivityHookSchema = Schema.Struct({
  activity: Schema.NullOr(ixActivitySchema),
  seq: Schema.Number,
  timer: Schema.Number,
});

export const ixLiveActivityMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Collapsed: {},
  Escaped: {},
  ClickedAction: {},
  ClickedDismiss: {},
});

export const ixLiveActivityEvents = UiSchema.TaggedEnum({
  ExpandedChanged: { expanded: Schema.Boolean },
  Dismissed: {},
  ActionClicked: {},
});

export const ixLiveActivitySpec = {
  name: 'IxLiveActivity',
  props: Schema.Struct({
    activity: Schema.NullOr(ixActivitySchema),
    expanded: Schema.optional(Schema.Boolean),
    defaultExpanded: Schema.Boolean,
    dismissible: Schema.Boolean,
  }),
  model: Schema.Struct({
    internalExpanded: Schema.Boolean,
  }),
  message: ixLiveActivityMessage,
  events: ixLiveActivityEvents,
} as const;

export type IxLiveActivityProps = typeof ixLiveActivitySpec.props.Type;
export type IxLiveActivityModel = typeof ixLiveActivitySpec.model.Type;

export function currentIxLiveActivityExpanded(
  props: IxLiveActivityProps,
  model: IxLiveActivityModel,
): boolean {
  return props.expanded ?? model.internalExpanded;
}

export function activityPercent(activity: IxActivity | null): number | null {
  if (activity?.progress === null || activity?.progress === undefined) {
    return null;
  }
  return Math.round(Math.min(1, Math.max(0, activity.progress)) * 100);
}

export function describeActivityPhase(activity: IxActivity | null): string {
  if (activity === null) {
    return '';
  }
  const suffix: globalThis.Record<IxActivityPhase, string> = {
    running: 'started.',
    success: 'finished.',
    error: 'failed.',
  };
  return `${activity.title} ${suffix[activity.phase]}`;
}

export function activityCompactLabel(activity: IxActivity): string {
  const percent = activityPercent(activity);
  return percent !== null && activity.phase === 'running' ? `${percent}%` : activity.title;
}

export function activityHookInit(): IxActivityHook {
  return { activity: null, seq: 0, timer: 0 };
}

function patchActivity(
  activity: IxActivity | null,
  patch: Partial<IxActivityInput> | undefined,
): IxActivity | null {
  if (activity === null) {
    return null;
  }
  return { ...activity, ...patch };
}

export const ixLiveActivityActions = {
  start(state: IxActivityHook, input: IxActivityInput): readonly [IxActivityHook, string] {
    const seq = state.seq + 1;
    const id = `activity-${seq}`;
    const activity: IxActivity = {
      progress: null,
      ...input,
      id,
      phase: 'running',
    };
    return [{ activity, seq, timer: state.timer + 1 }, id];
  },
  update(state: IxActivityHook, patch: Partial<IxActivityInput>): IxActivityHook {
    if (state.activity === null) {
      return state;
    }
    return { ...state, activity: patchActivity(state.activity, patch) };
  },
  dismiss(state: IxActivityHook): IxActivityHook {
    return { ...state, activity: null, timer: state.timer + 1 };
  },
  succeed(
    state: IxActivityHook,
    patch?: Partial<IxActivityInput>,
    linger = 2000,
  ): readonly [IxActivityHook, IxActivityLinger] {
    const activity: IxActivity | null =
      state.activity === null
        ? null
        : { ...state.activity, ...patch, phase: 'success', progress: 1 };
    const timer = state.timer + 1;
    return [
      { ...state, activity, timer },
      { ms: linger, timer },
    ];
  },
  fail(
    state: IxActivityHook,
    patch?: Partial<IxActivityInput>,
    action?: { readonly label: string },
  ): IxActivityHook {
    const activity: IxActivity | null =
      state.activity === null
        ? null
        : (() => {
            const { action: _previous, ...rest } = state.activity;
            return {
              ...rest,
              ...patch,
              phase: 'error' as const,
              ...(action === undefined ? {} : { action }),
            };
          })();
    return { ...state, activity, timer: state.timer + 1 };
  },
  lingered(state: IxActivityHook, timer: number): IxActivityHook {
    return timer === state.timer ? { ...state, activity: null } : state;
  },
};

export function makeIxActivityLingerCommand<A>(name: string, toMessage: (timer: number) => A) {
  return Command.make(
    name,
    { args: { ms: Schema.Number, timer: Schema.Number } },
    ({ ms, timer }: IxActivityLinger) => Effect.sleep(ms).pipe(Effect.as(toMessage(timer))),
  );
}

export const ixActivitySpinnerIcon = [
  ['circle', { cx: '12', cy: '12', r: '9', opacity: '0.25' }],
  ['path', { d: 'M12 3a9 9 0 0 1 9 9' }],
] as const;

export const ixActivityCheckIcon = [['path', { d: 'M5 12.5 9.5 17 19 7' }]] as const;

export const ixActivityAlertIcon = [
  ['path', { d: 'M12 7v6' }],
  ['circle', { cx: '12', cy: '16.5', r: '0.75' }],
] as const;

export const ixActivityCloseIcon = [
  ['path', { d: 'M18 6 6 18' }],
  ['path', { d: 'm6 6 12 12' }],
] as const;

export const ixActivityChevronIcon = [['path', { d: 'm6 9 6 6 6-6' }]] as const;
