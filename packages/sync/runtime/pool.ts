import type { Replayable, Waits } from '@repo/sync/contract/command';
import type { Contract } from '@repo/sync/contract/define';
import * as ContractFields from '@repo/sync/contract/fields';
import type { CallOf, Fields, Stamps } from '@repo/sync/contract/fields';
import type { Model, RecordRow } from '@repo/sync/contract/record';
import * as Draft from '@repo/sync/runtime/draft';
import type { DeclaredContracts, TableMap } from '@repo/sync/runtime/draft';
import { groupWaits } from '@repo/sync/runtime/group-waits';
import type { Delta, Outcome, SyncActor, Transaction } from '@repo/sync/types/protocol';
import type {
  Order,
  PoolState,
  ReadablePool,
  RecordMeta,
  Rejection,
  Where,
} from '@repo/sync/types/records';

/** Default client stamps using Web Crypto UUIDs and the device clock. */
export const deviceStamps: Stamps = {
  newId: () => globalThis.crypto.randomUUID(),
  now: () => new Date().toISOString(),
};

export type PoolOptions = {
  readonly stamps?: Stamps | undefined;
  readonly report?: ((line: string) => void) | undefined;
};

type Recovery = {
  readonly input: unknown;
  readonly allowed: () => boolean;
  refused: boolean;
};

/**
 * In-memory reactive live-stream sync store with optimistic in-flight command
 * overlay. Confirmed records arrive from Effect RPC `Pull` and `Load` streams;
 * `run` applies `localChange` optimistically until confirmed or rolled back.
 */
export type Pool = ReadablePool & {
  readonly run: <F extends Fields>(
    command: { readonly name: string; readonly input: F; readonly waits: Waits },
    input: CallOf<F>,
  ) => string;
  readonly isPending: (transactionId: string) => boolean;
  readonly pendingCount: () => number;
  /** A stable comparison key for UI state scoped to the signed-in user and organization. */
  readonly actorKey: () => string;
  /** Opt-in retry input lives only in this client, never in its cache or on the wire. */
  readonly keepForRetry: (transactionId: string, input: unknown, allowed: () => boolean) => void;
  readonly refusedInputs: () => ReadonlyArray<unknown>;
  readonly dismissRefusal: (transactionId: string) => void;
  readonly queue: () => ReadonlyArray<Transaction>;
  readonly onPending: (listener: () => void) => () => void;
  readonly onChange: (listener: () => void) => () => void;
  readonly loadGroup: (group: string, signal?: AbortSignal) => Promise<boolean>;
  readonly refuseGroup: (group: string) => void;
  readonly requestedGroups: () => ReadonlyArray<string>;
  readonly onLoadRequest: (listener: (group: string) => void) => () => void;
  readonly lastSyncId: () => number;
  readonly loadedGroups: () => ReadonlyArray<string>;
  readonly nameBuild: (contract: string) => void;
  readonly confirmActor: (actor: SyncActor | undefined) => boolean;
  readonly applyDeltas: (deltas: ReadonlyArray<Delta>) => void;
  readonly applyPage: (group: string, backfill: ReadonlyArray<Delta>) => void;
  readonly applyGroups: (loaded: ReadonlyArray<string>, backfill: ReadonlyArray<Delta>) => void;
  readonly endPull: () => void;
  readonly resetConfirmed: () => void;
  readonly unsent: () => ReadonlyArray<Transaction>;
  readonly markSent: (ids: ReadonlyArray<string>, sent: boolean) => void;
  readonly settle: (outcomes: ReadonlyArray<Outcome>) => void;
  readonly load: (state: PoolState) => void;
  readonly snapshot: () => PoolState;
  readonly clear: () => void;
};

