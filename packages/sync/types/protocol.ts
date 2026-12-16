import { GroupNotAllowed } from '@repo/sync/types/group-not-allowed';
import { ServerBehind } from '@repo/sync/types/server-behind';
import * as TypesSessionEnded from '@repo/sync/types/session-ended';
import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

/**
 * The sync protocol. Records travel as plain JSON objects, so the wire form
 * and the stored form are the same, and the client never decodes on load.
 */
const RecordData = Schema.Record(Schema.String, Schema.Unknown);

/**
 * One record that a server change wrote or deleted, with its sync groups. A
 * client gets the change only when it has loaded one of those groups. A
 * delete carries the last data of the record, so its groups are known.
 * `left` names the groups that the record was in before the change and is
 * not in now. The log stores it, and a client of only those groups gets a
 * delete instead. It is an optional key, so each build reads a change with
 * or without it.
 */
export const Change = Schema.Struct({
  model: Schema.String,
  id: Schema.String,
  action: Schema.Literals(['upsert', 'delete']),
  data: Schema.NullOr(RecordData),
  groups: Schema.Array(Schema.String),
  left: Schema.optionalKey(Schema.Array(Schema.String)),
});
export type Change = typeof Change.Type;

/**
 * One event in the server's append-only log. `syncId` only increases inside
 * an organization. `transactionId` names the client transaction that caused
 * it, so the sender can match its own event.
 */
export const Delta = Schema.Struct({
  syncId: Schema.Int,
  transactionId: Schema.NullOr(Schema.String),
  changes: Schema.Array(Change),
});
export type Delta = typeof Delta.Type;

/** New events, in sync ID order, with only the changes of the client's loaded groups. */
const DeltasMessage = Schema.TaggedStruct('Deltas', { deltas: Schema.Array(Delta) });

/**
 * The user and the organization of a connection. Sync IDs belong to one
 * organization, so the same user in another organization is another actor.
 */
export const SyncActor = Schema.Struct({ userId: Schema.String, organizationId: Schema.String });
export type SyncActor = typeof SyncActor.Type;

/**
 * The groups that the client has loaded now. The client deletes each record
 * that is in none of them. `backfill` holds the snapshot of each group that
 * the client loaded just now: the last change of each live record of the
 * group, with the sync ID of that change. The first `Groups` message of a
 * pull names the `actor` of the connection. The client drops a saved copy of
 * another actor before it sends anything. It is an optional key, so an older
 * client ignores it, and an older server does not send it.
 */
const GroupsMessage = Schema.TaggedStruct('Groups', {
  loaded: Schema.Array(Schema.String),
  backfill: Schema.Array(Delta),
  actor: Schema.optionalKey(SyncActor),
});

/**
 * One page of the snapshot of a group that loads. More pages can follow. The
 * `Groups` message that names the group comes last, with the last page as
 * its backfill. Only a client that asked for pages in `Load` gets this
 * message, so an older build never reads it.
 */
const PageMessage = Schema.TaggedStruct('Page', {
  group: Schema.String,
  backfill: Schema.Array(Delta),
});

export const SyncMessage = Schema.Union([DeltasMessage, GroupsMessage, PageMessage]);
export type SyncMessage = typeof SyncMessage.Type;

/** One run of a command, as the client sends it. */
export const Transaction = Schema.Struct({
  id: Schema.String,
  command: Schema.String,
  input: Schema.Unknown,
});
export type Transaction = typeof Transaction.Type;

/**
 * The answer for one transaction. An accepted one names the event that holds
 * it. A rejected one has the stable `code` of its refusal and the `reason`
 * for the person. `code` is an optional key, so a client still reads the
 * answer of a server that does not send it.
 */
export const Outcome = Schema.Struct({
  transactionId: Schema.String,
  status: Schema.Literals(['accepted', 'rejected']),
  syncId: Schema.NullOr(Schema.Int),
  reason: Schema.NullOr(Schema.String),
  code: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
export type Outcome = typeof Outcome.Type;

/** The most transactions that one `Push` holds. A longer queue goes in more pushes, in order. */
export const transactionsPerPush = 100;

/**
 * The calls of the sync engine, over one socket for each organization.
 * `Pull` names the groups that the client loaded before, and streams
 * messages. `Load` asks the open `Pull` stream to load one more group.
 * `Push` holds at most `transactionsPerPush` transactions.
 */
export class SyncRpcs extends RpcGroup.make(
  Rpc.make('Push', {
    payload: { transactions: Schema.Array(Transaction) },
    success: Schema.Array(Outcome),
  }),
  Rpc.make('Pull', {
    payload: {
      lastSyncId: Schema.Int,
      groups: Schema.Array(Schema.String),
      // The digest of the client's contracts. An optional key, so the server
      // still reads the call of a build that does not send it.
      contract: Schema.optionalKey(Schema.String),
      // The client reads a snapshot at the start of the stream in `Page`
      // messages. An optional key, as in `Load`.
      pages: Schema.optionalKey(Schema.Boolean),
    },
    success: SyncMessage,
    error: Schema.Union([TypesSessionEnded.SessionEnded, ServerBehind]),
    stream: true,
  }),
  Rpc.make('Load', {
    payload: {
      group: Schema.String,
      // The client reads a snapshot in `Page` messages. An optional key, so
      // a build that does not send it gets the whole snapshot in one message.
      pages: Schema.optionalKey(Schema.Boolean),
    },
    error: GroupNotAllowed,
  }),
) {}
