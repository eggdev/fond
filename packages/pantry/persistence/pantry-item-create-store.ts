import { createDatabaseClient } from "@repo/database/client";
import {
  createIdempotentPantryItem,
  IdempotencyFingerprintMismatchError,
  type CreateIdempotentPantryItemInput as CreatePantryItemPersistenceInput,
  type IdempotentPantryItemPersistenceResult,
  type PantryItemPersistenceRow,
} from "@repo/database/queries/create-pantry-item";

export { IdempotencyFingerprintMismatchError };
export type {
  CreatePantryItemPersistenceInput,
  IdempotentPantryItemPersistenceResult,
  PantryItemPersistenceRow,
};

export interface PantryItemCreateStore {
  readonly createIdempotent: (
    input: CreatePantryItemPersistenceInput,
  ) => Promise<IdempotentPantryItemPersistenceResult>;
}

export interface CreatePostgresPantryItemCreateStoreOptions {
  readonly connectionString?: string;
}

export const createPostgresPantryItemCreateStore = (
  options: CreatePostgresPantryItemCreateStoreOptions = {},
): PantryItemCreateStore => ({
  createIdempotent: async (input) => {
    const client = createDatabaseClient({
      connectionString: options.connectionString,
      maxConnections: 1,
    });

    try {
      return await createIdempotentPantryItem(client.db, input);
    } finally {
      await client.close();
    }
  },
});
