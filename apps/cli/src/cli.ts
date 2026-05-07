type FetchLike = (request: Request) => Promise<Response>;

type LineWriter = (line: string) => void;

interface RunFondCliOptions {
  readonly argv: readonly string[];
  readonly env: Record<string, string | undefined>;
  readonly fetch: FetchLike;
  readonly stderr: LineWriter;
  readonly stdout: LineWriter;
}

interface ApiProblem {
  readonly title?: string;
  readonly status?: number;
  readonly category?: string;
  readonly code?: string;
  readonly detail?: string;
}

interface PantryCreateResponse {
  readonly item?: {
    readonly id?: string;
    readonly name?: string;
    readonly estimatedExpirationAt?: string | null;
  };
}

interface PantryConsumeResponse {
  readonly consumed?: boolean;
  readonly item?: {
    readonly id?: string;
    readonly name?: string;
  } | null;
}

interface PantryRemoveResponse {
  readonly removed?: boolean;
  readonly item?: {
    readonly id?: string;
    readonly name?: string;
  } | null;
}

interface PantryListItem {
  readonly id?: string;
  readonly name?: string;
  readonly quantityEstimate?: string | null;
  readonly signals?: {
    readonly freshnessStatus?: "fresh" | "use_soon" | "expired" | "unknown";
    readonly lowConfidence?: boolean;
    readonly stale?: boolean;
  };
}

interface PantryListResponse {
  readonly items?: readonly PantryListItem[];
  readonly summary?: {
    readonly itemCount?: number;
    readonly lowConfidenceCount?: number;
    readonly staleCount?: number;
    readonly freshness?: {
      readonly expiredCount?: number;
      readonly unknownCount?: number;
      readonly useSoonCount?: number;
    };
  };
}

interface PantryCookableCandidate {
  readonly id?: string;
  readonly name?: string;
  readonly quantityEstimate?: string | null;
}

interface PantryRiskyCookableCandidate extends PantryCookableCandidate {
  readonly reasons?: readonly string[];
}

interface PantryCookableResponse {
  readonly primary?: readonly PantryCookableCandidate[];
  readonly supporting?: readonly PantryCookableCandidate[];
  readonly risky?: readonly PantryRiskyCookableCandidate[];
  readonly summary?: {
    readonly resultClass?: "ok" | "no_safe_candidates" | "empty";
  };
}

interface PantryCookableBriefResponse {
  readonly resultClass?: "ready" | "support_only" | "no_safe_candidates" | "empty";
  readonly focus?: readonly PantryCookableCandidate[];
  readonly supporting?: readonly PantryCookableCandidate[];
  readonly checkFirst?: readonly PantryRiskyCookableCandidate[];
  readonly brief?: string;
}

interface PantryCookableSeedResponse {
  readonly resultClass?: "ready" | "support_only" | "no_safe_candidates" | "empty";
  readonly anchor?: PantryCookableCandidate | null;
  readonly companions?: readonly PantryCookableCandidate[];
  readonly checkFirst?: readonly PantryRiskyCookableCandidate[];
  readonly seed?: string;
}

interface PantrySeedExplainReason {
  readonly item?: PantryCookableCandidate;
  readonly reasons?: readonly string[];
  readonly explanation?: string;
}

interface PantrySeedExplainResponse extends PantryCookableSeedResponse {
  readonly anchorReason?: PantrySeedExplainReason | null;
  readonly companionReasons?: readonly PantrySeedExplainReason[];
  readonly excludedReasons?: readonly PantrySeedExplainReason[];
  readonly selectionRules?: readonly string[];
  readonly explanation?: string;
}

interface PantryCookingHandoffPacket {
  readonly anchorName?: string | null;
  readonly companionNames?: readonly string[];
  readonly avoidNames?: readonly string[];
  readonly reasonSummary?: string;
  readonly sourceActionName?: "pantry.seed.explain";
  readonly noRecipeGenerated?: boolean;
}

interface PantryCookingHandoffResponse {
  readonly resultClass?: "ready" | "support_only" | "no_safe_candidates" | "empty";
  readonly seed?: {
    readonly anchor?: PantryCookableCandidate | null;
    readonly companions?: readonly PantryCookableCandidate[];
    readonly checkFirst?: readonly PantryRiskyCookableCandidate[];
  };
  readonly safeToUse?: readonly PantryCookableCandidate[];
  readonly checkFirst?: readonly PantryRiskyCookableCandidate[];
  readonly handoff?: string;
  readonly packet?: PantryCookingHandoffPacket;
}

interface PantryCookingReadinessResponse {
  readonly readinessClass?: "ready_to_cook" | "support_only_ready" | "inspect_first" | "empty";
  readonly handoffResultClass?: "ready" | "support_only" | "no_safe_candidates" | "empty";
  readonly safeCount?: number;
  readonly checkFirstCount?: number;
  readonly anchorName?: string | null;
  readonly companionNames?: readonly string[];
  readonly checkFirstNames?: readonly string[];
  readonly summary?: string;
  readonly detailRoute?: string;
  readonly sourceActionName?: "pantry.cooking.handoff";
}

interface PantryCookingInspectionResponse {
  readonly inspectionClass?:
    | "no_inspection_needed"
    | "inspection_recommended"
    | "inspection_required"
    | "empty";
  readonly readinessClass?: "ready_to_cook" | "support_only_ready" | "inspect_first" | "empty";
  readonly handoffResultClass?: "ready" | "support_only" | "no_safe_candidates" | "empty";
  readonly safeCount?: number;
  readonly checkFirstCount?: number;
  readonly safeHandoff?: {
    readonly anchorName?: string | null;
    readonly companionNames?: readonly string[];
  };
  readonly inspectionItems?: readonly {
    readonly name?: string;
    readonly position?: number;
    readonly instruction?: string;
  }[];
  readonly checklist?: readonly string[];
  readonly summary?: string;
  readonly readinessRoute?: string;
  readonly detailRoute?: string;
  readonly sourceActionName?: "pantry.cooking.readiness";
}

interface PantryCookingStatusResponse {
  readonly statusClass?: "ready" | "ready_with_inspection" | "blocked_by_inspection" | "empty";
  readonly inspectionClass?: PantryCookingInspectionResponse["inspectionClass"];
  readonly readinessClass?: PantryCookingReadinessResponse["readinessClass"];
  readonly handoffResultClass?: PantryCookingReadinessResponse["handoffResultClass"];
  readonly safeCount?: number;
  readonly inspectionCount?: number;
  readonly safeHandoff?: PantryCookingInspectionResponse["safeHandoff"];
  readonly inspectionPreview?: readonly string[];
  readonly statusLines?: readonly string[];
  readonly nextReadOnlyRoutes?: readonly string[];
  readonly nextReadOnlyCommands?: readonly string[];
  readonly summary?: string;
  readonly sourceActionName?: "pantry.cooking.inspection";
}

interface PantryCookingStatusExplanationResponse {
  readonly statusClass?: PantryCookingStatusResponse["statusClass"];
  readonly inspectionClass?: PantryCookingInspectionResponse["inspectionClass"];
  readonly readinessClass?: PantryCookingReadinessResponse["readinessClass"];
  readonly handoffResultClass?: PantryCookingReadinessResponse["handoffResultClass"];
  readonly safeHandoff?: PantryCookingInspectionResponse["safeHandoff"];
  readonly inspectionPreview?: readonly string[];
  readonly nextReadOnlyCommands?: readonly string[];
  readonly whyLines?: readonly string[];
  readonly decisionFactors?: readonly string[];
  readonly summary?: string;
  readonly statusRoute?: "/pantry/cookable/status";
  readonly sourceActionName?: "pantry.cooking.status";
}

