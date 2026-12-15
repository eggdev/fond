import { Effect, Queue, Stream } from 'effect';
import type { Schema } from 'effect';
import { Mount } from 'effect/ui';
import type { Command } from 'effect/ui';

/** A wait that a new one replaces, run on the effect clock. */
export type Waiter = {
  readonly start: (ms: number, action: () => void) => void;
  readonly cancel: () => void;
};

export type BehaviorContext<Args, Msg> = {
  readonly node: HTMLElement;
  readonly args: Args;
  readonly send: (message: Msg) => void;
  readonly waiter: () => Waiter;
};

/** What a run hands back: a cleanup, and optionally what to do with the next args. */
export type Cleanup<Args> = (() => void) & { readonly update?: (args: Args) => void };

/**
 * A mount that runs imperative DOM work and reports as it goes, for the
 * navigation menu. `setup` runs once the element is committed; with
 * `restart: true` it runs again for each change of the args, after the
 * previous run's cleanup. With `restart: 'update'` the cleanup's `update` gets
 * the new args instead. Waits run on the effect clock.
 */
const offer = <Msg>(queue: Queue.Enqueue<Msg>, message: Msg) => Queue.offerUnsafe(queue, message);

export const behaviorOf =
  <Msg>() =>
  <const Fields extends Schema.Struct.Fields>(
    name: string,
    fields: Fields,
    setup: (
      context: BehaviorContext<Command.ArgsOf<Fields>, Msg>,
    ) => Cleanup<Command.ArgsOf<Fields>> | undefined,
    options: { readonly restart?: boolean | 'update' } = {},
  ) => {
    type Args = Command.ArgsOf<Fields>;
    const restart = options.restart ?? true;
    return Mount.makeStream(
      name,
      { args: fields },
      (node: unknown, first: Args, changes: Stream.Stream<Args>) =>
        Stream.callback<Msg>((queue) => {
          const send = (message: Msg) => offer(queue, message);
          return Effect.gen(function* () {
            if (!(node instanceof HTMLElement)) {
              return;
            }
            // A mount runs before the renderer puts the element in the page.
            for (let attempt = 0; attempt < 20 && !node.isConnected; attempt += 1) {
              yield* Effect.yieldNow;
            }
            const fork = Effect.runForkWith(yield* Effect.context<never>());
            const waiters: Waiter[] = [];
            const waiter = (): Waiter => {
              let pending: AbortController | undefined;
              const cancel = () => {
                pending?.abort();
                pending = undefined;
              };
              const made: Waiter = {
                start: (ms, action) => {
                  cancel();
                  pending = new AbortController();
                  fork(Effect.sleep(ms).pipe(Effect.andThen(Effect.sync(action))), {
                    signal: pending.signal,
                  });
                },
                cancel,
              };
              waiters.push(made);
              return made;
            };
            let cleanup = setup({ node, args: first, send, waiter });
            if (restart === 'update') {
              yield* Effect.forkScoped(
                Stream.runForEach(changes, (next) => Effect.sync(() => cleanup?.update?.(next))),
              );
            } else if (restart) {
              yield* Effect.forkScoped(
                Stream.runForEach(changes, (next) =>
                  Effect.sync(() => {
                    cleanup?.();
                    cleanup = setup({ node, args: next, send, waiter });
                  }),
                ),
              );
            }
            yield* Effect.addFinalizer(() =>
              Effect.sync(() => {
                cleanup?.();
                for (const made of waiters) {
                  made.cancel();
                }
              }),
            );
          });
        }),
    );
  };
