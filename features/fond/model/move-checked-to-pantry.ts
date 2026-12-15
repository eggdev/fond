import type { FondCatalogPayload } from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import { Array, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

function fallbackStorageForAisle(
  aisle: Contract.ShoppingAisle,
  parsedStorage: Contract.PantryStorage,
): Contract.PantryStorage {
  if (aisle === 'frozen') {
    return 'freezer';
  }
  if (parsedStorage !== 'pantry') {
    return parsedStorage;
  }
  if (aisle === 'meat' || aisle === 'dairy' || aisle === 'produce') {
    return 'fridge';
  }
  if (aisle === 'bakery') {
    return 'counter';
  }
  return parsedStorage;
}

function buildPantryInput(
  spaceId: string,
  addedBy: string,
  item: Contract.ShoppingListItem,
  catalog: FondCatalogPayload,
) {
  const rawLine = item.quantity.trim()
    ? `${item.quantity.trim()} ${item.name.trim()}`
    : item.name.trim();
  const parsed = PantryParser.parsePantryLinesLocal(
    rawLine,
    catalog.ingredients,
    catalog.concepts,
  )[0];
  if (parsed) {
    const storage =
      parsed.matchStatus === 'verified'
        ? parsed.storage
        : fallbackStorageForAisle(item.aisle, parsed.storage);
    return {
      spaceId,
      itemId: parsed.itemId,
      displayName: parsed.displayName,
      rawInput: parsed.rawInput,
      storage,
      amount: parsed.amount,
      unit: parsed.unit,
      level: 'full' as const,
      matchStatus: parsed.matchStatus,
      suggestedItemId: parsed.suggestedItemId,
      suggestedName: parsed.suggestedName,
      confidence: parsed.confidence,
      addedBy,
      useBy: null,
    };
  }
  return {
    spaceId,
    itemId: `custom:${PantryParser.slugify(item.name)}`,
    displayName: item.name,
    rawInput: rawLine,
    storage: fallbackStorageForAisle(item.aisle, 'pantry'),
    amount: 1,
    unit: 'each',
    level: 'full' as const,
    matchStatus: 'custom' as const,
    suggestedItemId: null,
    suggestedName: null,
    confidence: null,
    addedBy,
    useBy: null,
  };
}

/** Moves every checked shopping item into the synced Pantry and removes it from the list. */
export class MoveCheckedToPantry extends Command.Service<MoveCheckedToPantry>()(
  'fond/MoveCheckedToPantry',
  {
    args: {
      spaceId: Schema.String,
      addedBy: Schema.String,
      items: Schema.Array(Schema.declare(Contract.shoppingListItemRecord.is)),
      catalog: Messages.FondCatalogSchema,
    },
    success: Messages.FondMessage,
    mode: 'queue',
  },
) {
  static readonly layer = this.toLayer(
    Effect.map(Client.ClientSync, (pool) => ({ spaceId, addedBy, items, catalog }) => {
      const checked = items.filter((item) => item.checked);
      if (Array.isReadonlyArrayEmpty(checked)) {
        return Effect.succeed(
          Messages.FondMessage.ShoppingMoveFinished({
            movedCount: 0,
            error: 'Check off items before moving them to your pantry.',
          }),
        );
      }
      return Effect.forEach(checked, (item) =>
        Client.runCommand(
          Contract.addPantryItem,
          buildPantryInput(spaceId, addedBy, item, catalog),
        ).pipe(
          Effect.flatMap(() => Client.runCommand(Contract.removeShoppingItem, { id: item.id })),
        ),
      ).pipe(
        Effect.provideService(Client.ClientSync, pool),
        Effect.as(
          Messages.FondMessage.ShoppingMoveFinished({ movedCount: checked.length, error: null }),
        ),
      );
    }),
  );
}
