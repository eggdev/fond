import { createDatabaseClient } from "@repo/database/client";

import { executeSetup, formatSetupResult, parseSetupArgs } from "@/commands/setup";

// apps/cli is a delivery adapter. Business logic belongs in package actions.
export const appKind = "app" as const;

// ---------------------------------------------------------------------------
// CLI entrypoint
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const command = process.argv.find((_, i) => i >= 2 && !process.argv[i]!.startsWith("-"));

  if (command !== "setup") {
    const message =
      command === undefined
        ? "No command provided. Usage: fond setup --household <name> --name <display-name>"
        : `Unknown command: ${command}. Available commands: setup`;
    process.stderr.write(message + "\n");
    process.exit(1);
  }

  const args = parseSetupArgs(process.argv);
  const client = createDatabaseClient();

  try {
    const result = await executeSetup(client.db, args);
    process.stdout.write(formatSetupResult(result));
  } finally {
    await client.close();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Error: ${message}\n`);
  process.exit(1);
});