interface PantryCookingNextResponse {
  readonly statusClass?: PantryCookingStatusResponse["statusClass"];
  readonly inspectionClass?: PantryCookingInspectionResponse["inspectionClass"];
  readonly readinessClass?: PantryCookingReadinessResponse["readinessClass"];
  readonly safeHandoff?: PantryCookingInspectionResponse["safeHandoff"];
  readonly inspectionPreview?: readonly string[];
  readonly availableReadOnlyCommands?: readonly string[];
  readonly nextStepClass?:
    | "open_handoff"
    | "inspect_first"
    | "explain_status"
    | "no_read_only_step";
  readonly nextCommand?: string | null;
  readonly nextRoute?: string | null;
  readonly whyNext?: readonly string[];
  readonly deferredBecause?: readonly string[];
  readonly sourceActionName?: "pantry.cooking.status.explain";
  readonly statusRoute?: "/pantry/cookable/status";
  readonly explanationRoute?: "/pantry/cookable/status/explain";
}

interface PantryCookingGuideResponse {
  readonly statusClass?: PantryCookingStatusResponse["statusClass"];
  readonly inspectionClass?: PantryCookingInspectionResponse["inspectionClass"];
  readonly readinessClass?: PantryCookingReadinessResponse["readinessClass"];
  readonly safeHandoff?: PantryCookingInspectionResponse["safeHandoff"];
  readonly inspectionPreview?: readonly string[];
  readonly availableReadOnlyCommands?: readonly string[];
  readonly nextStepClass?:
    | "open_handoff"
    | "inspect_first"
    | "explain_status"
    | "no_read_only_step";
  readonly nextCommand?: string | null;
  readonly nextRoute?: string | null;
  readonly guideLines?: readonly string[];
  readonly guideSections?: readonly {
    readonly id?: string;
    readonly title?: string;
    readonly lines?: readonly string[];
  }[];
  readonly deferredBecause?: readonly string[];
  readonly sourceActionName?: "pantry.cooking.next";
  readonly nextRouteSource?: "/pantry/cookable/status/next";
  readonly statusRoute?: "/pantry/cookable/status";
  readonly explanationRoute?: "/pantry/cookable/status/explain";
}

interface PantryCookingEntryResponse {
  readonly entryState?: "ready" | "inspect_first" | "support_only" | "empty";
  readonly headline?: string;
  readonly primaryCommand?: string | null;
  readonly primaryRoute?: string | null;
  readonly guideCommand?: string;
  readonly guideRoute?: "/pantry/cookable/status/guide";
  readonly statusClass?: PantryCookingStatusResponse["statusClass"];
  readonly inspectionClass?: PantryCookingInspectionResponse["inspectionClass"];
  readonly readinessClass?: PantryCookingReadinessResponse["readinessClass"];
  readonly safeHandoff?: PantryCookingInspectionResponse["safeHandoff"];
  readonly inspectionPreview?: readonly string[];
  readonly availableReadOnlyCommands?: readonly string[];
  readonly nextStepClass?:
    | "open_handoff"
    | "inspect_first"
    | "explain_status"
    | "no_read_only_step";
  readonly entryLines?: readonly string[];
  readonly deferredBecause?: readonly string[];
  readonly sourceActionName?: "pantry.cooking.guide";
}

interface PantryCookableExplainResponse {
  readonly item?: {
    readonly id?: string;
    readonly name?: string;
    readonly estimatedExpirationAt?: string | null;
    readonly freshnessStatus?: "fresh" | "use_soon" | "expired" | "unknown";
    readonly effectiveConfidence?: number;
  } | null;
  readonly matchedCount?: number;
  readonly reasons?: readonly string[];
  readonly resultClass?: "safe_primary" | "safe_supporting" | "check_first" | "not_found";
  readonly explanation?: string;
}

interface SetupBootstrapResponse {
  readonly user?: { readonly id?: string; readonly email?: string; readonly displayName?: string };
  readonly household?: { readonly id?: string; readonly name?: string; readonly role?: string };
  readonly pantry?: { readonly id?: string; readonly name?: string };
  readonly localSession?: { readonly id?: string; readonly active?: boolean };
}

interface SetupStatusResponse {
  readonly bootstrapped?: boolean;
  readonly user?: {
    readonly id?: string;
    readonly email?: string | null;
    readonly displayName?: string;
  };
  readonly household?: { readonly id?: string; readonly name?: string; readonly role?: string };
  readonly pantries?: readonly { readonly id?: string; readonly name?: string }[];
  readonly recipes?: readonly { readonly id?: string; readonly name?: string }[];
}

interface RecipesListResponse {
  readonly recipes?: readonly {
    readonly id?: string;
    readonly name?: string;
    readonly ingredientCount?: number;
    readonly stepCount?: number;
  }[];
}

interface RecipesCreateResponse {
  readonly recipe?: {
    readonly id?: string;
    readonly householdId?: string;
    readonly name?: string;
    readonly ingredientCount?: number;
    readonly stepCount?: number;
  };
  readonly household?: { readonly id?: string; readonly name?: string };
}

interface RecipesShowResponse {
  readonly recipe?: {
    readonly id?: string;
    readonly householdId?: string;
    readonly name?: string;
    readonly description?: string | null;
    readonly ingredients?: readonly string[];
    readonly steps?: readonly string[];
    readonly source?: string;
    readonly createdAt?: string;
    readonly updatedAt?: string;
  };
}

interface RecipesCookResponse {
  readonly recipe?: {
    readonly id?: string;
    readonly householdId?: string;
    readonly name?: string;
    readonly description?: string | null;
    readonly source?: string;
    readonly createdAt?: string;
    readonly updatedAt?: string;
  };
  readonly prepChecklist?: readonly { readonly position?: number; readonly text?: string }[];
  readonly cookSteps?: readonly { readonly position?: number; readonly text?: string }[];
  readonly summary?: string;
  readonly deferredBecause?: readonly string[];
}

interface RecipesCheckResponse {
  readonly recipe?: {
    readonly id?: string;
    readonly householdId?: string;
    readonly name?: string;
    readonly description?: string | null;
    readonly source?: string;
    readonly createdAt?: string;
    readonly updatedAt?: string;
  };
  readonly ingredients?: readonly {
    readonly position?: number;
    readonly text?: string;
    readonly status?: "in_pantry" | "missing";
    readonly matchedPantryItem?: {
      readonly id?: string;
      readonly name?: string;
      readonly quantityEstimate?: string | null;
      readonly confidence?: number;
      readonly estimatedExpirationAt?: string | null;
    };
  }[];
  readonly summary?: string;
  readonly coverage?: {
    readonly ingredientCount?: number;
    readonly inPantryCount?: number;
    readonly missingCount?: number;
  };
  readonly deferredBecause?: readonly string[];
}

interface SetupBootstrapArgs {
  readonly userEmail: string;
  readonly userName: string;
  readonly householdName: string;
  readonly pantryName: string;
}