export function createPool(
  localChanges: ReadonlyArray<Replayable>,
  contracts: DeclaredContracts | ReadonlyArray<Contract>,
  options: PoolOptions = {},
): Pool {
  const declared = Draft.normalizeDeclared(contracts);
  const recordByName = new Map(declared.records.map((entry) => [entry.name, entry]));
  const commandByName = new Map(declared.commands.map((entry) => [entry.name, entry]));
  const handlerByName = new Map(localChanges.map((entry) => [entry.name, entry]));
  const stamps = options.stamps ?? deviceStamps;
  const report =
    options.report ??
    (() => {
      // No-op default reporter when caller supplies none.
    });
  const waits = groupWaits();

  const confirmed: TableMap = new Map();
  const meta = new Map<string, RecordMeta>();
  const loaded = new Set<string>();
  const stagedPages = new Map<string, Delta[]>();
  let view: TableMap = new Map();
  const idCache = new Map<string, ReadonlyArray<string>>();

  let syncId = 0;
  let buildContract: string | undefined;
  let actor: SyncActor | undefined;
  let pending: Transaction[] = [];
  const sent = new Set<string>();
  const acceptedAt = new Map<string, number>();
  let rejection: Rejection | undefined;
  const retries = new Map<string, Recovery>();
  let refused: ReadonlyArray<unknown> = [];

  const modelWatchers = new Map<string, Set<() => void>>();
  const recordWatchers = new Map<string, Set<() => void>>();
  const rejectionWatchers = new Set<() => void>();
  const pendingWatchers = new Set<() => void>();
  const changeWatchers = new Set<() => void>();

  const setRejection = (next: Rejection) => {
    rejection = next;
    const retry = retries.get(next.transactionId);
    if (retry) {
      retry.refused = true;
    }
    Draft.fireAll(rejectionWatchers);
  };

  // Access checks read the new view, even when the originating screen is gone.
  const refreshRetries = () => {
    if (retries.size === 0 && refused.length === 0) {
      return;
    }
    const next: unknown[] = [];
    const queued = new Set(pending.map((entry) => entry.id));
    for (const [id, retry] of retries) {
      if (!retry.allowed() || (!retry.refused && !queued.has(id))) {
        retries.delete(id);
      } else if (retry.refused) {
        next.push(retry.input);
      }
    }
    if (next.length !== refused.length || next.some((entry, index) => entry !== refused[index])) {
      refused = next;
    }
  };

  const recompute = () => {
    const next = Draft.reconcileView(view, Draft.buildView(confirmed, pending, handlerByName));
    ({ view } = next);
    refreshRetries();
    for (const key of next.changedRecords) {
      const listeners = recordWatchers.get(key);
      if (listeners) {
        Draft.fireAll(listeners);
      }
    }
    for (const modelName of next.changedModels) {
      const listeners = modelWatchers.get(modelName);
      if (listeners) {
        Draft.fireAll(listeners);
      }
    }
    Draft.fireAll(changeWatchers);
  };

  const dropSettledPending = (transactionIds: ReadonlySet<string>) => {
    const before = pending.length;
    pending = pending.filter((entry) => {
      const target = acceptedAt.get(entry.id);
      if (transactionIds.has(entry.id) || (target !== undefined && target <= syncId)) {
        sent.delete(entry.id);
        acceptedAt.delete(entry.id);
        return false;
      }
      return true;
    });
    return pending.length !== before;
  };

  const resetConfirmed = () => {
    const previousLoaded = [...loaded];
    confirmed.clear();
    meta.clear();
    loaded.clear();
    stagedPages.clear();
    waits.cutOff();
    for (const group of previousLoaded) {
      waits.keep(group);
    }
    syncId = 0;
    sent.clear();
    acceptedAt.clear();
    recompute();
    if (pending.length > 0) {
      Draft.fireAll(pendingWatchers);
    }
  };

  const clearAll = () => {
    confirmed.clear();
    meta.clear();
    loaded.clear();
    stagedPages.clear();
    waits.cutOff();
    syncId = 0;
    pending = [];
    sent.clear();
    acceptedAt.clear();
    rejection = undefined;
    retries.clear();
    refused = [];
  };

  return {
    get: <Row extends RecordRow>(model: Model<Row>, id: string): Row | undefined => {
      const row = view.get(model.name)?.get(id);
      return row && model.is(row) ? row : undefined;
    },
    ids: <Row extends RecordRow>(
      model: Model<Row>,
      order?: Order<Row>,
      where?: Where<Row>,
    ): ReadonlyArray<string> => {
      const cacheKey = `${model.name}\u0000${order?.by ?? ''}\u0000${order?.direction ?? ''}\u0000${where?.field ?? ''}\u0000${where?.equals ?? ''}`;
      const next = Draft.computeIds(view.get(model.name), model, order, where);
      const prev = idCache.get(cacheKey);
      if (prev && Draft.sameIds(prev, next)) {
        return prev;
      }
      idCache.set(cacheKey, next);
      return next;
    },
    watchModel: (model, listener) => {
      const listeners = modelWatchers.get(model.name) ?? new Set<() => void>();
      modelWatchers.set(model.name, listeners);
      return Draft.subscribe(listeners, listener);
    },
    watchRecord: (model, id, listener) => {
      const key = Draft.recordKey(model.name, id);
      const listeners = recordWatchers.get(key) ?? new Set<() => void>();
      recordWatchers.set(key, listeners);
      return Draft.subscribe(listeners, listener);
    },
    lastRejection: () => rejection,
    watchRejection: (listener) => Draft.subscribe(rejectionWatchers, listener),
    run: (command, input) => {
      const transactionId = stamps.newId();
      const full = ContractFields.stamped(command.input, input, stamps);
      if (!ContractFields.matches(command.input, full)) {
        setRejection({
          transactionId,
          command: command.name,
          code: 'invalid-input',
          reason: `The input of ${command.name} does not fit its fields, so it was not run.`,
        });
        return transactionId;
      }
      pending = [...pending, { id: transactionId, command: command.name, input: full }];
      recompute();
      Draft.fireAll(pendingWatchers);
      return transactionId;
    },
    isPending: (transactionId) => pending.some((entry) => entry.id === transactionId),
    pendingCount: () => pending.length,
    actorKey: () => (actor ? JSON.stringify([actor.organizationId, actor.userId]) : ''),
    keepForRetry: (id, input, allowed) => {
      const failed = rejection?.transactionId === id;
      retries.set(id, { input, allowed, refused: failed });
      // Input validation can reject synchronously inside run().
      if (failed) {
        refreshRetries();
        Draft.fireAll(changeWatchers);
      }
    },
    refusedInputs: () => refused,
    dismissRefusal: (id) => {
      if (retries.delete(id)) {
        refreshRetries();
        Draft.fireAll(changeWatchers);
      }
    },
    queue: () => [...pending],
    onPending: (listener) => Draft.subscribe(pendingWatchers, listener),
    onChange: (listener) => Draft.subscribe(changeWatchers, listener),
    loadGroup: (group, signal) =>
      loaded.has(group) ? Promise.resolve(true) : waits.wait(group, signal),
    refuseGroup: (group) => {
      stagedPages.delete(group);
      waits.refuse(group);
      report(
        `The server refused to load ${group} for this account, so its screen shows no records.`,
      );
    },
    requestedGroups: () => waits.requested(),
    onLoadRequest: (listener) => waits.onRequest(listener),
    lastSyncId: () => syncId,
    loadedGroups: () => [...loaded],
    nameBuild: (contract) => {
      if (buildContract !== undefined && buildContract !== contract) {
        resetConfirmed();
      }
      buildContract = contract;
    },
    confirmActor: (nextActor) => {
      if (!nextActor) {
        return true;
      }
      if (!actor) {
        actor = nextActor;
        return true;
      }
      if (actor.userId === nextActor.userId && actor.organizationId === nextActor.organizationId) {
        return true;
      }
      actor = nextActor;
      clearAll();
      report(
        'The signed-in account changed, so the saved copy of the previous account was dropped.',
      );
      recompute();
      Draft.fireAll(pendingWatchers);
      return false;
    },
    applyDeltas: (deltas) => {
      const confirmedTransactions = new Set<string>();
      let advanced = false;
      for (const delta of deltas) {
        if (delta.syncId <= syncId) {
          continue;
        }
        advanced = true;
        for (const change of delta.changes) {
          Draft.applyIncomingChange(
            confirmed,
            meta,
            recordByName,
            report,
            change,
            delta.syncId,
            false,
          );
        }
        ({ syncId } = delta);
        if (delta.transactionId !== null) {
          confirmedTransactions.add(delta.transactionId);
        }
      }
      if (!advanced) {
        return;
      }
      const pendingChanged = dropSettledPending(confirmedTransactions);
      recompute();
      if (pendingChanged) {
        Draft.fireAll(pendingWatchers);
      }
    },
    applyPage: (group, backfill) => {
      waits.paged(group);
      const pages = stagedPages.get(group) ?? [];
      pages.push(...backfill);
      stagedPages.set(group, pages);
    },
    applyGroups: (nextLoaded, backfill) => {
      const incoming = [
        ...nextLoaded.flatMap((group) => {
          const staged = stagedPages.get(group);
          stagedPages.delete(group);
          return staged ?? [];
        }),
        ...backfill,
      ];
      for (const delta of incoming) {
        for (const change of delta.changes) {
          Draft.applyIncomingChange(
            confirmed,
            meta,
            recordByName,
            report,
            change,
            delta.syncId,
            true,
          );
        }
      }
      loaded.clear();
      for (const group of nextLoaded) {
        loaded.add(group);
      }
      Draft.pruneUnloaded(confirmed, meta, loaded);
      waits.wake((group) => loaded.has(group));
      recompute();
    },
    endPull: () => {
      stagedPages.clear();
      waits.cutOff();
    },
    resetConfirmed,
    unsent: () => pending.filter((entry) => !sent.has(entry.id) && !acceptedAt.has(entry.id)),
    markSent: (ids, value) => {
      for (const id of ids) {
        if (value) {
          sent.add(id);
        } else {
          sent.delete(id);
        }
      }
    },
    settle: (outcomes) => {
      const state = { pending, sent, acceptedAt, syncId, setRejection };
      const pendingChanged = Draft.applyOutcomes(outcomes, state);
      ({ pending } = state);
      recompute();
      if (pendingChanged) {
        Draft.fireAll(pendingWatchers);
      }
    },
    load: (state) => {
      clearAll();
      buildContract = state.contract;
      ({ actor } = state);
      const loadedState = Draft.loadSnapshotState(state, {
        confirmed,
        meta,
        loaded,
        keepGroup: waits.keep,
        recordByName,
        commandByName,
        report,
        setRejection,
      });
      ({ syncId, pending } = loadedState);
      recompute();
      if (pending.length > 0) {
        Draft.fireAll(pendingWatchers);
      }
    },
    snapshot: (): PoolState => ({
      ...(buildContract === undefined ? {} : { contract: buildContract }),
      ...(actor === undefined ? {} : { actor }),
      lastSyncId: syncId,
      groups: [...loaded],
      tables: Object.fromEntries(
        [...confirmed.entries()].map(([modelName, table]) => [modelName, [...table.values()]]),
      ),
      meta: Object.fromEntries(meta.entries()),
      pending: [...pending],
    }),
    clear: () => {
      actor = undefined;
      clearAll();
      recompute();
      Draft.fireAll(pendingWatchers);
    },
  };
}
