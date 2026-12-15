import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const TYPING_SEND_MS = 340;
export const TYPING_WAVE_STEP_MS = 360;

export type UseTypingPresenceOptions = {
  readonly timeout?: number | undefined;
  readonly minVisible?: number | undefined;
};

export type TypingRoster = {
  readonly clockMs: number;
  readonly seen: ReadonlyArray<readonly [string, number]>;
  readonly shown: ReadonlyArray<string>;
  readonly shownAt: number;
  readonly typists: ReadonlyArray<string>;
  readonly beat: number;
  readonly sending: boolean;
  readonly sweepSeq: number;
  readonly sweepMs: number;
  readonly releaseSeq: number;
  readonly releasing: boolean;
};

export const emptyTypingRoster: TypingRoster = {
  clockMs: 0,
  seen: [],
  shown: [],
  shownAt: 0,
  typists: [],
  beat: 0,
  sending: false,
  sweepSeq: 0,
  sweepMs: -1,
  releaseSeq: 0,
  releasing: false,
};

function commitRoster(
  state: TypingRoster,
  bump: boolean,
  now: number,
  options: UseTypingPresenceOptions,
): TypingRoster {
  const timeout = options.timeout ?? 3000;
  const minVisible = options.minVisible ?? 900;
  const seen = state.seen.filter(([, at]) => at + timeout > now);

  let next = Number.POSITIVE_INFINITY;
  for (const [, at] of seen) {
    next = Math.min(next, at + timeout);
  }

  let roster: ReadonlyArray<string> = seen.map(([name]) => name);
  if (roster.length === 0 && state.shown.length > 0) {
    const until = state.shownAt + minVisible;
    if (until > now) {
      roster = state.shown;
      next = Math.min(next, until);
    }
  }

  const changed =
    roster.length !== state.shown.length || roster.some((name, i) => name !== state.shown[i]);
  const shownAt = changed && state.shown.length === 0 ? now : state.shownAt;
  const shown = changed ? roster : state.shown;
  const typists = changed ? roster : state.typists;
  let { beat } = state;
  if (changed && roster.length === 0) {
    beat = 0;
  } else if (bump) {
    beat = state.beat + 1;
  }

  return {
    ...state,
    clockMs: now,
    seen,
    shown,
    shownAt,
    typists: changed || bump ? typists : state.typists,
    beat: changed || bump ? beat : state.beat,
    sweepSeq: state.sweepSeq + 1,
    sweepMs: next === Number.POSITIVE_INFINITY ? -1 : Math.max(24, next - now),
  };
}

export function typingPing(
  state: TypingRoster,
  name: string,
  now: number,
  options: UseTypingPresenceOptions = {},
): TypingRoster {
  const base: TypingRoster = state.releasing
    ? { ...state, releasing: false, sending: false, shown: [], shownAt: 0 }
    : state;
  const seen = base.seen.some(([n]) => n === name)
    ? base.seen.map(([n, at]) => (n === name ? ([n, now] as const) : ([n, at] as const)))
    : [...base.seen, [name, now] as const];
  return commitRoster({ ...base, seen }, true, now, options);
}

export function typingClear(
  state: TypingRoster,
  name: string,
  now: number,
  options: UseTypingPresenceOptions = {},
): TypingRoster {
  return state.seen.some(([n]) => n === name)
    ? commitRoster({ ...state, seen: state.seen.filter(([n]) => n !== name) }, false, now, options)
    : state;
}

export function typingSend(state: TypingRoster, name: string): TypingRoster {
  if (!state.seen.some(([n]) => n === name) && !state.shown.includes(name)) {
    return state;
  }
  return {
    ...state,
    seen: state.seen.filter(([n]) => n !== name),
    sweepSeq: state.sweepSeq + 1,
    sweepMs: -1,
    sending: true,
    releasing: true,
    releaseSeq: state.releaseSeq + 1,
  };
}

export function typingRelease(
  state: TypingRoster,
  now: number,
  options: UseTypingPresenceOptions = {},
): TypingRoster {
  const released: TypingRoster = {
    ...state,
    clockMs: now,
    releasing: false,
    sending: false,
    shown: [],
    shownAt: 0,
    typists: [],
    beat: 0,
  };
  return state.seen.length > 0 ? commitRoster(released, false, now, options) : released;
}

export function typingSweep(
  state: TypingRoster,
  now: number,
  options: UseTypingPresenceOptions = {},
): TypingRoster {
  return commitRoster(state, false, now, options);
}

export function typingReset(state: TypingRoster): TypingRoster {
  return {
    ...emptyTypingRoster,
    sweepSeq: state.sweepSeq + 1,
    releaseSeq: state.releaseSeq + 1,
  };
}

export function describeTyping(names: ReadonlyArray<string>, max: number): string {
  if (names.length === 0) {
    return '';
  }
  const head = names.slice(0, Math.max(1, max));
  const rest = names.length - head.length;
  if (rest > 0) {
    return `${head.join(', ')} and ${rest} ${rest === 1 ? 'other' : 'others'} are typing`;
  }
  if (head.length === 1) {
    return `${head[0]} is typing`;
  }
  return `${head.slice(0, -1).join(', ')} and ${head.at(-1)} are typing`;
}