interface RecipesCreateArgs {
  readonly name: string;
  readonly description?: string;
  readonly notes?: string;
  readonly ingredients: readonly string[];
  readonly steps: readonly string[];
}

interface RecipesListArgs {
  readonly limit?: number;
}

interface RecipesShowArgs {
  readonly name: string;
}

interface RecipesCookArgs {
  readonly name: string;
}

interface RecipesCheckArgs {
  readonly name: string;
}

interface PantryAddArgs {
  readonly category?: string;
  readonly eventTime?: string;
  readonly name: string;
  readonly quantityEstimate?: string;
}

interface PantryListArgs {
  readonly attention?: "use_soon" | "expired" | "unknown" | "low_confidence" | "stale";
  readonly category?: string;
  readonly query?: string;
}

interface PantryCookableArgs {
  readonly includeRisky?: boolean;
  readonly limit?: number;
}

const defaultApiBaseUrl = "http://127.0.0.1:3000";

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, "");

const apiBaseUrlFromEnv = (env: Record<string, string | undefined>) =>
  trimTrailingSlash(env.FOND_API_BASE_URL?.trim() || defaultApiBaseUrl);

const helpLines = [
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
  "  fond pantry cookable     Show safe pantry items to cook around",
  "  fond pantry cookable brief Show safe focus/support/check-first cooking prep",
  "  fond pantry cookable seed Show one safe pantry anchor with companions",
  "  fond pantry cookable seed why Explain why the pantry seed was selected",
  "  fond pantry cookable handoff Show pantry-to-cooking handoff packet",
  "  fond pantry cookable ready Show pantry cooking readiness status",
  "  fond pantry cookable ready inspect Show pantry cooking inspection checklist",
  "  fond pantry cookable status Show read-only pantry cooking status card",
  "  fond pantry cookable status why Explain the read-only pantry cooking status",
  "  fond pantry cookable status next Show the single next read-only pantry cooking detail",
  "  fond pantry cookable status guide Show a compact read-only pantry cooking guide card",
  "  fond pantry cookable status entry Show the compact pantry cooking entry card",
  "  fond pantry cookable why <name> Explain why an item is cookable or check-first",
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

const writeHelp = (stdout: LineWriter) => {
  for (const line of helpLines) {
    stdout(line);
  }
};

const readJson = async (response: Response): Promise<unknown> => {
  const text = await response.text();

  if (text.length === 0) {
    return {};
  }

  return JSON.parse(text) as unknown;
};

const formatApiProblem = (body: unknown, fallbackStatus: number) => {
  const problem = (typeof body === "object" && body !== null ? body : {}) as ApiProblem;
  const category = problem.category ?? "api";
  const code = problem.code ?? `http.${fallbackStatus}`;
  const title = problem.title ?? "API request failed.";
  const detail = problem.detail ? ` ${problem.detail}` : "";

  return `API error ${category}/${code}: ${title}${detail}`;
};

const requestJson = async <T>(request: Request, fetchImpl: FetchLike) => {
  const response = await fetchImpl(request);
  const body = await readJson(response);

  if (!response.ok) {
    throw new Error(formatApiProblem(body, response.status));
  }

  return body as T;
};

const createRecipesIdempotencyKey = () => `cli-recipes-create-${crypto.randomUUID()}`;

const createAddIdempotencyKey = () => `cli-pantry-add-${crypto.randomUUID()}`;

const createRemoveIdempotencyKey = () => `cli-pantry-remove-${crypto.randomUUID()}`;

const createConsumeIdempotencyKey = (reason: "used" | "discarded") =>
  `cli-pantry-${reason === "used" ? "use" : "discard"}-${crypto.randomUUID()}`;

const parseDateFlag = (dateText: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
    throw new Error("--purchased must use YYYY-MM-DD.");
  }

  return `${dateText}T00:00:00.000Z`;
};

const parseSetupBootstrapArgs = (args: readonly string[]): SetupBootstrapArgs => {
  const values: Partial<Record<keyof SetupBootstrapArgs, string>> = {};
  const fields: Record<string, keyof SetupBootstrapArgs> = {
    "--user-email": "userEmail",
    "--user-name": "userName",
    "--household": "householdName",
    "--pantry": "pantryName",
  };

  for (let index = 0; index < args.length; index += 1) {
    const part = args[index];
    const field = fields[part];
    if (!field) {
      throw new Error(`Unknown setup bootstrap flag: ${part}`);
    }
    const value = args[index + 1];
    if (!value) {
      throw new Error(`${part} requires a value.`);
    }
    values[field] = value;
    index += 1;
  }

  if (!values.userEmail || !values.userName || !values.householdName || !values.pantryName) {
    throw new Error(
      "fond setup bootstrap requires --user-email --user-name --household and --pantry.",
    );
  }

  return values as SetupBootstrapArgs;
};

const parseRecipesCreateArgs = (args: readonly string[]): RecipesCreateArgs => {
  const nameParts: string[] = [];
  const ingredients: string[] = [];
  const steps: string[] = [];
  let description: string | undefined;
  let notes: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const part = args[index];
    if (
      part === "--description" ||
      part === "--notes" ||
      part === "--ingredient" ||
      part === "--step"
    ) {
      const value = args[index + 1];
      if (!value) {
        throw new Error(`${part} requires a value.`);
      }
      if (part === "--description") description = value;
      else if (part === "--notes") notes = value;
      else if (part === "--ingredient") ingredients.push(value);
      else steps.push(value);
      index += 1;
      continue;
    }
    nameParts.push(part);
  }

  const name = nameParts.join(" ").trim();
  if (!name) {
    throw new Error("fond recipes create requires a recipe name.");
  }

  return { name, description, notes, ingredients, steps };
};

const parseRecipesListArgs = (args: readonly string[]): RecipesListArgs => {
  let limit: number | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const part = args[index];
    if (part !== "--limit") {
      throw new Error(`Unknown recipes list flag: ${part}`);
    }
    const value = args[index + 1];
    if (!value) {
      throw new Error("--limit requires a value.");
    }
    if (!/^\d+$/.test(value)) {
      throw new Error("--limit must be between 1 and 50.");
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 50) {
      throw new Error("--limit must be between 1 and 50.");
    }
    limit = parsed;
    index += 1;
  }

  return { limit };
};

const parseRecipesShowArgs = (args: readonly string[]): RecipesShowArgs => {
  const name = args.join(" ").trim();
  if (!name) {
    throw new Error("fond recipes show requires a recipe name.");
  }
  return { name };
};

const parseRecipesCookArgs = (args: readonly string[]): RecipesCookArgs => {
  const name = args.join(" ").trim();
  if (!name) {
    throw new Error("fond recipes cook requires a recipe name.");
  }
  return { name };
};

const parseRecipesCheckArgs = (args: readonly string[]): RecipesCheckArgs => {
  const name = args.join(" ").trim();
  if (!name) {
    throw new Error("fond recipes check requires a recipe name.");
  }
  return { name };
};

const parsePantryAddArgs = (args: readonly string[]): PantryAddArgs => {
  const nameParts: string[] = [];
  let category: string | undefined;
  let eventTime: string | undefined;
  let quantityEstimate: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const part = args[index];

    if (part === "--category" || part === "--purchased" || part === "--quantity") {
      const value = args[index + 1];
      if (!value) {
        throw new Error(`${part} requires a value.`);
      }

      if (part === "--category") {
        category = value;
      } else if (part === "--purchased") {
        eventTime = parseDateFlag(value);
      } else {
        quantityEstimate = value;
      }

      index += 1;
      continue;
    }

    nameParts.push(part);
  }

  return {
    category,
    eventTime,
    name: nameParts.join(" "),
    quantityEstimate,
  };
};

