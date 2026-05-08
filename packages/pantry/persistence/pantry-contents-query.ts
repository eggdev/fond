import { createDatabaseClient } from "@repo/database/client";
import {
  listPantryContents,
  type ListPantryContentsInput as ListPantryContentsPersistenceInput,
} from "@repo/database/queries/list-pantry-contents";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";

export type { ListPantryContentsPersistenceInput, PantryItemPersistenceRow };

export interface PantryContentsQuery {
  readonly listContents: (
    input: ListPantryContentsPersistenceInput,
  ) => Promise<readonly PantryItemPersistenceRow[]>;
}

export interface CreatePostgresPantryContentsQueryOptions {
  readonly connectionString?: string;
}

export const createPostgresPantryContentsQuery = (
  options: CreatePostgresPantryContentsQueryOptions = {},
): PantryContentsQuery => ({
  listContents: async (input) => {
    const client = createDatabaseClient({
      connectionString: options.connectionString,
      maxConnections: 1,
    });

    try {
      return await listPantryContents(client.db, input);
    } finally {
      await client.close();
    }
  },
});
