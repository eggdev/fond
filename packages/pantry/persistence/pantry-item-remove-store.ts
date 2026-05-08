import { createDatabaseClient } from "@repo/database/client";
import {
  removeIdempotentPantryItemByName,
  RemoveIdempotencyFingerprintMismatchError,
  type IdempotentRemovePantryItemByNameResult,
  type RemoveIdempotentPantryItemByNameInput as RemovePantryItemPersistenceInput,
} from "@repo/database/queries/remove-pantry-item-by-name";
import type { RemovePantryItemPersistenceResult } from "@repo/pantry/contracts/pantry-item-read-model";

export { RemoveIdempotencyFingerprintMismatchError };
export type RemovePantryItemByNameInput = RemovePantryItemPersistenceInput;
export type RemovePantryItemByNameResult = RemovePantryItemPersistenceResult;
export type {
  IdempotentRemovePantryItemByNameResult,
  RemovePantryItemPersistenceInput,
  RemovePantryItemPersistenceResult,
};

export interface PantryItemRemoveStore {
  readonly removeIdempotentByName: (
    input: RemovePantryItemPersistenceInput,
  ) => Promise<IdempotentRemovePantryItemByNameResult>;
}

export interface CreatePostgresPantryItemRemoveStoreOptions {
  readonly connectionString?: string;
}

export const createPostgresPantryItemRemoveStore = (
  options: CreatePostgresPantryItemRemoveStoreOptions = {},
): PantryItemRemoveStore => ({
  removeIdempotentByName: async (input) => {
    const client = createDatabaseClient({
      connectionString: options.connectionString,
      maxConnections: 1,
    });

    try {
      return await removeIdempotentPantryItemByName(client.db, input);
    } finally {
      await client.close();
    }
  },
});
