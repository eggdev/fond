import * as Gate from '@features/notes/gate';
import * as Access from '@repo/access/contract/access';
import { MembershipIds } from '@repo/access/ui/membership-ids';
import { Space } from '@repo/access/ui/space';
import type { Update } from '@repo/application/ui/update';
import * as Client from '@repo/sync/ui/client';
import { PendingTransaction } from '@repo/sync/ui/pending-transaction';
import { Effect, Layer, Option, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const SpaceRowMessage = UiSchema.TaggedEnum({
  ClickedOpen: {},
  ClickedJoin: {},
  ClickedLeave: {},
  CompletedChange: { transactionId: Schema.String },
});

export class ChangeMembership extends Command.Service<ChangeMembership>()(
  'notes/ChangeMembership',
  {
    args: { spaceId: Schema.String, joining: Schema.Boolean },
    success: SpaceRowMessage,
    mode: 'queue',
  },
) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId, joining }) =>
          Effect.sync(() =>
            SpaceRowMessage.CompletedChange({
              transactionId: pool.run(joining ? Access.joinSpace : Access.leaveSpace, {
                spaceId,
              }),
            }),
          ),
    ),
  );
}

export const spaceRowDefinition = {
  name: 'SpaceRow',
  restore: false as const,
  props: Schema.Struct({ id: Schema.String, current: Schema.Boolean }),
  model: Schema.Struct({ maybeTransactionId: Schema.Option(Schema.String) }),
  message: SpaceRowMessage,
  events: Schema.Literal('ReopenedSpace'),
  queries: {
    space: { query: Space, args: ({ props }: { props: { id: string } }) => ({ id: props.id }) },
    membership: {
      query: MembershipIds,
      args: ({ props }: { props: { id: string } }) => ({ spaceId: props.id }),
    },
    pending: {
      query: PendingTransaction,
      args: ({ model }: { model: { maybeTransactionId: Option.Option<string> } }) =>
        Option.isSome(model.maybeTransactionId)
          ? { transactionId: model.maybeTransactionId.value }
          : undefined,
    },
  },
};

const SpaceRowDef = Component.define(spaceRowDefinition);

export const spaceRowLogic = {
  init: SpaceRowDef.init(() => ({ maybeTransactionId: Option.none() })),

  update: {
    ClickedOpen: ($: Update<typeof SpaceRowDef>) =>
      $.props.current
        ? $.emit('ReopenedSpace')
        : $.run(Gate.OpenNotes.make({ spaceId: $.props.id })),

    ClickedJoin: ($: Update<typeof SpaceRowDef>) =>
      $.run(ChangeMembership.make({ spaceId: $.props.id, joining: true })),

    ClickedLeave: ($: Update<typeof SpaceRowDef>) =>
      $.run(ChangeMembership.make({ spaceId: $.props.id, joining: false })),

    CompletedChange: (
      $: Update<typeof SpaceRowDef>,
      { transactionId }: typeof SpaceRowMessage.cases.CompletedChange.Type,
    ) => $.evolve({ maybeTransactionId: Option.some(transactionId) }),
  },
};

export const spaceRowLayers = Layer.mergeAll(
  Gate.OpenNotes.layer,
  ChangeMembership.layer,
  Space.layer,
  MembershipIds.layer,
  PendingTransaction.layer,
);
