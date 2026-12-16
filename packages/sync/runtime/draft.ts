import type { CommandDeclaration, Draft, Replayable } from '@repo/sync/contract/command';
import type { Contract } from '@repo/sync/contract/define';
import * as Fields from '@repo/sync/contract/fields';
import type { Model, RecordDeclaration, RecordRow } from '@repo/sync/contract/record';
import type { Change, Outcome, Transaction } from '@repo/sync/types/protocol';
import type { Order, PoolState, RecordMeta, Rejection, Where } from '@repo/sync/types/records';

export type TableMap = Map<string, Map<string, RecordRow>>;

export type DeclaredContracts = {
  readonly records: ReadonlyArray<RecordDeclaration>;
  readonly commands: ReadonlyArray<CommandDeclaration>;
};

export function normalizeDeclared(
  contracts: DeclaredContracts | ReadonlyArray<Contract>,
): DeclaredContracts {
  return 'records' in contracts
    ? contracts
    : {
        records: contracts.flatMap((contract) => contract.records),
        commands: contracts.flatMap((contract) => contract.commands),
      };
}

export function subscribe<T>(set: Set<T>, listener: T): () => void {
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

export function fireAll(listeners: ReadonlySet<() => void>) {
  const snapshot = [...listeners];
  for (const listener of snapshot) {
    listener();
  }
}

/** Applies server `Push` outcomes to `pending`, `sent` and `acceptedAt`. */
export function applyOutcomes(
  outcomes: ReadonlyArray<Outcome>,
  state: {
    pending: Transaction[];
    readonly sent: Set<string>;
    readonly acceptedAt: Map<string, number>;
    readonly syncId: number;
    readonly setRejection: (next: Rejection) => void;
  },
): boolean {
  let pendingChanged = false;
  for (const outcome of outcomes) {
    state.sent.delete(outcome.transactionId);
    const entry = state.pending.find((item) => item.id === outcome.transactionId);
    if (!entry) {
      continue;
    }
    if (
      outcome.status === 'accepted' &&
      (outcome.syncId === null || outcome.syncId > state.syncId)
    ) {
      state.acceptedAt.set(outcome.transactionId, outcome.syncId ?? 0);
      continue;
    }
    state.pending = state.pending.filter((item) => item.id !== outcome.transactionId);
    state.acceptedAt.delete(outcome.transactionId);
    pendingChanged = true;
    if (outcome.status === 'rejected') {
      state.setRejection({
        transactionId: outcome.transactionId,
        command: entry.command,
        code: outcome.code ?? 'failed',
        reason: outcome.reason ?? 'The command was rejected.',
      });
    }
  }
  return pendingChanged;
}

/** Key combining model name and record ID for metadata maps. */
export function recordKey(model: string, id: string): string {
  return `${model}\u0000${id}`;
}

/** Whether two plain record objects hold the same field values. */
function sameRow(left: RecordRow | undefined, right: RecordRow | undefined): boolean {
  if (left === right) {
    return true;
  }
  if (!left || !right) {
    return false;
  }
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  for (const key of leftKeys) {
    if (!Object.hasOwn(right, key)) {
      return false;
    }
    const leftValue = left[key];
    const rightValue = right[key];
    if (leftValue !== rightValue && JSON.stringify(leftValue) !== JSON.stringify(rightValue)) {
      return false;
    }
  }
  return true;
}

/** Clones a table map shallowly so optimistic overlays never mutate confirmed state. */
function cloneTables(source: TableMap): TableMap {
  const copy: TableMap = new Map();
  for (const [model, rows] of source) {
    copy.set(model, new Map(rows));
  }
  return copy;
}

/** Builds the visible tables by replaying in-flight optimistic local changes over confirmed rows. */
export function buildView(
  confirmed: TableMap,
  pending: ReadonlyArray<Transaction>,
  handlers: ReadonlyMap<string, Replayable>,
): TableMap {
  const next = cloneTables(confirmed);
  const draft: Draft = {
    get: <Row extends RecordRow>(model: Model<Row>, id: string): Row | undefined => {
      const row = next.get(model.name)?.get(id);
      return row && model.is(row) ? row : undefined;
    },
    put: <Row extends RecordRow>(model: Model<Row>, row: Row) => {
      let table = next.get(model.name);
      if (!table) {
        table = new Map();
        next.set(model.name, table);
      }
      table.set(row.id, row);
    },
    remove: (model, id) => {
      next.get(model.name)?.delete(id);
    },
  };
  for (const transaction of pending) {
    const handler = handlers.get(transaction.command);
    if (handler) {
      handler.replay(draft, transaction.input);
    }
  }
  return next;
}

/** Reconciles a newly computed view against the prior view, preserving unchanged references. */
export function reconcileView(
  prev: TableMap,
  rawNext: TableMap,
): {
  readonly view: TableMap;
  readonly changedModels: ReadonlySet<string>;
  readonly changedRecords: ReadonlySet<string>;
} {
  const view: TableMap = new Map();
  const changedModels = new Set<string>();
  const changedRecords = new Set<string>();
  const allModels = new Set([...prev.keys(), ...rawNext.keys()]);

  for (const modelName of allModels) {
    const prevTable = prev.get(modelName);
    const nextTable = rawNext.get(modelName);
    const stableTable = new Map<string, RecordRow>();
    const allIds = new Set([...(prevTable?.keys() ?? []), ...(nextTable?.keys() ?? [])]);
    let modelChanged = false;
    for (const id of allIds) {
      const prevRow = prevTable?.get(id);
      const nextRow = nextTable?.get(id);
      if (nextRow === undefined) {
        modelChanged = true;
        changedRecords.add(recordKey(modelName, id));
      } else if (sameRow(prevRow, nextRow) && prevRow !== undefined) {
        stableTable.set(id, prevRow);
      } else {
        stableTable.set(id, nextRow);
        modelChanged = true;
        changedRecords.add(recordKey(modelName, id));
      }
    }
    if (stableTable.size > 0) {
      view.set(modelName, stableTable);
    }
    if (modelChanged) {
      changedModels.add(modelName);
    }
  }

  return { view, changedModels, changedRecords };
}

/** Applies one server delta or backfill change to `confirmed` and `meta`. */
export function applyIncomingChange(
  confirmed: TableMap,
  meta: Map<string, RecordMeta>,
  recordByName: ReadonlyMap<string, RecordDeclaration>,
  report: (line: string) => void,
  change: Change,
  deltaSyncId: number,
  backfill: boolean,
) {
  const key = recordKey(change.model, change.id);
  if (backfill) {
    const existing = meta.get(key);
    if (existing && existing.syncId > deltaSyncId) {
      return;
    }
  }
  if (change.action === 'delete') {
    confirmed.get(change.model)?.delete(change.id);
    meta.delete(key);
    return;
  }
  const row: RecordRow = { ...change.data, id: change.id };
  const model = recordByName.get(change.model);
  if (model && !model.is(row)) {
    report(
      `The server sent ${change.model} ${change.id}, which does not fit this build. This build is older than the server, so the record was not stored.`,
    );
    return;
  }
  const table = confirmed.get(change.model) ?? new Map<string, RecordRow>();
  confirmed.set(change.model, table);
  table.set(change.id, row);
  meta.set(key, { groups: [...change.groups], syncId: deltaSyncId });
}

/** Validates and loads a saved `PoolState` snapshot into `confirmed`, `meta`, `loaded` and `pending`. */
export function loadSnapshotState(
  state: PoolState,
  target: {
    readonly confirmed: TableMap;
    readonly meta: Map<string, RecordMeta>;
    readonly loaded: Set<string>;
    readonly keepGroup: (group: string) => void;
    readonly recordByName: ReadonlyMap<string, RecordDeclaration>;
    readonly commandByName: ReadonlyMap<string, CommandDeclaration>;
    readonly report: (line: string) => void;
    readonly setRejection: (next: Rejection) => void;
  },
): { readonly syncId: number; readonly pending: Transaction[] } {
  let invalid: { readonly model: string; readonly id: string } | undefined;
  let total = 0;
  for (const [modelName, rows] of Object.entries(state.tables)) {
    const model = target.recordByName.get(modelName);
    total += rows.length;
    for (const row of rows) {
      const { id } = row;
      if (!invalid && model && !model.is(row)) {
        invalid = { model: modelName, id };
      }
    }
  }

  let syncId = 0;
  if (invalid) {
    for (const group of state.groups) {
      target.keepGroup(group);
    }
    target.report(
      `The saved copy of ${invalid.model} ${invalid.id} does not fit this build, so ${total} saved records were dropped and the pool loads again from the server.`,
    );
  } else {
    syncId = state.lastSyncId;
    for (const group of state.groups) {
      target.loaded.add(group);
    }
    for (const [modelName, rows] of Object.entries(state.tables)) {
      const table = new Map<string, RecordRow>();
      for (const row of rows) {
        table.set(row.id, row);
        const entry = state.meta[recordKey(modelName, row.id)];
        target.meta.set(
          recordKey(modelName, row.id),
          entry ?? { groups: [...state.groups], syncId: state.lastSyncId },
        );
      }
      if (table.size > 0) {
        target.confirmed.set(modelName, table);
      }
    }
  }

  const pending: Transaction[] = [];
  for (const transaction of state.pending) {
    const command = target.commandByName.get(transaction.command);
    if (!command || !Fields.matches(command.input, transaction.input)) {
      const reason = `The saved input of ${transaction.command} does not fit this build, so the command was not sent.`;
      target.setRejection({
        transactionId: transaction.id,
        command: transaction.command,
        code: 'invalid-input',
        reason,
      });
      target.report(reason);
      continue;
    }
    pending.push(transaction);
  }
  return { syncId, pending };
}

/** Compares two field values deterministically for sorted ID queries. */
function compareValues(left: unknown, right: unknown): number {
  if (left === right) {
    return 0;
  }
  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }
  return String(left ?? '').localeCompare(String(right ?? ''));
}

