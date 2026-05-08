import { createDatabaseClient } from "@repo/database/client";
import { findActiveLocalSession } from "@repo/database/queries/find-active-local-session";

export const leak = { createDatabaseClient, findActiveLocalSession };