const attentionFlagValues: Record<string, PantryListArgs["attention"]> = {
  "--use-soon": "use_soon",
  "--expired": "expired",
  "--unknown-freshness": "unknown",
  "--low-confidence": "low_confidence",
  "--stale": "stale",
};

const parsePantryListArgs = (args: readonly string[]): PantryListArgs => {
  let attention: PantryListArgs["attention"];
  let category: string | undefined;
  let query: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const part = args[index];
    const attentionValue = attentionFlagValues[part];

    if (attentionValue) {
      if (attention) {
        throw new Error("Only one pantry attention filter can be used at a time.");
      }
      attention = attentionValue;
      continue;
    }

    if (part === "--category" || part === "--query") {
      const value = args[index + 1];
      if (!value) {
        throw new Error(`${part} requires a value.`);
      }

      if (part === "--category") {
        category = value;
      } else {
        query = value;
      }

      index += 1;
      continue;
    }

    throw new Error(`Unknown pantry list flag: ${part}`);
  }

  return { attention, category, query };
};

const parsePantryCookableArgs = (args: readonly string[]): PantryCookableArgs => {
  let includeRisky: boolean | undefined;
  let limit: number | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const part = args[index];

    if (part === "--include-risky") {
      includeRisky = true;
      continue;
    }

    if (part === "--limit") {
      const value = args[index + 1];
      if (!value) {
        throw new Error("--limit requires a value.");
      }
      if (!/^\d+$/.test(value)) {
        throw new Error("--limit must be a positive integer.");
      }
      limit = Number(value);
      if (!Number.isSafeInteger(limit) || limit < 1) {
        throw new Error("--limit must be a positive integer.");
      }
      index += 1;
      continue;
    }

    throw new Error(`Unknown pantry cookable flag: ${part}`);
  }

  return { includeRisky, limit };
};

const setupBootstrap = async (args: SetupBootstrapArgs, options: RunFondCliOptions) => {
  const response = await requestJson<SetupBootstrapResponse>(
    new Request(`${apiBaseUrlFromEnv(options.env)}/setup/bootstrap`, {
      body: JSON.stringify({
        userEmail: args.userEmail,
        userName: args.userName,
        householdName: args.householdName,
        pantryName: args.pantryName,
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
    }),
    options.fetch,
  );

  const displayName = response.user?.displayName ?? args.userName;
  const email = response.user?.email ?? args.userEmail;
  options.stdout(`User: ${displayName} <${email}>`);
  options.stdout(`Household: ${response.household?.name ?? args.householdName}`);
  options.stdout(`Pantry: ${response.pantry?.name ?? args.pantryName}`);
  options.stdout(
    `Local session: ${response.localSession?.active === false ? "inactive" : "active"}`,
  );
  options.stdout('Next: fond recipes create "Soy-Garlic Salmon Bowl" ...');
};

const setupStatus = async (options: RunFondCliOptions) => {
  const response = await requestJson<SetupStatusResponse>(
    new Request(`${apiBaseUrlFromEnv(options.env)}/setup/status`, { method: "GET" }),
    options.fetch,
  );

  if (response.bootstrapped === false) {
    options.stdout("Fond local setup is not bootstrapped.");
    options.stdout(
      "Next: fond setup bootstrap --user-email <email> --user-name <name> --household <name> --pantry <name>",
    );
    return;
  }

  const userName = response.user?.displayName ?? response.user?.id ?? "Unknown user";
  const email = response.user?.email ? ` <${response.user.email}>` : "";
  const householdName = response.household?.name ?? response.household?.id ?? "Unknown household";
  const role = response.household?.role ? ` (${response.household.role})` : "";
  const pantries = response.pantries ?? [];
  const recipes = response.recipes ?? [];
  const pantryNames = pantries.map((pantry) => pantry.name ?? pantry.id ?? "Unnamed pantry");
  const latestRecipe = recipes[0]?.name ?? recipes[0]?.id;

  options.stdout(`User: ${userName}${email}`);
  options.stdout(`Household: ${householdName}${role}`);
  options.stdout(
    `Pantries: ${pantries.length}${pantryNames.length > 0 ? ` — ${pantryNames.join(", ")}` : ""}`,
  );
  options.stdout(`Recipes: ${recipes.length}${latestRecipe ? ` — latest ${latestRecipe}` : ""}`);
};

const createRecipe = async (args: RecipesCreateArgs, options: RunFondCliOptions) => {
  const response = await requestJson<RecipesCreateResponse>(
    new Request(`${apiBaseUrlFromEnv(options.env)}/recipes`, {
      body: JSON.stringify({
        name: args.name,
        ...(args.description ? { description: args.description } : {}),
        ...(args.notes ? { notes: args.notes } : {}),
        ingredients: args.ingredients,
        steps: args.steps,
      }),
      headers: {
        "content-type": "application/json",
        "x-idempotency-key": createRecipesIdempotencyKey(),
      },
      method: "POST",
    }),
    options.fetch,
  );

  options.stdout(`Recipe created: ${response.recipe?.name ?? args.name}`);
  options.stdout(
    `Household: ${response.household?.name ?? response.recipe?.householdId ?? "unknown"}`,
  );
  options.stdout(`Ingredients: ${response.recipe?.ingredientCount ?? args.ingredients.length}`);
  options.stdout(`Steps: ${response.recipe?.stepCount ?? args.steps.length}`);
};

const renderRecipeListCount = (count: number) => `Recipes: ${count}`;

const renderRecipeLine = (recipe: NonNullable<RecipesListResponse["recipes"]>[number]) => {
  const name = recipe.name ?? recipe.id ?? "Unnamed recipe";
  const ingredientCount = recipe.ingredientCount ?? 0;
  const stepCount = recipe.stepCount ?? 0;
  const ingredientLabel = ingredientCount === 1 ? "ingredient" : "ingredients";
  const stepLabel = stepCount === 1 ? "step" : "steps";
  return `- ${name} — ${ingredientCount} ${ingredientLabel}, ${stepCount} ${stepLabel}`;
};

const listRecipes = async (args: RecipesListArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/recipes`);
  if (args.limit !== undefined) {
    url.searchParams.set("limit", String(args.limit));
  }

  const response = await requestJson<RecipesListResponse>(
    new Request(url.toString(), { method: "GET" }),
    options.fetch,
  );
  const recipes = response.recipes ?? [];

  if (recipes.length === 0) {
    options.stdout("No saved recipes yet.");
    options.stdout('Next: fond recipes create "Soy-Garlic Salmon Bowl" ...');
    return;
  }

  options.stdout(renderRecipeListCount(recipes.length));
  for (const recipe of recipes) {
    options.stdout(renderRecipeLine(recipe));
  }
};

const showRecipe = async (args: RecipesShowArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/recipes/show`);
  url.searchParams.set("name", args.name);
  const response = await requestJson<RecipesShowResponse>(
    new Request(url.toString(), { method: "GET" }),
    options.fetch,
  );
  const recipe = response.recipe ?? {};

  options.stdout(recipe.name ?? args.name);
  if (recipe.description) {
    options.stdout(recipe.description);
  }
  options.stdout("");
  options.stdout("Ingredients:");
  for (const ingredient of recipe.ingredients ?? []) {
    options.stdout(`- ${ingredient}`);
  }
  options.stdout("");
  options.stdout("Steps:");
  (recipe.steps ?? []).forEach((step, index) => {
    options.stdout(`${index + 1}. ${step}`);
  });
};

const cookRecipe = async (args: RecipesCookArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/recipes/cook`);
  url.searchParams.set("name", args.name);
  const response = await requestJson<RecipesCookResponse>(
    new Request(url.toString(), { method: "GET" }),
    options.fetch,
  );
  const recipe = response.recipe ?? {};

  options.stdout(`Cook: ${recipe.name ?? args.name}`);
  if (recipe.description) {
    options.stdout(recipe.description);
  }
  options.stdout("");
  options.stdout("Prep checklist:");
  for (const item of response.prepChecklist ?? []) {
    options.stdout(`[ ] ${item.position ?? ""}. ${item.text ?? ""}`.trim());
  }
  options.stdout("");
  options.stdout("Cooking steps:");
  for (const step of response.cookSteps ?? []) {
    options.stdout(`${step.position ?? ""}. ${step.text ?? ""}`.trim());
  }
  options.stdout("");
  options.stdout("No pantry matching, grocery list, timers, or session tracking yet.");
};

const pantryMatchedLabel = (
  item: NonNullable<NonNullable<RecipesCheckResponse["ingredients"]>[number]["matchedPantryItem"]>,
) => {
  const name = item.name ?? "unknown item";
  return item.quantityEstimate ? `${name} (${item.quantityEstimate})` : name;
};

const checkIngredientLine = (
  prefix: "[x]" | "[ ]",
  item: NonNullable<RecipesCheckResponse["ingredients"]>[number],
) => `${prefix} ${item.position ?? ""}. ${item.text ?? ""}`.trim();

const checkRecipe = async (args: RecipesCheckArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/recipes/check`);
  url.searchParams.set("name", args.name);
  const response = await requestJson<RecipesCheckResponse>(
    new Request(url.toString(), { method: "GET" }),
    options.fetch,
  );
  const recipe = response.recipe ?? {};
  const ingredients = response.ingredients ?? [];
  const inPantry = ingredients.filter((item) => item.status === "in_pantry");
  const missing = ingredients.filter((item) => item.status !== "in_pantry");

  options.stdout(`Recipe check: ${recipe.name ?? args.name}`);
  options.stdout(response.summary ?? `${inPantry.length} in pantry, ${missing.length} missing`);
  options.stdout("");
  if (inPantry.length > 0) {
    options.stdout("In pantry:");
    for (const item of inPantry) {
      const pantryLabel = item.matchedPantryItem
        ? ` — pantry: ${pantryMatchedLabel(item.matchedPantryItem)}`
        : "";
      options.stdout(`${checkIngredientLine("[x]", item)}${pantryLabel}`);
    }
    options.stdout("");
  }
  options.stdout("Missing from pantry:");
  if (missing.length === 0) {
    options.stdout("No missing saved ingredient strings.");
  } else {
    for (const item of missing) {
      options.stdout(checkIngredientLine("[ ]", item));
    }
  }
  options.stdout("");
  options.stdout(
    "No grocery list, shopping suggestion, pantry decrement, or fuzzy ingredient parsing yet.",
  );
};

