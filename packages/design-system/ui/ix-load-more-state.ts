import type {
  IxLoadMoreLabels,
  IxLoadMoreStatus,
} from '@repo/design-system/ui/ix-load-more-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixLoadMoreStatusSchema = Schema.Literals(['idle', 'loading', 'error', 'end']);

export const ixLoadMoreDefaultLabels: globalThis.Record<IxLoadMoreStatus, string> = {
  idle: 'Load more',
  loading: 'Loading',
  error: 'Could not load. Try again',
  end: 'You are all caught up',
};

export function resolveIxLoadMoreLabel(
  status: IxLoadMoreStatus,
  labels?: IxLoadMoreLabels | undefined,
): string {
  return labels?.[status] ?? ixLoadMoreDefaultLabels[status];
}

export const ixLoadMoreMessage = UiSchema.TaggedEnum({
  Pressed: {},
  SentinelEntered: {},
  SentinelLeft: {},
});

export type IxLoadMoreMessage = typeof ixLoadMoreMessage.Type;

export const ixLoadMoreEvents = UiSchema.TaggedEnum({
  LoadRequested: { manual: Schema.Boolean },
  SentinelLeft: {},
});

export const ixLoadMoreSpec = {
  name: 'IxLoadMore',
  props: Schema.Struct({
    status: ixLoadMoreStatusSchema,
    auto: Schema.Boolean,
    rootId: Schema.String,
    rootMargin: Schema.String,
  }),
  model: Schema.Null,
  message: ixLoadMoreMessage,
  events: ixLoadMoreEvents,
} as const;

export const ixLoadMoreHookSchema = Schema.Struct({
  phase: Schema.Literals(['idle', 'loading', 'error']),
  ended: Schema.Boolean,
  paused: Schema.Boolean,
  runs: Schema.Number,
  blocked: Schema.Boolean,
  seq: Schema.Number,
});

export type IxLoadMoreHook = typeof ixLoadMoreHookSchema.Type;

export function ixLoadMoreHookInit(): IxLoadMoreHook {
  return {
    phase: 'idle',
    ended: false,
    paused: false,
    runs: 0,
    blocked: false,
    seq: 0,
  };
}

export type IxLoadMoreRequestOptions = {
  readonly manual: boolean;
  readonly hasMore?: boolean | undefined;
  readonly maxAutoLoads?: number | undefined;
};

export const ixLoadMore = {
  request(
    state: IxLoadMoreHook,
    options: IxLoadMoreRequestOptions,
  ): readonly [IxLoadMoreHook, number | null] {
    const hasMore = options.hasMore ?? true;
    const maxAutoLoads = options.maxAutoLoads ?? 3;
    if (state.phase === 'loading' || state.ended || !hasMore) {
      return [state, null];
    }
    let next = state;
    if (options.manual) {
      next = { ...next, runs: 0, blocked: false, paused: false };
    } else {
      if (next.blocked) {
        return [state, null];
      }
      if (next.runs >= maxAutoLoads) {
        return [{ ...next, paused: true }, null];
      }
      next = { ...next, runs: next.runs + 1 };
    }
    const seq = next.seq + 1;
    return [{ ...next, phase: 'loading', seq }, seq];
  },

  loaded(state: IxLoadMoreHook, id: number, result: boolean | undefined = true): IxLoadMoreHook {
    if (id !== state.seq) {
      return state;
    }
    return result === false
      ? { ...state, phase: 'idle', ended: true }
      : { ...state, phase: 'idle' };
  },

  failed(state: IxLoadMoreHook, id: number): IxLoadMoreHook {
    return id === state.seq ? { ...state, phase: 'error', blocked: true } : state;
  },

  sentinelLeft(state: IxLoadMoreHook): IxLoadMoreHook {
    return { ...state, runs: 0, paused: false };
  },

  hasMoreChanged(state: IxLoadMoreHook, hasMore: boolean): IxLoadMoreHook {
    return hasMore ? { ...state, ended: false } : state;
  },

  status(state: IxLoadMoreHook, hasMore = true): IxLoadMoreStatus {
    return state.ended || !hasMore ? 'end' : state.phase;
  },
};