export const ixTypingRosterMessage = UiSchema.TaggedEnum({
  Ping: { name: Schema.String },
  Send: { name: Schema.String },
  Clear: { name: Schema.String },
  Reset: {},
  Swept: { seq: Schema.Number, elapsed: Schema.Number },
  Released: { seq: Schema.Number, elapsed: Schema.Number },
});

export type IxTypingRosterMsg = typeof ixTypingRosterMessage.Type;

export const ixTypingRosterSpec = {
  name: 'IxTypingPresence',
  props: Schema.Struct({
    timeout: Schema.Number,
    minVisible: Schema.Number,
  }),
  model: Schema.Struct({
    clockMs: Schema.Number,
    seen: Schema.Array(Schema.Tuple([Schema.String, Schema.Number])),
    shown: Schema.Array(Schema.String),
    shownAt: Schema.Number,
    typists: Schema.Array(Schema.String),
    beat: Schema.Number,
    sending: Schema.Boolean,
    sweepSeq: Schema.Number,
    sweepMs: Schema.Number,
    releaseSeq: Schema.Number,
    releasing: Schema.Boolean,
  }),
  message: ixTypingRosterMessage,
} as const;

export function ixTypingRosterSubscriptions(model: TypingRoster) {
  return [
    model.sweepMs >= 0 &&
      Subscription.make('ix-typing-sweep', model.sweepSeq, (seq) =>
        Stream.fromEffect(Effect.sleep(model.sweepMs)).pipe(
          Stream.as(ixTypingRosterMessage.Swept({ seq, elapsed: model.sweepMs })),
        ),
      ),
    model.releasing &&
      Subscription.make('ix-typing-release', model.releaseSeq, (seq) =>
        Stream.fromEffect(Effect.sleep(TYPING_SEND_MS)).pipe(
          Stream.as(ixTypingRosterMessage.Released({ seq, elapsed: TYPING_SEND_MS })),
        ),
      ),
  ];
}

export const ixTypingIndicatorMessage = UiSchema.TaggedEnum({
  Announced: { text: Schema.String },
  Pulsed: { step: Schema.Number },
});

export const ixTypingIndicatorSpec = {
  name: 'IxTypingIndicator',
  props: Schema.Struct({
    typists: Schema.Array(Schema.String),
    sending: Schema.Boolean,
    max: Schema.Number,
    size: Schema.Number,
    showLabel: Schema.Boolean,
    announceAfter: Schema.Number,
    reducedMotion: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    announced: Schema.String,
    wave: Schema.Number,
  }),
  message: ixTypingIndicatorMessage,
} as const;

export type IxTypingIndicatorProps = typeof ixTypingIndicatorSpec.props.Type;
export type IxTypingIndicatorModel = typeof ixTypingIndicatorSpec.model.Type;

export function ixTypingIndicatorSubscriptions(
  model: IxTypingIndicatorModel,
  props: IxTypingIndicatorProps,
  pulse: boolean,
) {
  const label = describeTyping(props.typists, props.max);
  const active = props.typists.length > 0 && !props.sending;
  return [
    model.announced !== label &&
      Subscription.make('ix-typing-announce', label, (text) =>
        Stream.fromEffect(Effect.sleep(props.announceAfter)).pipe(
          Stream.as(ixTypingIndicatorMessage.Announced({ text })),
        ),
      ),
    pulse &&
      active &&
      !props.reducedMotion &&
      Subscription.make('ix-typing-pulse', model.wave, (step) =>
        Stream.fromEffect(Effect.sleep(TYPING_WAVE_STEP_MS)).pipe(
          Stream.as(ixTypingIndicatorMessage.Pulsed({ step: (step + 1) % 3 })),
        ),
      ),
  ];
}

export type IxTypingIndicatorOptions = {
  /** Tells two `IxTypingIndicator` instances in one view apart. */
  readonly key: string;
  readonly typists: ReadonlyArray<string>;
  readonly sending?: boolean | undefined;
  readonly max?: number | undefined;
  readonly size?: number | undefined;
  readonly showLabel?: boolean | undefined;
  readonly announceAfter?: number | undefined;
  readonly reducedMotion?: boolean | undefined;
  readonly className?: string | undefined;
};

export type IxTypingPresenceApi<Content> = {
  readonly typists: ReadonlyArray<string>;
  readonly beat: number;
  readonly sending: boolean;
  readonly pingButton: (label: string, name: string) => Content;
  readonly sendButton: (label: string, name: string) => Content;
  readonly clearButton: (label: string, name: string) => Content;
  readonly resetButton: (label: string) => Content;
};

export type IxTypingPresenceOptions<Content> = UseTypingPresenceOptions & {
  /** Tells two `IxTypingPresence` instances in one view apart. */
  readonly key: string;
  readonly view: (api: IxTypingPresenceApi<Content>) => Content;
};
