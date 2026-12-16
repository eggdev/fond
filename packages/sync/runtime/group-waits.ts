/**
 * The gates that wait for a group, and the groups that the engine still has
 * to ask the server for. A wait ends in one of two ways: the group is loaded,
 * or the server refuses it. A group whose backfill comes in pages loads from
 * its first page until that end.
 */
export type GroupWaits = {
  /** Waits for a group and wakes the engine. `true` means loaded, `false` means refused. */
  readonly wait: (group: string, signal?: AbortSignal) => Promise<boolean>;
  /** Keeps a group asked for with no gate that waits, so the engine asks for it again. */
  readonly keep: (group: string) => void;
  /** Ends, as loaded, each wait whose group is loaded now. */
  readonly wake: (isLoaded: (group: string) => boolean) => void;
  /** Ends, as refused, each wait for one group, and forgets the request. */
  readonly refuse: (group: string) => void;
  /** The groups asked for and not loaded yet. */
  readonly requested: () => ReadonlyArray<string>;
  /** Notes that a page of the backfill of a group came. */
  readonly paged: (group: string) => void;
  /** The groups whose pages came, and that are not loaded or refused yet. */
  readonly loading: () => ReadonlySet<string>;
  /** Wakes when a gate asks for a group. Only the engine uses it, for the length of one pull. */
  readonly onRequest: (listener: (group: string) => void) => () => void;
  /** Each group whose pages came and that did not load stops loading. It returns `true` when there was one. */
  readonly cutOff: () => boolean;
};

export function groupWaits(): GroupWaits {
  const waiters = new Map<string, Set<(loaded: boolean) => void>>();
  const listeners = new Set<(group: string) => void>();
  const paged = new Set<string>();

  function end(group: string, loaded: boolean) {
    const resolves = waiters.get(group) ?? [];
    waiters.delete(group);
    paged.delete(group);
    for (const resolve of resolves) {
      resolve(loaded);
    }
  }

  return {
    wait: async (group, signal) => {
      if (signal?.aborted) {
        return false;
      }
      const resolves = waiters.get(group) ?? new Set();
      waiters.set(group, resolves);
      let abort: (() => void) | undefined;
      try {
        return await new Promise<boolean>((resolve) => {
          abort = () => {
            resolves.delete(resolve);
            resolve(false);
          };
          resolves.add(resolve);
          signal?.addEventListener('abort', abort, { once: true });
          for (const listener of listeners) {
            listener(group);
          }
        });
      } finally {
        if (abort) {
          signal?.removeEventListener('abort', abort);
        }
      }
    },
    keep(group) {
      waiters.set(group, waiters.get(group) ?? new Set());
    },
    wake(isLoaded) {
      for (const group of new Set([...waiters.keys(), ...paged].filter(isLoaded))) {
        end(group, true);
      }
    },
    refuse: (group) => end(group, false),
    requested: () => [...waiters.keys()],
    paged: (group) => paged.add(group),
    loading: () => paged,
    onRequest(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    cutOff() {
      const any = paged.size > 0;
      paged.clear();
      return any;
    },
  };
}