const addPantryItem = async (args: PantryAddArgs, options: RunFondCliOptions) => {
  const body = JSON.stringify({
    confidence: 1,
    name: args.name,
    ...(args.category ? { category: args.category } : {}),
    ...(args.eventTime ? { eventTime: args.eventTime } : {}),
    ...(args.quantityEstimate ? { quantityEstimate: args.quantityEstimate } : {}),
    source: "cli",
  });
  const response = await requestJson<PantryCreateResponse>(
    new Request(`${apiBaseUrlFromEnv(options.env)}/pantry/items`, {
      body,
      headers: {
        "content-type": "application/json",
        "x-idempotency-key": createAddIdempotencyKey(),
      },
      method: "POST",
    }),
    options.fetch,
  );
  const itemName = response.item?.name ?? args.name;
  const suffix = response.item?.id ? ` (id: ${response.item.id})` : "";

  options.stdout(`Added ${itemName} to pantry.${suffix}`);
};

const consumePantryItem = async (
  name: string,
  reason: "used" | "discarded",
  options: RunFondCliOptions,
) => {
  const body = JSON.stringify({
    name,
    reason,
    source: "cli",
  });
  const response = await requestJson<PantryConsumeResponse>(
    new Request(`${apiBaseUrlFromEnv(options.env)}/pantry/items/consume`, {
      body,
      headers: {
        "content-type": "application/json",
        "x-idempotency-key": createConsumeIdempotencyKey(reason),
      },
      method: "POST",
    }),
    options.fetch,
  );

  if (response.consumed === false || response.item === null) {
    options.stdout(`${name} was not in pantry.`);
    return;
  }

  const itemName = response.item?.name ?? name;
  const suffix = response.item?.id ? ` (id: ${response.item.id})` : "";
  const verb = reason === "used" ? "Used" : "Discarded";

  options.stdout(`${verb} ${itemName} from pantry.${suffix}`);
};

const removePantryItem = async (name: string, options: RunFondCliOptions) => {
  const body = JSON.stringify({
    name,
    source: "cli",
  });
  const response = await requestJson<PantryRemoveResponse>(
    new Request(`${apiBaseUrlFromEnv(options.env)}/pantry/items/remove`, {
      body,
      headers: {
        "content-type": "application/json",
        "x-idempotency-key": createRemoveIdempotencyKey(),
      },
      method: "POST",
    }),
    options.fetch,
  );

  if (response.removed === false || response.item === null) {
    options.stdout(`${name} was not in pantry.`);
    return;
  }

  const itemName = response.item?.name ?? name;
  const suffix = response.item?.id ? ` (id: ${response.item.id})` : "";

  options.stdout(`Removed ${itemName} from pantry.${suffix}`);
};

const itemFlags = (item: PantryListItem) => {
  const freshnessFlag =
    item.signals?.freshnessStatus === "use_soon"
      ? "use soon"
      : item.signals?.freshnessStatus === "expired"
        ? "expired"
        : item.signals?.freshnessStatus === "unknown"
          ? "unknown freshness"
          : null;
  const flags = [
    freshnessFlag,
    item.signals?.lowConfidence ? "low confidence" : null,
    item.signals?.stale ? "stale" : null,
  ].filter((value): value is string => value !== null);

  return flags.length > 0 ? ` [${flags.join(", ")}]` : "";
};

const hasListFilters = (args: PantryListArgs): boolean =>
  Boolean(args.attention || args.category || args.query);

const appendListSearchParams = (url: URL, args: PantryListArgs) => {
  if (args.attention) {
    url.searchParams.set("attention", args.attention);
  }
  if (args.category) {
    url.searchParams.set("category", args.category);
  }
  if (args.query) {
    url.searchParams.set("query", args.query);
  }
};

const appendCookableSearchParams = (url: URL, args: PantryCookableArgs) => {
  if (args.limit !== undefined) {
    url.searchParams.set("limit", String(args.limit));
  }
  if (args.includeRisky === true) {
    url.searchParams.set("includeRisky", "true");
  }
};

