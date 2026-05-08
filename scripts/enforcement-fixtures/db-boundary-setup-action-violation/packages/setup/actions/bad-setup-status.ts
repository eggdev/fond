import { createDatabaseClient } from "@repo/database/client";
import { loadSetupStatus } from "@repo/database/queries/setup-status";

export const leak = { createDatabaseClient, loadSetupStatus };
