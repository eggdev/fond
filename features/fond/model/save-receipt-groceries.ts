import * as Types from '@features/fond/model/quick-actions-types';
import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Appends each selected receipt item to Pantry and checks off matching open shopping list items. */
export class SaveReceiptGroceries extends Command.Service<SaveReceiptGroceries>()(
  'fond/SaveReceiptGroceries',
  {
    args: {
      spaceId: Schema.String,
      addedBy: Schema.String,
      items: Schema.Array(Types.ParsedReceiptItemSchema),
      reconcileShoppingIds: Schema.optional(Schema.Array(Schema.String)),
    },
    success: Types.QuickActionsMessage,
    mode: 'queue',
  },
) {
  static readonly layer = this.toLayer(
    Effect.map(Client.ClientSync, (pool) => ({ spaceId, addedBy, items, reconcileShoppingIds }) => {
      const selected = items.filter((item) => item.selected);
      const shoppingIds = reconcileShoppingIds ?? [];
      return Effect.forEach(selected, (item) =>
        Client.runCommand(Contract.addPantryItem, {
          spaceId,
          itemId: item.itemId,
          displayName: item.displayName,
          rawInput: item.rawInput,
          storage: item.storage,
          amount: item.amount,
          unit: item.unit,
          level: 'full',
          matchStatus: item.matchStatus,
          suggestedItemId: item.suggestedItemId,
          suggestedName: item.suggestedName,
          confidence: item.confidence,
          addedBy,
          useBy: null,
        }),
      ).pipe(
        Effect.tap(() =>
          Effect.forEach(shoppingIds, (id) =>
            Client.runCommand(Contract.toggleShoppingItem, { id, checked: true }),
          ),
        ),
        Effect.provideService(Client.ClientSync, pool),
        Effect.as(
          Types.QuickActionsMessage.ReceiptSaveFinished({
            ok: true,
            savedCount: selected.length,
            reconciledCount: shoppingIds.length,
            error: null,
          }),
        ),
      );
    }),
  );
}