const cookableItemLabel = (item: PantryCookableCandidate) => {
  const itemName = item.name ?? "Unnamed item";
  return item.quantityEstimate ? `${itemName} — ${item.quantityEstimate}` : itemName;
};

const cookableRiskReasons = (item: PantryRiskyCookableCandidate) => {
  const reasons = (item.reasons ?? []).map((reason) => reason.replace(/_/g, " "));
  return reasons.length > 0 ? ` [${reasons.join(", ")}]` : "";
};

const renderCookableSection = (
  label: "Cook first" | "Good support" | "Focus" | "Support" | "Companions",
  items: readonly PantryCookableCandidate[],
  stdout: LineWriter,
) => {
  if (items.length === 0) {
    return;
  }

  stdout(`${label}: ${items.map(cookableItemLabel).join(", ")}`);
};

const renderPantryCookable = (response: PantryCookableResponse, stdout: LineWriter) => {
  const primary = response.primary ?? [];
  const supporting = response.supporting ?? [];
  const risky = response.risky ?? [];

  if (primary.length === 0 && supporting.length === 0) {
    stdout("No safe pantry candidates right now.");
  } else {
    renderCookableSection("Cook first", primary, stdout);
    renderCookableSection("Good support", supporting, stdout);
  }

  if (risky.length > 0) {
    stdout(
      `Check first: ${risky
        .map((item) => `${cookableItemLabel(item)}${cookableRiskReasons(item)}`)
        .join(", ")}`,
    );
  }
};

const renderPantryCookableBrief = (response: PantryCookableBriefResponse, stdout: LineWriter) => {
  const focus = response.focus ?? [];
  const supporting = response.supporting ?? [];
  const checkFirst = response.checkFirst ?? [];

  if (response.resultClass === "empty") {
    stdout(response.brief ?? "No active pantry items to brief.");
    return;
  }

  if (focus.length === 0 && supporting.length === 0) {
    stdout("No safe pantry candidates right now.");
  } else {
    renderCookableSection("Focus", focus, stdout);
    renderCookableSection("Support", supporting, stdout);
  }

  if (checkFirst.length > 0) {
    stdout(
      `Check first: ${checkFirst
        .map((item) => `${cookableItemLabel(item)}${cookableRiskReasons(item)}`)
        .join(", ")}`,
    );
  }

  if (response.brief) {
    stdout(response.brief);
  }
  stdout("No recipe generated; confirm check-first items before cooking.");
};

const renderPantryCookableSeed = (response: PantryCookableSeedResponse, stdout: LineWriter) => {
  const companions = response.companions ?? [];
  const checkFirst = response.checkFirst ?? [];

  if (response.resultClass === "empty") {
    stdout(response.seed ?? "No active pantry items to seed.");
    return;
  }

  if (!response.anchor) {
    stdout("No safe pantry seed right now.");
  } else {
    stdout(`Anchor: ${cookableItemLabel(response.anchor)}`);
    renderCookableSection("Companions", companions, stdout);
  }

  if (checkFirst.length > 0) {
    stdout(
      `Check first: ${checkFirst
        .map((item) => `${cookableItemLabel(item)}${cookableRiskReasons(item)}`)
        .join(", ")}`,
    );
  }

  if (response.seed) {
    stdout(response.seed);
  }
  stdout("No recipe generated; use this as a pantry seed only.");
};

const renderPantryCookingHandoff = (response: PantryCookingHandoffResponse, stdout: LineWriter) => {
  const safeToUse = response.safeToUse ?? [];
  const checkFirst = response.checkFirst ?? response.seed?.checkFirst ?? [];
  const avoidNames = response.packet?.avoidNames ?? [];

  if (response.resultClass === "empty") {
    stdout("No active pantry items to hand off.");
    return;
  }

  if (response.handoff) {
    stdout(response.handoff);
  } else if (response.resultClass === "no_safe_candidates") {
    stdout("No safe pantry candidates right now. Check first before cooking. No recipe generated.");
  }

  if (safeToUse.length > 0) {
    stdout(`Safe to use: ${safeToUse.map(cookableItemLabel).join(", ")}`);
  }

  if (checkFirst.length > 0) {
    stdout(
      `Check first: ${checkFirst
        .map((item) => `${cookableItemLabel(item)}${cookableRiskReasons(item)}`)
        .join(", ")}`,
    );
  }

  if (avoidNames.length > 0) {
    stdout(`Avoid for this packet: ${avoidNames.join(", ")}`);
  }

  if (response.packet?.reasonSummary) {
    stdout(`Why: ${response.packet.reasonSummary}`);
  }

  stdout("No recipe generated; use this as a pantry-to-cooking handoff packet only.");
};

const readinessLabel = (readinessClass: PantryCookingReadinessResponse["readinessClass"]) =>
  readinessClass === "ready_to_cook"
    ? "ready"
    : readinessClass === "support_only_ready"
      ? "support only"
      : readinessClass === "inspect_first"
        ? "inspect first"
        : "empty";

const inspectionLabel = (inspectionClass: PantryCookingInspectionResponse["inspectionClass"]) =>
  inspectionClass === "no_inspection_needed"
    ? "none needed"
    : inspectionClass === "inspection_recommended"
      ? "recommended"
      : inspectionClass === "inspection_required"
        ? "required"
        : "empty";

const renderPantryCookingReadiness = (
  response: PantryCookingReadinessResponse,
  args: PantryCookableArgs,
  stdout: LineWriter,
) => {
  stdout(`Readiness: ${readinessLabel(response.readinessClass)}`);

  const safeNames = [response.anchorName, ...(response.companionNames ?? [])].filter(
    (name): name is string => Boolean(name),
  );
  if (safeNames.length > 0) {
    stdout(`Safe handoff: ${safeNames.join(" + ")}`);
  }

  const checkFirstNames = response.checkFirstNames ?? [];
  if (checkFirstNames.length > 0) {
    stdout(`Check first: ${checkFirstNames.join(", ")}`);
  }

  if (response.summary) {
    stdout(response.summary);
  }

  const detailParts = ["fond pantry cookable handoff"];
  if (args.limit !== undefined) {
    detailParts.push("--limit", String(args.limit));
  }
  if (args.includeRisky === true) {
    detailParts.push("--include-risky");
  }
  stdout(`Detail: ${detailParts.join(" ")}`);
  stdout("No recipe generated.");
};

const renderPantryCookingInspection = (
  response: PantryCookingInspectionResponse,
  args: PantryCookableArgs,
  stdout: LineWriter,
) => {
  stdout(`Inspection: ${inspectionLabel(response.inspectionClass)}`);

  const safeNames = [
    response.safeHandoff?.anchorName,
    ...(response.safeHandoff?.companionNames ?? []),
  ].filter((name): name is string => Boolean(name));
  if (safeNames.length > 0) {
    stdout(`Safe handoff: ${safeNames.join(" + ")}`);
  }

  const checklist = response.checklist ?? [];
  if (checklist.length > 0) {
    stdout("Check first:");
    for (const line of checklist) {
      stdout(line);
    }
  }

  if (response.summary) {
    stdout(response.summary);
  }

  const detailParts = ["fond pantry cookable handoff"];
  if (args.limit !== undefined) {
    detailParts.push("--limit", String(args.limit));
  }
  if (args.includeRisky === true) {
    detailParts.push("--include-risky");
  }
  stdout(`Detail: ${detailParts.join(" ")}`);
  stdout("No recipe generated.");
};

