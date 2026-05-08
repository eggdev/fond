import { createDatabaseClient } from "@repo/database/client";
import {
  consumeIdempotentPantryItemByName,
  ConsumeIdempotencyFingerprintMismatchError,
  type ConsumeIdempotentPantryItemByNameInput as ConsumePantryItemPersistenceInput,
  type IdempotentConsumePantryItemByNameResult,
} from "@repo/database/queries/consume-pantry-item-by-name";
import type { ConsumePantryItemPersistenceResult } from "@repo/pantry/contracts/pantry-item-read-model";

export { ConsumeIdempotencyFingerprintMismatchError };
export type ConsumePantryItemByNameInput = ConsumePantryItemPersistenceInput;
export type ConsumePantryItemByNameResult = ConsumePantryItemPersistenceResult;
export type {
  ConsumePantryItemPersistenceInput,
  ConsumePantryItemPersistenceResult,
  IdempotentConsumePantryItemByNameResult,
};

export interface PantryItemConsumeStore {
  readonly consumeIdempotentByName: (
    input: ConsumePantryItemPersistenceInput,
  ) => Promise<IdempotentConsumePantryItemByNameResult>;
}

export interface CreatePostgresPantryItemConsumeStoreOptions {
  readonly connectionString?: string;
}

export const createPostgresPantryItemConsumeStore = (
  options: CreatePostgresPantryItemConsumeStoreOptions = {},
): PantryItemConsumeStore => ({
  consumeIdempotentByName: async (input) => {
    const client = createDatabaseClient({
      connectionString: options.connectionString,
      maxConnections: 1,
    });

    try {
      return await consumeIdempotentPantryItemByName(client.db, input);
    } finally {
      await client.close();
    }
  },
});
