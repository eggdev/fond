type LineWriter = (line: string) => void;

export const helpLines = [
  "Fond CLI",
  "",
  "Commands:",
  "  fond setup bootstrap   Bootstrap local user, household, pantry, and session",
  "    --user-email <email>  Local user email",
  "    --user-name <name>    Local user display name",
  "    --household <name>    Household name",
  "    --pantry <name>       Pantry name",
  "  fond setup status      Show selected local Fond context",
  "  fond recipes create <name> Create a saved household recipe",
  "    --description <text> Recipe description",
  "    --ingredient <text>  Add an ordered ingredient string",
  "    --step <text>        Add an ordered step string",
  "  fond recipes list      List saved household recipes",
  "    --limit <n>          Limit recipes shown (1-50)",
  "  fond recipes show <name> Show a saved household recipe",
  "  fond recipes cook <name> Show a compact cooking card for a saved recipe",
  "  fond recipes check <name> Compare a saved recipe against active pantry items",
  "  fond pantry              List pantry contents",
  "  fond pantry list         List pantry contents",
  "    --use-soon             Show pantry items nearing expiration",
  "    --expired              Show expired pantry items",
  "    --unknown-freshness    Show items without freshness estimates",
  "    --low-confidence       Show low-confidence pantry items",
  "    --stale                Show items with stale pantry evidence",
  "    --category <category>  Filter listed items by category",
  "    --query <text>         Filter listed items by name text",
  "  fond pantry cook         Show quick read-only pantry cooking entry",
  "  fond pantry cook inspect Show pantry cooking inspection checklist",
  "  fond pantry cook handoff Show pantry-to-cooking handoff packet",
  "  fond pantry cook why <name> Explain why an item is cookable or check-first",
  "    --limit <n>            Limit safe cookable candidates",
  "    --include-risky        Include unknown-freshness check-first items",
  "  fond pantry add <name>   Add a pantry item",
  "    --category <category>  Set a freshness category, e.g. produce.leafy",
  "    --purchased <YYYY-MM-DD> Set the purchase date used for freshness",
  "    --quantity <quantity>  Set the pantry quantity label",
  "  fond pantry use <name>   Mark a whole pantry item as used",
  "  fond pantry discard <name> Mark a whole pantry item as discarded",
  "  fond pantry remove <name> Remove a pantry item",
  "",
  "Config:",
  "  FOND_API_BASE_URL        Local API base URL (default: http://127.0.0.1:3000)",
];

export const writeHelp = (stdout: LineWriter) => {
  for (const line of helpLines) {
    stdout(line);
  }
};