/** Computes sorted, filtered record IDs for one model table. */
export function computeIds<Row extends RecordRow>(
  table: ReadonlyMap<string, RecordRow> | undefined,
  model: Model<Row>,
  order?: Order<Row>,
  where?: Where<Row>,
): ReadonlyArray<string> {
  if (!table || table.size === 0) {
    return [];
  }
  const matched: Row[] = [];
  for (const row of table.values()) {
    if (!model.is(row)) {
      continue;
    }
    if (where && String(row[where.field] ?? '') !== where.equals) {
      continue;
    }
    matched.push(row);
  }
  matched.sort((left, right) => {
    if (order) {
      const diff = compareValues(left[order.by], right[order.by]);
      if (diff !== 0) {
        return order.direction === 'desc' ? -diff : diff;
      }
    }
    return left.id.localeCompare(right.id);
  });
  return matched.map((row) => row.id);
}

/** Prunes confirmed records that no longer belong to any loaded sync group. */
export function pruneUnloaded(
  confirmed: TableMap,
  meta: Map<string, RecordMeta>,
  loaded: ReadonlySet<string>,
) {
  for (const [modelName, table] of confirmed) {
    const ids = [...table.keys()];
    for (const id of ids) {
      const entry = meta.get(recordKey(modelName, id));
      if (!entry || !entry.groups.some((group) => loaded.has(group))) {
        table.delete(id);
        meta.delete(recordKey(modelName, id));
      }
    }
  }
}

/** Whether two string arrays contain the exact same IDs in the same order. */
export function sameIds(left: ReadonlyArray<string>, right: ReadonlyArray<string>): boolean {
  if (left.length !== right.length) {
    return false;
  }
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }
  return true;
}