const renderPantryCookingStatus = (response: PantryCookingStatusResponse, stdout: LineWriter) => {
  const statusLines = response.statusLines ?? [];
  if (statusLines.length > 0) {
    for (const line of statusLines) {
      stdout(line);
    }
    return;
  }

  if (response.summary) {
    stdout(response.summary);
  }
  stdout("No recipe generated.");
};

const statusExplainLabel = (statusClass: PantryCookingStatusExplanationResponse["statusClass"]) =>
  (statusClass ?? "empty").replace(/_/g, " ");

const renderPantryCookingStatusExplanation = (
  response: PantryCookingStatusExplanationResponse,
  stdout: LineWriter,
) => {
  stdout(`Why status: ${statusExplainLabel(response.statusClass)}`);
  const whyLines = response.whyLines ?? [];
  if (whyLines.length > 0) {
    for (const line of whyLines) {
      stdout(line);
    }
    return;
  }

  if (response.summary) {
    stdout(response.summary);
  }
  stdout("No recipe generated.");
};

const renderPantryCookingNext = (response: PantryCookingNextResponse, stdout: LineWriter) => {
  if (response.nextCommand) {
    stdout(`Next read-only step: ${response.nextCommand}`);
  } else {
    stdout("Next read-only step: none");
  }

  const whyNext = response.whyNext ?? [];
  if (whyNext[0]) {
    stdout(`Why: ${whyNext[0]}`);
  }

  const commands = response.availableReadOnlyCommands ?? [];
  if (commands.length > 0) {
    stdout(`Available read-only details: ${commands.join("; ")}`);
  }

  const disclaimer = whyNext.find((line) => line.toLowerCase().includes("no recipe generated"));
  stdout(disclaimer ?? "No recipe generated; no pantry mutation queued.");
};

const renderPantryCookingGuide = (response: PantryCookingGuideResponse, stdout: LineWriter) => {
  const guideLines = response.guideLines ?? [];
  if (guideLines.length > 0) {
    for (const line of guideLines) {
      stdout(line);
    }
    return;
  }

  stdout(`Pantry cooking status: ${response.statusClass ?? "empty"}`);
  if (response.nextCommand) {
    stdout(`Next read-only step: ${response.nextCommand}`);
  } else {
    stdout("Next read-only step: none");
  }
  stdout("No recipe generated; no groceries suggested; no pantry mutation queued.");
};

const renderPantryCookingEntry = (response: PantryCookingEntryResponse, stdout: LineWriter) => {
  const entryLines = response.entryLines ?? [];
  if (entryLines.length > 0) {
    for (const line of entryLines) {
      stdout(line);
    }
    return;
  }

  stdout(
    response.headline ?? "Pantry entry: no active pantry items available for cooking guidance.",
  );
  if (response.primaryCommand) {
    stdout(`Primary read-only command: ${response.primaryCommand}`);
  }
  if (response.guideCommand) {
    stdout(`Guide: ${response.guideCommand}`);
  }
  stdout("No recipe generated; no groceries suggested; no pantry mutation queued.");
};

const renderSeedExplainReason = (reason: PantrySeedExplainReason) => {
  const item = reason.item ?? {};
  const label = item.name ?? "Unnamed item";
  const reasons = (reason.reasons ?? []).map(explainReasonLabel).join(", ");

  return reasons ? `${label} — ${reasons}` : label;
};

const renderPantrySeedExplain = (response: PantrySeedExplainResponse, stdout: LineWriter) => {
  if (response.resultClass === "empty") {
    stdout(response.explanation ?? "No active pantry items to explain.");
    return;
  }

  if (response.explanation) {
    stdout(response.explanation);
  } else if (response.resultClass === "no_safe_candidates") {
    stdout("No safe pantry seed right now. Check excluded pantry items before cooking.");
  }

  if (response.anchorReason) {
    stdout(`Anchor: ${renderSeedExplainReason(response.anchorReason)}`);
  }

  const companionReasons = response.companionReasons ?? [];
  if (companionReasons.length > 0) {
    stdout(`Companions: ${companionReasons.map(renderSeedExplainReason).join(", ")}`);
  }

  const excludedReasons = response.excludedReasons ?? [];
  if (excludedReasons.length > 0) {
    stdout(`Excluded: ${excludedReasons.map(renderSeedExplainReason).join(", ")}`);
  }

  for (const rule of response.selectionRules ?? []) {
    stdout(`Rule: ${rule}`);
  }

  stdout("No recipe generated; this only explains the pantry seed.");
};

const explainReasonLabel = (reason: string) => reason.replace(/_/g, " ");

const explainFreshnessLabel = (status: "fresh" | "use_soon" | "expired" | "unknown" | undefined) =>
  status === "use_soon"
    ? "use soon"
    : status === "unknown"
      ? "unknown freshness"
      : status === "fresh" || status === "expired"
        ? status
        : null;

const formatExpirationDate = (value: string | null | undefined) =>
  value ? value.slice(0, 10) : null;

const formatConfidence = (value: number | undefined) =>
  typeof value === "number" ? value.toFixed(2) : null;

const renderPantryCookableExplain = (
  name: string,
  response: PantryCookableExplainResponse,
  stdout: LineWriter,
) => {
  const itemName = response.item?.name ?? name;
  if (response.resultClass === "not_found" || response.item === null) {
    stdout(`${itemName}: not found — no active pantry item named ${name.toLowerCase()} was found`);
    return;
  }

  const prefix =
    response.resultClass === "safe_primary"
      ? "cook first"
      : response.resultClass === "safe_supporting"
        ? "good support"
        : "check first";
  const reasons = (response.reasons ?? []).map(explainReasonLabel);
  const freshness = explainFreshnessLabel(response.item?.freshnessStatus);
  const confidence = formatConfidence(response.item?.effectiveConfidence);
  const expiration = formatExpirationDate(response.item?.estimatedExpirationAt);
  const signalParts = [
    reasons.length > 0 ? reasons.join(", ") : freshness,
    confidence ? `confidence ${confidence}` : null,
    expiration ? `expires ${expiration}` : null,
  ].filter((part): part is string => Boolean(part));

  stdout(`${itemName}: ${prefix} — ${signalParts.join("; ")}`);
};

const renderPantryList = (
  response: PantryListResponse,
  stdout: LineWriter,
  options: { readonly filtered?: boolean } = {},
) => {
  const items = response.items ?? [];

  if (items.length === 0) {
    stdout(options.filtered ? "No pantry items matched." : "Pantry is empty.");
    return;
  }

  const summary = response.summary ?? {};
  const freshness = summary.freshness ?? {};
  const freshnessParts = [
    freshness.expiredCount ? `${freshness.expiredCount} expired` : null,
    freshness.useSoonCount ? `${freshness.useSoonCount} use soon` : null,
    freshness.unknownCount ? `${freshness.unknownCount} unknown freshness` : null,
  ].filter((value): value is string => value !== null);
  const freshnessSuffix = freshnessParts.length > 0 ? `, ${freshnessParts.join(", ")}` : "";
  stdout(
    `Pantry (${summary.itemCount ?? items.length} items, ${summary.lowConfidenceCount ?? 0} low confidence, ${summary.staleCount ?? 0} stale${freshnessSuffix})`,
  );

  for (const item of items) {
    const quantity = item.quantityEstimate ? ` — ${item.quantityEstimate}` : "";
    stdout(`- ${item.name ?? "Unnamed item"}${quantity}${itemFlags(item)}`);
  }
};

const listPantryContents = async (args: PantryListArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/contents`);
  appendListSearchParams(url, args);
  const response = await requestJson<PantryListResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryList(response, options.stdout, { filtered: hasListFilters(args) });
};

const listPantryCookable = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookableResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookable(response, options.stdout);
};

const listPantryCookableBrief = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/brief`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookableBriefResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookableBrief(response, options.stdout);
};

const listPantryCookableSeed = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/seed`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookableSeedResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookableSeed(response, options.stdout);
};

const explainPantryCookableSeed = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/seed/explain`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantrySeedExplainResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantrySeedExplain(response, options.stdout);
};

const getPantryCookingHandoff = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/handoff`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingHandoffResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingHandoff(response, options.stdout);
};

const getPantryCookingReadiness = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/readiness`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingReadinessResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingReadiness(response, args, options.stdout);
};

const getPantryCookingInspection = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/readiness/inspection`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingInspectionResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingInspection(response, args, options.stdout);
};

const getPantryCookingStatus = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/status`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingStatusResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingStatus(response, options.stdout);
};

const explainPantryCookingStatus = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/status/explain`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingStatusExplanationResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingStatusExplanation(response, options.stdout);
};

const getPantryCookingNext = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/status/next`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingNextResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingNext(response, options.stdout);
};

const getPantryCookingGuide = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/status/guide`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingGuideResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingGuide(response, options.stdout);
};

const getPantryCookingEntry = async (args: PantryCookableArgs, options: RunFondCliOptions) => {
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/status/entry`);
  appendCookableSearchParams(url, args);
  const response = await requestJson<PantryCookingEntryResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookingEntry(response, options.stdout);
};

const explainPantryCookable = async (name: string, options: RunFondCliOptions) => {
  if (!name.trim()) {
    throw new Error("fond pantry cookable why requires a name.");
  }
  const url = new URL(`${apiBaseUrlFromEnv(options.env)}/pantry/cookable/explain`);
  url.searchParams.set("name", name);
  const response = await requestJson<PantryCookableExplainResponse>(
    new Request(url.toString(), {
      method: "GET",
    }),
    options.fetch,
  );

  renderPantryCookableExplain(name, response, options.stdout);
};

export const runFondCli = async (options: RunFondCliOptions) => {
  const [command, subcommand, ...rest] = options.argv;

  try {
    if (command === undefined || command === "--help" || command === "-h") {
      writeHelp(options.stdout);
      return 0;
    }

    if (command === "setup") {
      if (subcommand === "--help" || subcommand === "-h") {
        writeHelp(options.stdout);
        return 0;
      }
      if (subcommand === "bootstrap") {
        await setupBootstrap(parseSetupBootstrapArgs(rest), options);
        return 0;
      }
      if (subcommand === "status") {
        await setupStatus(options);
        return 0;
      }
      options.stderr(`Unknown setup command: ${subcommand ?? ""}`);
      writeHelp(options.stderr);
      return 1;
    }

    if (command === "recipes") {
      if (subcommand === "--help" || subcommand === "-h") {
        writeHelp(options.stdout);
        return 0;
      }
      if (subcommand === "create") {
        await createRecipe(parseRecipesCreateArgs(rest), options);
        return 0;
      }
      if (subcommand === "list") {
        await listRecipes(parseRecipesListArgs(rest), options);
        return 0;
      }
      if (subcommand === "show") {
        await showRecipe(parseRecipesShowArgs(rest), options);
        return 0;
      }
      if (subcommand === "cook") {
        await cookRecipe(parseRecipesCookArgs(rest), options);
        return 0;
      }
      if (subcommand === "check") {
        await checkRecipe(parseRecipesCheckArgs(rest), options);
        return 0;
      }
      options.stderr(`Unknown recipes command: ${subcommand ?? ""}`);
      writeHelp(options.stderr);
      return 1;
    }

    if (command !== "pantry") {
      options.stderr(`Unknown command: ${command}`);
      writeHelp(options.stderr);
      return 1;
    }

    if (subcommand === "--help" || subcommand === "-h") {
      writeHelp(options.stdout);
      return 0;
    }

    if (subcommand === undefined || subcommand === "list" || subcommand.startsWith("--")) {
      const listArgs =
        subcommand === undefined ? rest : subcommand === "list" ? rest : [subcommand, ...rest];
      await listPantryContents(parsePantryListArgs(listArgs), options);
      return 0;
    }

    if (subcommand === "cook") {
      await getPantryCookingEntry(parsePantryCookableArgs(rest), options);
      return 0;
    }

    if (subcommand === "cookable") {
      if (rest[0] === "why") {
        await explainPantryCookable(rest.slice(1).join(" "), options);
      } else if (rest[0] === "brief") {
        await listPantryCookableBrief(parsePantryCookableArgs(rest.slice(1)), options);
      } else if (rest[0] === "handoff") {
        await getPantryCookingHandoff(parsePantryCookableArgs(rest.slice(1)), options);
      } else if (rest[0] === "ready") {
        if (rest[1] === "inspect") {
          await getPantryCookingInspection(parsePantryCookableArgs(rest.slice(2)), options);
        } else {
          await getPantryCookingReadiness(parsePantryCookableArgs(rest.slice(1)), options);
        }
      } else if (rest[0] === "status") {
        if (rest[1] === "why") {
          await explainPantryCookingStatus(parsePantryCookableArgs(rest.slice(2)), options);
        } else if (rest[1] === "next") {
          await getPantryCookingNext(parsePantryCookableArgs(rest.slice(2)), options);
        } else if (rest[1] === "guide") {
          await getPantryCookingGuide(parsePantryCookableArgs(rest.slice(2)), options);
        } else if (rest[1] === "entry") {
          await getPantryCookingEntry(parsePantryCookableArgs(rest.slice(2)), options);
        } else {
          await getPantryCookingStatus(parsePantryCookableArgs(rest.slice(1)), options);
        }
      } else if (rest[0] === "seed") {
        if (rest[1] === "why") {
          await explainPantryCookableSeed(parsePantryCookableArgs(rest.slice(2)), options);
        } else {
          await listPantryCookableSeed(parsePantryCookableArgs(rest.slice(1)), options);
        }
      } else {
        await listPantryCookable(parsePantryCookableArgs(rest), options);
      }
      return 0;
    }

    if (subcommand === "add") {
      await addPantryItem(parsePantryAddArgs(rest), options);
      return 0;
    }

    if (subcommand === "use" || subcommand === "discard") {
      const name = rest.join(" ");
      await consumePantryItem(name, subcommand === "use" ? "used" : "discarded", options);
      return 0;
    }

    if (subcommand === "remove") {
      const name = rest.join(" ");
      await removePantryItem(name, options);
      return 0;
    }

    options.stderr(`Unknown pantry command: ${subcommand}`);
    writeHelp(options.stderr);
    return 1;
  } catch (error) {
    options.stderr(error instanceof Error ? error.message : String(error));
    return 1;
  }
};
