import { describe, expect, test } from "bun:test";

import { runFondCli } from "@/cli";

const createJsonResponse = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json",
      ...init.headers,
    },
    status: init.status ?? 200,
  });

type FetchLike = (request: Request) => Promise<Response>;

interface CliRunOptions {
  readonly argv: readonly string[];
  readonly env?: Record<string, string | undefined>;
  readonly fetchImpl?: FetchLike;
}

const runCli = async ({ argv, env = {}, fetchImpl }: CliRunOptions) => {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const exitCode = await runFondCli({
    argv,
    env,
    fetch: fetchImpl ?? (() => Promise.resolve(createJsonResponse({}))),
    stderr: (line) => stderr.push(line),
    stdout: (line) => stdout.push(line),
  });

  return { exitCode, stderr, stdout };
};

describe("fond pantry cli", () => {
  test("fond pantry add <name> calls the local API create route and renders compact success", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "add", "Eggs"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse(
          {
            item: {
              id: "item-1",
              name: "Eggs",
              quantityEstimate: null,
            },
            provenance: {
              actionName: "pantry.item.create",
              correlationId: "corr-1",
            },
          },
          {
            status: 201,
          },
        );
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Added Eggs to pantry. (id: item-1)"]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/pantry/items");
    expect(requests[0].headers.get("content-type")).toBe("application/json");
    expect(requests[0].headers.get("x-idempotency-key")).toMatch(/^cli-pantry-add-/);
    expect(await requests[0].json()).toEqual({
      confidence: 1,
      name: "Eggs",
      source: "cli",
    });
  });

  test("fond pantry add accepts category purchased and quantity flags", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: [
        "pantry",
        "add",
        "Spinach",
        "--category",
        "produce.leafy",
        "--purchased",
        "2026-05-01",
        "--quantity",
        "1 bag",
      ],
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse(
          {
            item: {
              id: "item-spinach",
              name: "Spinach",
              quantityEstimate: "1 bag",
              estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
            },
          },
          { status: 201 },
        );
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Added Spinach to pantry. (id: item-spinach)"]);
    expect(await requests[0].json()).toEqual({
      confidence: 1,
      name: "Spinach",
      category: "produce.leafy",
      eventTime: "2026-05-01T00:00:00.000Z",
      quantityEstimate: "1 bag",
      source: "cli",
    });
  });

  test("fond pantry and fond pantry list call the local API list route and render pantry contents", async () => {
    const paths: string[] = [];
    const fetchImpl: FetchLike = async (request) => {
      const requestObject = request instanceof Request ? request : new Request(request);
      paths.push(new URL(requestObject.url).pathname);
      return createJsonResponse({
        items: [
          {
            id: "item-1",
            name: "Eggs",
            quantityEstimate: "one dozen",
            signals: {
              freshnessStatus: "fresh",
              lowConfidence: false,
              stale: false,
            },
          },
          {
            id: "item-2",
            name: "Spinach",
            quantityEstimate: null,
            signals: {
              freshnessStatus: "use_soon",
              lowConfidence: true,
              stale: true,
            },
          },
        ],
        summary: {
          itemCount: 2,
          lowConfidenceCount: 1,
          staleCount: 1,
          freshness: {
            expiredCount: 0,
            unknownCount: 0,
            useSoonCount: 1,
          },
          resultClass: "attention_needed",
        },
      });
    };

    const pantryResult = await runCli({ argv: ["pantry"], fetchImpl });
    const listResult = await runCli({ argv: ["pantry", "list"], fetchImpl });

    expect(paths).toEqual(["/pantry/contents", "/pantry/contents"]);
    expect(pantryResult.exitCode).toBe(0);
    expect(listResult.exitCode).toBe(0);
    expect(pantryResult.stdout).toEqual([
      "Pantry (2 items, 1 low confidence, 1 stale, 1 use soon)",
      "- Eggs — one dozen",
      "- Spinach [use soon, low confidence, stale]",
    ]);
    expect(listResult.stdout).toEqual(pantryResult.stdout);
  });

  test("fond pantry list renders the empty pantry state clearly", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "list"],
      fetchImpl: async () =>
        createJsonResponse({
          items: [],
          summary: {
            itemCount: 0,
            lowConfidenceCount: 0,
            staleCount: 0,
            resultClass: "empty",
          },
        }),
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Pantry is empty."]);
  });

  test("fond pantry filter flags append query parameters and render filtered empty state", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "--use-soon", "--category", "produce.leafy", "--query", "spin"],
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          items: [],
          summary: {
            itemCount: 0,
            lowConfidenceCount: 0,
            staleCount: 0,
            freshness: {
              expiredCount: 0,
              unknownCount: 0,
              useSoonCount: 0,
            },
            resultClass: "empty",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["No pantry items matched."]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:3000/pantry/contents?attention=use_soon&category=produce.leafy&query=spin",
    );
  });

  test("fond pantry list supports expired unknown low-confidence and stale filters", async () => {
    const urls: string[] = [];
    const fetchImpl: FetchLike = async (request) => {
      const requestObject = request instanceof Request ? request : new Request(request);
      urls.push(requestObject.url);
      return createJsonResponse({ items: [{ name: "Matched" }], summary: { itemCount: 1 } });
    };

    await runCli({ argv: ["pantry", "list", "--expired"], fetchImpl });
    await runCli({ argv: ["pantry", "list", "--unknown-freshness"], fetchImpl });
    await runCli({ argv: ["pantry", "list", "--low-confidence"], fetchImpl });
    await runCli({ argv: ["pantry", "list", "--stale"], fetchImpl });

    expect(urls).toEqual([
      "http://127.0.0.1:3000/pantry/contents?attention=expired",
      "http://127.0.0.1:3000/pantry/contents?attention=unknown",
      "http://127.0.0.1:3000/pantry/contents?attention=low_confidence",
      "http://127.0.0.1:3000/pantry/contents?attention=stale",
    ]);
  });

  test("fond pantry cookable calls the API route and renders cooking-oriented buckets", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "--limit", "2", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          primary: [{ id: "salmon", name: "Salmon", quantityEstimate: "1 lb" }],
          supporting: [{ id: "rice", name: "Rice", quantityEstimate: "2 cups" }],
          risky: [{ id: "spinach", name: "Spinach", reasons: ["low_confidence", "stale"] }],
          summary: { primaryCount: 1, supportingCount: 1, riskyCount: 1, resultClass: "ok" },
          provenance: { actionName: "pantry.cookable.list" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Cook first: Salmon — 1 lb",
      "Good support: Rice — 2 cups",
      "Check first: Spinach [low confidence, stale]",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/pantry/cookable?limit=2&includeRisky=true");
    expect(stdout.join("\n").toLowerCase()).not.toContain("recipe");
    expect(stdout.join("\n").toLowerCase()).not.toContain("grocery");
    expect(stdout.join("\n").toLowerCase()).not.toContain("calories");
  });

  test("fond pantry cookable brief calls the brief API route and renders compact cooking prep", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "brief", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          resultClass: "ready",
          focus: [{ id: "salmon", name: "Salmon", quantityEstimate: "1 lb" }],
          supporting: [
            { id: "rice", name: "Rice", quantityEstimate: "2 cups" },
            { id: "carrots", name: "Carrots" },
          ],
          checkFirst: [{ id: "spinach", name: "Spinach", reasons: ["low_confidence", "stale"] }],
          brief: "Focus on Salmon before lower-urgency ingredients.",
          provenance: { actionName: "pantry.cookable.brief" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Focus: Salmon — 1 lb",
      "Support: Rice — 2 cups, Carrots",
      "Check first: Spinach [low confidence, stale]",
      "Focus on Salmon before lower-urgency ingredients.",
      "No recipe generated; confirm check-first items before cooking.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/brief?limit=3&includeRisky=true",
    );
    expect(stdout.join("\n").toLowerCase()).not.toContain("grocery");
    expect(stdout.join("\n").toLowerCase()).not.toContain("calories");
  });

  test("fond pantry cookable brief renders empty and no-safe states without recipes or groceries", async () => {
    const empty = await runCli({
      argv: ["pantry", "cookable", "brief"],
      fetchImpl: async () =>
        createJsonResponse({
          resultClass: "empty",
          focus: [],
          supporting: [],
          checkFirst: [],
          brief: "No active pantry items to brief.",
          provenance: { actionName: "pantry.cookable.brief" },
        }),
    });
    const riskyOnly = await runCli({
      argv: ["pantry", "cookable", "brief"],
      fetchImpl: async () =>
        createJsonResponse({
          resultClass: "no_safe_candidates",
          focus: [],
          supporting: [],
          checkFirst: [{ id: "milk", name: "Milk", reasons: ["expired"] }],
          brief: "No safe pantry candidates right now. Check risky items before cooking.",
          provenance: { actionName: "pantry.cookable.brief" },
        }),
    });

    expect(empty.exitCode).toBe(0);
    expect(empty.stdout).toEqual(["No active pantry items to brief."]);
    expect(riskyOnly.exitCode).toBe(0);
    expect(riskyOnly.stdout).toEqual([
      "No safe pantry candidates right now.",
      "Check first: Milk [expired]",
      "No safe pantry candidates right now. Check risky items before cooking.",
      "No recipe generated; confirm check-first items before cooking.",
    ]);
    expect(riskyOnly.stdout.join("\n").toLowerCase()).not.toContain("grocery");
  });

  test("fond pantry cookable ready calls the readiness API route and renders compact recipe-free status", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "ready", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          readinessClass: "ready_to_cook",
          handoffResultClass: "ready",
          safeCount: 2,
          checkFirstCount: 1,
          anchorName: "Salmon",
          companionNames: ["Rice"],
          checkFirstNames: ["Spinach"],
          summary: "Ready: Salmon with Rice; check first: Spinach. No recipe generated.",
          detailRoute: "/pantry/cookable/handoff",
          sourceActionName: "pantry.cooking.handoff",
          provenance: {
            actionName: "pantry.cooking.readiness",
            sourceActionName: "pantry.cooking.handoff",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Readiness: ready",
      "Safe handoff: Salmon + Rice",
      "Check first: Spinach",
      "Ready: Salmon with Rice; check first: Spinach. No recipe generated.",
      "Detail: fond pantry cookable handoff --limit 3 --include-risky",
      "No recipe generated.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/readiness?limit=3&includeRisky=true",
    );
    const output = stdout.join("\n").toLowerCase();
    expect(output).not.toContain("grocery");
    expect(output).not.toContain("shopping");
    expect(output).not.toContain("calories");
    expect(output).not.toContain("meal plan");
  });

  test("fond pantry cookable ready inspect calls the inspection API route and renders compact checklist", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "ready", "inspect", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          inspectionClass: "inspection_recommended",
          readinessClass: "ready_to_cook",
          handoffResultClass: "ready",
          safeCount: 2,
          checkFirstCount: 1,
          safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
          inspectionItems: [
            {
              name: "Spinach",
              position: 1,
              instruction: "Inspect pantry evidence before cooking with this item.",
            },
          ],
          checklist: ["1. Spinach — inspect pantry evidence before cooking with this item"],
          summary:
            "Inspect 1 pantry item before cooking: Spinach. Safe handoff still available: Salmon with Rice. No recipe generated.",
          readinessRoute: "/pantry/cookable/readiness",
          detailRoute: "/pantry/cookable/handoff",
          sourceActionName: "pantry.cooking.readiness",
          provenance: {
            actionName: "pantry.cooking.inspection",
            sourceActionName: "pantry.cooking.readiness",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Inspection: recommended",
      "Safe handoff: Salmon + Rice",
      "Check first:",
      "1. Spinach — inspect pantry evidence before cooking with this item",
      "Inspect 1 pantry item before cooking: Spinach. Safe handoff still available: Salmon with Rice. No recipe generated.",
      "Detail: fond pantry cookable handoff --limit 3 --include-risky",
      "No recipe generated.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
    );
    const output = stdout.join("\n").toLowerCase();
    expect(output).not.toContain("grocery");
    expect(output).not.toContain("shopping");
    expect(output).not.toContain("calories");
    expect(output).not.toContain("meal plan");
    expect(output).not.toContain("cooking session");
  });

  test("fond pantry cookable status calls the status API route and renders read-only status card", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "status", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          statusClass: "ready_with_inspection",
          inspectionClass: "inspection_recommended",
          readinessClass: "ready_to_cook",
          handoffResultClass: "ready",
          safeCount: 2,
          inspectionCount: 1,
          safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
          inspectionPreview: ["Spinach"],
          statusLines: [
            "Status: ready with inspection",
            "Safe handoff: Salmon + Rice",
            "Inspect first: Spinach",
            "Next read-only detail: fond pantry cookable ready inspect --limit 3 --include-risky",
            "No recipe generated.",
          ],
          nextReadOnlyCommands: [
            "fond pantry cookable ready inspect --limit 3 --include-risky",
            "fond pantry cookable handoff --limit 3 --include-risky",
          ],
          summary:
            "Ready with inspection: Salmon with Rice is available, but inspect Spinach first. No recipe generated.",
          sourceActionName: "pantry.cooking.inspection",
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Status: ready with inspection",
      "Safe handoff: Salmon + Rice",
      "Inspect first: Spinach",
      "Next read-only detail: fond pantry cookable ready inspect --limit 3 --include-risky",
      "No recipe generated.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/status?limit=3&includeRisky=true",
    );
    expect(requests[0].headers.get("x-idempotency-key")).toBeNull();
  });

  test("fond pantry cookable status why calls the status explanation API route and renders deterministic rationale", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "status", "why", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          statusClass: "ready_with_inspection",
          inspectionClass: "inspection_recommended",
          readinessClass: "ready_to_cook",
          handoffResultClass: "ready",
          safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
          inspectionPreview: ["Spinach"],
          nextReadOnlyCommands: [
            "fond pantry cookable ready inspect --limit 3 --include-risky",
            "fond pantry cookable handoff --limit 3 --include-risky",
          ],
          whyLines: [
            "Safe handoff exists: Salmon + Rice.",
            "Inspection recommended before using: Spinach.",
            "Next read-only detail: fond pantry cookable ready inspect --limit 3 --include-risky.",
            "No recipe generated.",
          ],
          decisionFactors: [
            "safe_handoff_available",
            "inspection_recommended",
            "recipe_generation_deferred",
          ],
          summary:
            "Ready with inspection because Salmon with Rice is safe, but Spinach needs pantry inspection first. No recipe generated.",
          statusRoute: "/pantry/cookable/status",
          sourceActionName: "pantry.cooking.status",
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Why status: ready with inspection",
      "Safe handoff exists: Salmon + Rice.",
      "Inspection recommended before using: Spinach.",
      "Next read-only detail: fond pantry cookable ready inspect --limit 3 --include-risky.",
      "No recipe generated.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/status/explain?limit=3&includeRisky=true",
    );
    expect(requests[0].headers.get("x-idempotency-key")).toBeNull();
    const output = stdout.join("\n").toLowerCase();
    expect(output).not.toContain("grocery");
    expect(output).not.toContain("shopping");
    expect(output).not.toContain("calorie");
    expect(output).not.toContain("cooking session");
  });

  test("fond pantry cookable handoff calls the handoff API route and renders a recipe-free packet", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "handoff", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          resultClass: "ready",
          seed: {
            anchor: { id: "salmon", name: "Salmon", quantityEstimate: "1 lb" },
            companions: [{ id: "rice", name: "Rice", quantityEstimate: "2 cups" }],
            checkFirst: [{ id: "spinach", name: "Spinach", reasons: ["low_confidence", "stale"] }],
          },
          safeToUse: [
            { id: "salmon", name: "Salmon", quantityEstimate: "1 lb" },
            { id: "rice", name: "Rice", quantityEstimate: "2 cups" },
          ],
          checkFirst: [{ id: "spinach", name: "Spinach", reasons: ["low_confidence", "stale"] }],
          handoff:
            "Cooking handoff: Start from Salmon; safe companions: Rice. Check first: Spinach. No recipe generated.",
          packet: {
            anchorName: "Salmon",
            companionNames: ["Rice"],
            avoidNames: ["Spinach"],
            reasonSummary: "Salmon is safe and use-soon.",
            sourceActionName: "pantry.seed.explain",
            noRecipeGenerated: true,
          },
          provenance: {
            actionName: "pantry.cooking.handoff",
            sourceActionName: "pantry.seed.explain",
            seedActionName: "pantry.cookable.seed",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Cooking handoff: Start from Salmon; safe companions: Rice. Check first: Spinach. No recipe generated.",
      "Safe to use: Salmon — 1 lb, Rice — 2 cups",
      "Check first: Spinach [low confidence, stale]",
      "Avoid for this packet: Spinach",
      "Why: Salmon is safe and use-soon.",
      "No recipe generated; use this as a pantry-to-cooking handoff packet only.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/handoff?limit=3&includeRisky=true",
    );
    const output = stdout.join("\n").toLowerCase();
    expect(output).not.toContain("grocery");
    expect(output).not.toContain("shopping");
    expect(output).not.toContain("calories");
    expect(output).not.toContain("meal plan");
  });

  test("fond pantry cookable handoff renders empty and no-safe states without recipes or groceries", async () => {
    const empty = await runCli({
      argv: ["pantry", "cookable", "handoff"],
      fetchImpl: async () =>
        createJsonResponse({
          resultClass: "empty",
          seed: { anchor: null, companions: [], checkFirst: [] },
          safeToUse: [],
          checkFirst: [],
          handoff: "No active pantry items to hand off. No recipe generated.",
          packet: {
            anchorName: null,
            companionNames: [],
            avoidNames: [],
            reasonSummary: "No active pantry items to hand off.",
            sourceActionName: "pantry.seed.explain",
            noRecipeGenerated: true,
          },
          provenance: { actionName: "pantry.cooking.handoff" },
        }),
    });
    const riskyOnly = await runCli({
      argv: ["pantry", "cookable", "handoff"],
      fetchImpl: async () =>
        createJsonResponse({
          resultClass: "no_safe_candidates",
          seed: {
            anchor: null,
            companions: [],
            checkFirst: [{ id: "milk", name: "Milk", reasons: ["expired"] }],
          },
          safeToUse: [],
          checkFirst: [{ id: "milk", name: "Milk", reasons: ["expired"] }],
          handoff:
            "No safe pantry candidates right now. Check first before cooking. No recipe generated.",
          packet: {
            anchorName: null,
            companionNames: [],
            avoidNames: ["Milk"],
            reasonSummary:
              "No safe pantry candidates right now; inspect check-first items before cooking.",
            sourceActionName: "pantry.seed.explain",
            noRecipeGenerated: true,
          },
          provenance: { actionName: "pantry.cooking.handoff" },
        }),
    });

    expect(empty.exitCode).toBe(0);
    expect(empty.stdout).toEqual(["No active pantry items to hand off."]);
    expect(riskyOnly.exitCode).toBe(0);
    expect(riskyOnly.stdout).toEqual([
      "No safe pantry candidates right now. Check first before cooking. No recipe generated.",
      "Check first: Milk [expired]",
      "Avoid for this packet: Milk",
      "Why: No safe pantry candidates right now; inspect check-first items before cooking.",
      "No recipe generated; use this as a pantry-to-cooking handoff packet only.",
    ]);
    expect(riskyOnly.stdout.join("\n").toLowerCase()).not.toContain("grocery");
    expect(riskyOnly.stdout.join("\n").toLowerCase()).not.toContain("shopping");
  });

  test("fond pantry cookable seed calls the seed API route and renders compact pantry seed", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "seed", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          resultClass: "ready",
          anchor: { id: "salmon", name: "Salmon", quantityEstimate: "1 lb" },
          companions: [
            { id: "rice", name: "Rice", quantityEstimate: "2 cups" },
            { id: "carrots", name: "Carrots" },
          ],
          checkFirst: [{ id: "spinach", name: "Spinach", reasons: ["low_confidence", "stale"] }],
          seed: "Start from Salmon as the pantry seed.",
          provenance: { actionName: "pantry.cookable.seed" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Anchor: Salmon — 1 lb",
      "Companions: Rice — 2 cups, Carrots",
      "Check first: Spinach [low confidence, stale]",
      "Start from Salmon as the pantry seed.",
      "No recipe generated; use this as a pantry seed only.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/seed?limit=3&includeRisky=true",
    );
    expect(stdout.join("\n").toLowerCase()).not.toContain("grocery");
    expect(stdout.join("\n").toLowerCase()).not.toContain("calories");
  });

  test("fond pantry cookable seed why calls the seed explanation API route and renders rationale", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "seed", "why", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          resultClass: "ready",
          anchor: { id: "salmon", name: "Salmon", quantityEstimate: "1 lb" },
          companions: [{ id: "rice", name: "Rice", quantityEstimate: "2 cups" }],
          checkFirst: [{ id: "spinach", name: "Spinach", reasons: ["low_confidence", "stale"] }],
          anchorReason: {
            itemId: "salmon",
            item: { id: "salmon", name: "Salmon" },
            reasons: ["use_soon"],
            explanation: "Salmon is the anchor because it is safe and use-soon.",
          },
          companionReasons: [
            {
              item: { id: "rice", name: "Rice" },
              reasons: ["fresh"],
              explanation: "Rice is fresh safe support for Salmon.",
            },
          ],
          excludedReasons: [
            {
              item: { id: "spinach", name: "Spinach" },
              reasons: ["low_confidence", "stale"],
              explanation: "Spinach needs check-first inspection: low confidence, stale.",
            },
          ],
          selectionRules: [
            "limit applies to anchor plus companions only; excluded warnings remain separate",
          ],
          explanation: "Seed rationale: Salmon is the anchor because it is safe and use-soon.",
          provenance: { actionName: "pantry.seed.explain", seedActionName: "pantry.cookable.seed" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Seed rationale: Salmon is the anchor because it is safe and use-soon.",
      "Anchor: Salmon — use soon",
      "Companions: Rice — fresh",
      "Excluded: Spinach — low confidence, stale",
      "Rule: limit applies to anchor plus companions only; excluded warnings remain separate",
      "No recipe generated; this only explains the pantry seed.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/seed/explain?limit=3&includeRisky=true",
    );
    expect(stdout.join("\n").toLowerCase()).not.toContain("grocery");
    expect(stdout.join("\n").toLowerCase()).not.toContain("calories");
  });

  test("fond pantry cookable seed renders empty and no-safe states without recipes or groceries", async () => {
    const empty = await runCli({
      argv: ["pantry", "cookable", "seed"],
      fetchImpl: async () =>
        createJsonResponse({
          resultClass: "empty",
          anchor: null,
          companions: [],
          checkFirst: [],
          seed: "No active pantry items to seed.",
          provenance: { actionName: "pantry.cookable.seed" },
        }),
    });
    const riskyOnly = await runCli({
      argv: ["pantry", "cookable", "seed"],
      fetchImpl: async () =>
        createJsonResponse({
          resultClass: "no_safe_candidates",
          anchor: null,
          companions: [],
          checkFirst: [{ id: "milk", name: "Milk", reasons: ["expired"] }],
          seed: "No safe pantry seed right now. Check risky items before cooking.",
          provenance: { actionName: "pantry.cookable.seed" },
        }),
    });

    expect(empty.exitCode).toBe(0);
    expect(empty.stdout).toEqual(["No active pantry items to seed."]);
    expect(riskyOnly.exitCode).toBe(0);
    expect(riskyOnly.stdout).toEqual([
      "No safe pantry seed right now.",
      "Check first: Milk [expired]",
      "No safe pantry seed right now. Check risky items before cooking.",
      "No recipe generated; use this as a pantry seed only.",
    ]);
    expect(riskyOnly.stdout.join("\n").toLowerCase()).not.toContain("grocery");
  });

  test("fond pantry cookable why calls the explain API route and renders compact safe primary reasoning", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "why", "Salmon"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          item: {
            id: "salmon",
            name: "Salmon",
            estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
            freshnessStatus: "use_soon",
            effectiveConfidence: 0.92,
          },
          matchedCount: 1,
          reasons: [],
          resultClass: "safe_primary",
          explanation: "Salmon is cook-first because it is use-soon.",
          provenance: { actionName: "pantry.cookable.explain" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Salmon: cook first — use soon; confidence 0.92; expires 2026-05-06"]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/pantry/cookable/explain?name=Salmon");
    expect(stdout.join("\n").toLowerCase()).not.toContain("recipe");
    expect(stdout.join("\n").toLowerCase()).not.toContain("grocery");
    expect(stdout.join("\n").toLowerCase()).not.toContain("calories");
  });

  test("fond pantry cookable why renders check-first language without promoting risky input", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "why", "spinach"],
      fetchImpl: async () =>
        createJsonResponse({
          item: {
            id: "spinach",
            name: "Spinach",
            freshnessStatus: "fresh",
            effectiveConfidence: 0.2,
          },
          matchedCount: 1,
          reasons: ["low_confidence", "stale"],
          resultClass: "check_first",
          explanation: "Spinach needs check first: low confidence, stale.",
          provenance: { actionName: "pantry.cookable.explain" },
        }),
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Spinach: check first — low confidence, stale; confidence 0.20"]);
    expect(stdout.join("\n").toLowerCase()).not.toContain("cook first");
    expect(stdout.join("\n").toLowerCase()).not.toContain("good support");
  });

  test("fond pantry cookable why renders not-found items without safe cooking language", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "why", "salmon"],
      fetchImpl: async () =>
        createJsonResponse({
          item: null,
          matchedCount: 0,
          reasons: [],
          resultClass: "not_found",
          explanation: "No active pantry item named salmon was found.",
          provenance: { actionName: "pantry.cookable.explain" },
        }),
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["salmon: not found — no active pantry item named salmon was found"]);
    expect(stdout.join("\n").toLowerCase()).not.toContain("cook first");
    expect(stdout.join("\n").toLowerCase()).not.toContain("good support");
  });

  test("fond pantry cookable renders no safe candidates without promoting risky items", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable"],
      fetchImpl: async () =>
        createJsonResponse({
          primary: [],
          supporting: [],
          risky: [{ id: "milk", name: "Milk", reasons: ["expired"] }],
          summary: {
            primaryCount: 0,
            supportingCount: 0,
            riskyCount: 1,
            resultClass: "no_safe_candidates",
          },
          provenance: { actionName: "pantry.cookable.list" },
        }),
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["No safe pantry candidates right now.", "Check first: Milk [expired]"]);
  });

  test("fond pantry help documents canonical cook commands without promising recipe generation", async () => {
    const { stdout } = await runCli({ argv: ["pantry", "--help"] });
    const help = stdout.join("\n");

    expect(help).toContain("fond pantry cook");
    expect(help).toContain("fond pantry cook inspect");
    expect(help).toContain("fond pantry cook handoff");
    expect(help).toContain("fond pantry cook why <name>");
    expect(help).toContain("--include-risky");
    expect(help).not.toContain("fond pantry cookable");
    expect(help).not.toContain("meal plan");
  });

  test("fond pantry remove <name> calls the local API remove route and renders compact success", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "remove", "Eggs"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          removed: true,
          item: {
            id: "item-1",
            name: "Eggs",
          },
          provenance: {
            actionName: "pantry.item.remove",
            correlationId: "corr-remove",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Removed Eggs from pantry. (id: item-1)"]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/pantry/items/remove");
    expect(requests[0].headers.get("content-type")).toBe("application/json");
    expect(requests[0].headers.get("x-idempotency-key")).toMatch(/^cli-pantry-remove-/);
    expect(await requests[0].json()).toEqual({
      name: "Eggs",
      source: "cli",
    });
  });

  test("fond pantry use <name> calls the semantic consume route and renders compact success", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "use", "chicken", "thighs"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          consumed: true,
          item: { id: "item-chicken", name: "chicken thighs" },
          provenance: { actionName: "pantry.item.consume" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Used chicken thighs from pantry. (id: item-chicken)"]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/pantry/items/consume");
    expect(requests[0].headers.get("content-type")).toBe("application/json");
    expect(requests[0].headers.get("x-idempotency-key")).toMatch(/^cli-pantry-use-/);
    expect(await requests[0].json()).toEqual({
      name: "chicken thighs",
      reason: "used",
      source: "cli",
    });
  });

  test("fond pantry discard <name> calls the semantic consume route with discarded reason", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "discard", "spinach"],
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          consumed: true,
          item: { id: "item-spinach", name: "spinach" },
          provenance: { actionName: "pantry.item.consume" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Discarded spinach from pantry. (id: item-spinach)"]);
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe("http://127.0.0.1:3000/pantry/items/consume");
    expect(requests[0].headers.get("x-idempotency-key")).toMatch(/^cli-pantry-discard-/);
    expect(await requests[0].json()).toEqual({
      name: "spinach",
      reason: "discarded",
      source: "cli",
    });
  });

  test("fond pantry use renders a clear not-found state", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "use", "spinach"],
      fetchImpl: async () =>
        createJsonResponse({
          consumed: false,
          item: null,
          provenance: { actionName: "pantry.item.consume" },
        }),
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["spinach was not in pantry."]);
  });

  test("fond pantry remove renders a clear not-found state", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "remove", "Eggs"],
      fetchImpl: async () =>
        createJsonResponse({
          removed: false,
          item: null,
          provenance: {
            actionName: "pantry.item.remove",
          },
        }),
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Eggs was not in pantry."]);
  });

  test("fond pantry remove propagates typed API errors without hiding category and code", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "remove", ""],
      fetchImpl: async () =>
        createJsonResponse(
          {
            title: "Household context required.",
            status: 403,
            category: "authorization",
            code: "auth.missing_household_context",
            detail: "Select a household before removing pantry items.",
          },
          {
            status: 403,
            headers: {
              "content-type": "application/problem+json",
            },
          },
        ),
    });

    expect(exitCode).toBe(1);
    expect(stdout).toEqual([]);
    expect(stderr).toEqual([
      "API error authorization/auth.missing_household_context: Household context required. Select a household before removing pantry items.",
    ]);
  });

  test("fond pantry add propagates typed API errors without hiding category and code", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "add", ""],
      fetchImpl: async () =>
        createJsonResponse(
          {
            title: "Invalid pantry item.",
            status: 400,
            category: "input",
            code: "pantry.item.invalid_name",
            detail: "Name must not be empty.",
          },
          {
            status: 400,
            headers: {
              "content-type": "application/problem+json",
            },
          },
        ),
    });

    expect(exitCode).toBe(1);
    expect(stdout).toEqual([]);
    expect(stderr).toEqual([
      "API error input/pantry.item.invalid_name: Invalid pantry item. Name must not be empty.",
    ]);
  });

  test("fond pantry cookable status guide calls the guide API route and renders compact read-only guide lines", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "status", "guide", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          statusClass: "ready_with_inspection",
          inspectionClass: "inspection_recommended",
          readinessClass: "ready_to_cook",
          safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
          inspectionPreview: ["Spinach"],
          availableReadOnlyCommands: [
            "fond pantry cookable ready inspect --limit 3 --include-risky",
            "fond pantry cookable handoff --limit 3 --include-risky",
          ],
          nextStepClass: "inspect_first",
          nextCommand: "fond pantry cookable ready inspect --limit 3 --include-risky",
          nextRoute: "/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
          guideLines: [
            "Pantry cooking status: ready_with_inspection",
            "Safe handoff: Salmon + Rice",
            "Inspect first: Spinach",
            "Next read-only step: fond pantry cookable ready inspect --limit 3 --include-risky",
            "Available read-only details: fond pantry cookable ready inspect --limit 3 --include-risky; fond pantry cookable handoff --limit 3 --include-risky",
            "No recipe generated; no groceries suggested; no pantry mutation queued.",
          ],
          guideSections: [],
          deferredBecause: [
            "recipe_generation_deferred",
            "grocery_generation_deferred",
            "pantry_mutation_deferred",
            "cooking_session_deferred",
            "guide_only_deferred",
          ],
          sourceActionName: "pantry.cooking.next",
          nextRouteSource: "/pantry/cookable/status/next",
          statusRoute: "/pantry/cookable/status",
          explanationRoute: "/pantry/cookable/status/explain",
          provenance: {
            actionName: "pantry.cooking.guide",
            sourceActionName: "pantry.cooking.next",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Pantry cooking status: ready_with_inspection",
      "Safe handoff: Salmon + Rice",
      "Inspect first: Spinach",
      "Next read-only step: fond pantry cookable ready inspect --limit 3 --include-risky",
      "Available read-only details: fond pantry cookable ready inspect --limit 3 --include-risky; fond pantry cookable handoff --limit 3 --include-risky",
      "No recipe generated; no groceries suggested; no pantry mutation queued.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/status/guide?limit=3&includeRisky=true",
    );
    expect(requests[0].headers.get("x-idempotency-key")).toBeNull();
    const output = stdout.join("\n").toLowerCase();
    expect(output).not.toContain("shopping");
    expect(output).not.toContain("calorie");
    expect(output).not.toContain("meal plan");
    expect(output).not.toContain("cooking session");
  });

  test("fond pantry cookable status entry calls the entry API route and renders compact read-only entry lines", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "status", "entry", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          entryState: "inspect_first",
          headline: "Pantry entry: inspect pantry items before cooking decisions.",
          primaryCommand: "fond pantry cookable ready inspect --limit 3 --include-risky",
          primaryRoute: "/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
          guideCommand: "fond pantry cookable status guide --limit 3 --include-risky",
          guideRoute: "/pantry/cookable/status/guide",
          statusClass: "ready_with_inspection",
          inspectionClass: "inspection_recommended",
          readinessClass: "ready_to_cook",
          safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
          inspectionPreview: ["Spinach"],
          availableReadOnlyCommands: [
            "fond pantry cookable ready inspect --limit 3 --include-risky",
            "fond pantry cookable handoff --limit 3 --include-risky",
          ],
          nextStepClass: "inspect_first",
          entryLines: [
            "Pantry entry: inspect pantry items before cooking decisions.",
            "Safe handoff: Salmon + Rice",
            "Inspect first: Spinach",
            "Primary read-only command: fond pantry cookable ready inspect --limit 3 --include-risky",
            "Guide: fond pantry cookable status guide --limit 3 --include-risky",
            "No recipe generated; no groceries suggested; no pantry mutation queued.",
          ],
          deferredBecause: [
            "recipe_generation_deferred",
            "grocery_generation_deferred",
            "pantry_mutation_deferred",
            "cooking_session_deferred",
            "guide_only_deferred",
            "entry_only_deferred",
          ],
          sourceActionName: "pantry.cooking.guide",
          provenance: {
            actionName: "pantry.cooking.entry",
            sourceActionName: "pantry.cooking.guide",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Pantry entry: inspect pantry items before cooking decisions.",
      "Safe handoff: Salmon + Rice",
      "Inspect first: Spinach",
      "Primary read-only command: fond pantry cookable ready inspect --limit 3 --include-risky",
      "Guide: fond pantry cookable status guide --limit 3 --include-risky",
      "No recipe generated; no groceries suggested; no pantry mutation queued.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/status/entry?limit=3&includeRisky=true",
    );
    expect(requests[0].headers.get("x-idempotency-key")).toBeNull();
    const output = stdout.join("\n").toLowerCase();
    expect(output).not.toContain("shopping");
    expect(output).not.toContain("calorie");
    expect(output).not.toContain("meal plan");
    expect(output).not.toContain("cooking session");
  });

  test("fond pantry cook calls the entry API route and renders compact read-only entry lines", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cook", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          entryState: "inspect_first",
          headline: "Pantry entry: inspect pantry items before cooking decisions.",
          primaryCommand: "fond pantry cookable ready inspect --limit 3 --include-risky",
          primaryRoute: "/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
          guideCommand: "fond pantry cookable status guide --limit 3 --include-risky",
          guideRoute: "/pantry/cookable/status/guide",
          statusClass: "ready_with_inspection",
          inspectionClass: "inspection_recommended",
          readinessClass: "ready_to_cook",
          safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
          inspectionPreview: ["Spinach"],
          availableReadOnlyCommands: [
            "fond pantry cookable ready inspect --limit 3 --include-risky",
            "fond pantry cookable handoff --limit 3 --include-risky",
          ],
          nextStepClass: "inspect_first",
          entryLines: [
            "Pantry entry: inspect pantry items before cooking decisions.",
            "Safe handoff: Salmon + Rice",
            "Inspect first: Spinach",
            "Primary read-only command: fond pantry cookable ready inspect --limit 3 --include-risky",
            "Guide: fond pantry cookable status guide --limit 3 --include-risky",
            "No recipe generated; no groceries suggested; no pantry mutation queued.",
          ],
          deferredBecause: [
            "recipe_generation_deferred",
            "grocery_generation_deferred",
            "pantry_mutation_deferred",
            "cooking_session_deferred",
            "guide_only_deferred",
            "entry_only_deferred",
          ],
          sourceActionName: "pantry.cooking.guide",
          provenance: {
            actionName: "pantry.cooking.entry",
            sourceActionName: "pantry.cooking.guide",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Pantry entry: inspect pantry items before cooking decisions.",
      "Safe handoff: Salmon + Rice",
      "Inspect first: Spinach",
      "Primary read-only command: fond pantry cookable ready inspect --limit 3 --include-risky",
      "Guide: fond pantry cookable status guide --limit 3 --include-risky",
      "No recipe generated; no groceries suggested; no pantry mutation queued.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/status/entry?limit=3&includeRisky=true",
    );
    expect(requests[0].headers.get("x-idempotency-key")).toBeNull();
  });

  test("fond pantry cook is a pure alias for fond pantry cookable status entry", async () => {
    const paths: string[] = [];
    const outputs: string[][] = [];
    const responseBody = {
      entryState: "ready",
      headline: "Pantry entry: ready to open the read-only cooking handoff.",
      primaryCommand: "fond pantry cookable handoff --limit 3 --include-risky",
      primaryRoute: "/pantry/cookable/handoff?limit=3&includeRisky=true",
      guideCommand: "fond pantry cookable status guide --limit 3 --include-risky",
      guideRoute: "/pantry/cookable/status/guide",
      nextStepClass: "open_handoff",
      entryLines: [
        "Pantry entry: ready to open the read-only cooking handoff.",
        "Primary read-only command: fond pantry cookable handoff --limit 3 --include-risky",
        "Guide: fond pantry cookable status guide --limit 3 --include-risky",
        "No recipe generated; no groceries suggested; no pantry mutation queued.",
      ],
    };
    const fetchImpl: FetchLike = async (request) => {
      const requestObject = request instanceof Request ? request : new Request(request);
      paths.push(
        `${requestObject.method} ${new URL(requestObject.url).pathname}${new URL(requestObject.url).search}`,
      );
      return createJsonResponse(responseBody);
    };

    for (const argv of [
      ["pantry", "cook", "--limit", "3", "--include-risky"],
      ["pantry", "cookable", "status", "entry", "--limit", "3", "--include-risky"],
    ] as const) {
      const { exitCode, stdout, stderr } = await runCli({
        argv,
        env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
        fetchImpl,
      });
      expect(exitCode).toBe(0);
      expect(stderr).toEqual([]);
      outputs.push(stdout);
    }

    expect(paths).toEqual([
      "GET /pantry/cookable/status/entry?limit=3&includeRisky=true",
      "GET /pantry/cookable/status/entry?limit=3&includeRisky=true",
    ]);
    expect(outputs[0]).toEqual(outputs[1]);
  });

  test("fond pantry cook inspect is a canonical alias for the legacy readiness inspection command", async () => {
    const paths: string[] = [];
    const outputs: string[][] = [];
    const responseBody = {
      inspectionClass: "inspection_recommended",
      readinessClass: "ready_to_cook",
      handoffResultClass: "ready",
      safeCount: 2,
      checkFirstCount: 1,
      safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
      inspectionItems: [{ name: "Spinach", position: 1, instruction: "Check smell and texture." }],
      checklist: ["Inspect Spinach: Check smell and texture."],
      summary:
        "Inspect 1 pantry item before cooking: Spinach. Safe handoff still available: Salmon with Rice. No recipe generated.",
      readinessRoute: "/pantry/cookable/readiness",
      detailRoute: "/pantry/cookable/handoff",
      sourceActionName: "pantry.cooking.readiness",
    };
    const fetchImpl: FetchLike = async (request) => {
      const requestObject = request instanceof Request ? request : new Request(request);
      paths.push(
        `${requestObject.method} ${new URL(requestObject.url).pathname}${new URL(requestObject.url).search}`,
      );
      return createJsonResponse(responseBody);
    };

    for (const argv of [
      ["pantry", "cook", "inspect", "--limit", "3", "--include-risky"],
      ["pantry", "cookable", "ready", "inspect", "--limit", "3", "--include-risky"],
    ] as const) {
      const { exitCode, stdout, stderr } = await runCli({
        argv,
        env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
        fetchImpl,
      });
      expect(exitCode).toBe(0);
      expect(stderr).toEqual([]);
      outputs.push(stdout);
    }

    expect(paths).toEqual([
      "GET /pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
      "GET /pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
    ]);
    expect(outputs[0]).toEqual(outputs[1]);
  });

  test("fond pantry cook handoff is a canonical alias for the legacy cookable handoff command", async () => {
    const paths: string[] = [];
    const outputs: string[][] = [];
    const responseBody = {
      resultClass: "ready",
      seed: {
        anchor: { id: "salmon", name: "Salmon" },
        companions: [{ id: "rice", name: "Rice" }],
      },
      safeToUse: [
        { id: "salmon", name: "Salmon" },
        { id: "rice", name: "Rice" },
      ],
      checkFirst: [{ id: "spinach", name: "Spinach", reasons: ["unknown_freshness"] }],
      handoff: "Use Salmon with Rice. Check Spinach first.",
      packet: {
        anchorName: "Salmon",
        companionNames: ["Rice"],
        avoidNames: ["Spinach"],
        reasonSummary: "Safe handoff available after inspection.",
        sourceActionName: "pantry.seed.explain",
        noRecipeGenerated: true,
      },
    };
    const fetchImpl: FetchLike = async (request) => {
      const requestObject = request instanceof Request ? request : new Request(request);
      paths.push(
        `${requestObject.method} ${new URL(requestObject.url).pathname}${new URL(requestObject.url).search}`,
      );
      return createJsonResponse(responseBody);
    };

    for (const argv of [
      ["pantry", "cook", "handoff", "--limit", "3", "--include-risky"],
      ["pantry", "cookable", "handoff", "--limit", "3", "--include-risky"],
    ] as const) {
      const { exitCode, stdout, stderr } = await runCli({
        argv,
        env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
        fetchImpl,
      });
      expect(exitCode).toBe(0);
      expect(stderr).toEqual([]);
      outputs.push(stdout);
    }

    expect(paths).toEqual([
      "GET /pantry/cookable/handoff?limit=3&includeRisky=true",
      "GET /pantry/cookable/handoff?limit=3&includeRisky=true",
    ]);
    expect(outputs[0]).toEqual(outputs[1]);
  });

  test("fond pantry cook why is a canonical alias for the legacy cookable explanation command", async () => {
    const paths: string[] = [];
    const outputs: string[][] = [];
    const responseBody = {
      item: {
        id: "salmon",
        name: "Salmon",
        freshnessStatus: "fresh",
        effectiveConfidence: 0.92,
        estimatedExpirationAt: "2026-05-10T00:00:00.000Z",
      },
      resultClass: "safe_primary",
      reasons: ["fresh_primary_candidate"],
    };
    const fetchImpl: FetchLike = async (request) => {
      const requestObject = request instanceof Request ? request : new Request(request);
      paths.push(
        `${requestObject.method} ${new URL(requestObject.url).pathname}${new URL(requestObject.url).search}`,
      );
      return createJsonResponse(responseBody);
    };

    for (const argv of [
      ["pantry", "cook", "why", "Salmon"],
      ["pantry", "cookable", "why", "Salmon"],
    ] as const) {
      const { exitCode, stdout, stderr } = await runCli({
        argv,
        env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
        fetchImpl,
      });
      expect(exitCode).toBe(0);
      expect(stderr).toEqual([]);
      outputs.push(stdout);
    }

    expect(paths).toEqual([
      "GET /pantry/cookable/explain?name=Salmon",
      "GET /pantry/cookable/explain?name=Salmon",
    ]);
    expect(outputs[0]).toEqual(outputs[1]);
  });

  test("fond pantry cook preserves empty entry stop language from the entry response", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cook"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          entryState: "empty",
          headline: "Pantry entry: no active pantry items are available for cooking guidance.",
          primaryCommand: null,
          primaryRoute: null,
          guideCommand: "fond pantry cookable status guide",
          guideRoute: "/pantry/cookable/status/guide",
          entryLines: [
            "Pantry entry: no active pantry items are available for cooking guidance.",
            "No recipe generated.",
          ],
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Pantry entry: no active pantry items are available for cooking guidance.",
      "No recipe generated.",
    ]);
    expect(requests).toHaveLength(1);
    const output = stdout.join("\n").toLowerCase();
    for (const forbidden of [
      "grocery",
      "shopping",
      "missing ingredient",
      "purchase",
      "meal plan",
      "pantry mutation",
      "cooking session",
    ]) {
      expect(output).not.toContain(forbidden);
    }
  });

  test("fond pantry cook rejects invalid limit without sending a request", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cook", "--limit", "nope"],
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({});
      },
    });

    expect(exitCode).toBe(1);
    expect(stdout).toEqual([]);
    expect(stderr).toEqual(["--limit must be a positive integer."]);
    expect(requests).toEqual([]);
  });

  test("fond help exposes the canonical command surface and hides legacy cookable details", async () => {
    const { exitCode, stdout, stderr } = await runCli({ argv: ["--help"] });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    const help = stdout.join("\n");
    for (const canonicalCommand of [
      "fond setup bootstrap",
      "fond setup status",
      "fond pantry add <name>",
      "fond pantry list",
      "fond pantry use <name>",
      "fond pantry discard <name>",
      "fond pantry remove <name>",
      "fond pantry cook",
      "fond pantry cook inspect",
      "fond pantry cook handoff",
      "fond pantry cook why <name>",
      "fond recipes create <name>",
      "fond recipes list",
      "fond recipes show <name>",
      "fond recipes cook <name>",
      "fond recipes check <name>",
    ]) {
      expect(help).toContain(canonicalCommand);
    }
    expect(help).not.toContain("fond pantry cookable");
    expect(help).not.toContain("fond pantry cookable status");

    const pantryCookHelp = stdout
      .filter((line) => line.includes("fond pantry cook"))
      .join("\n")
      .toLowerCase();
    for (const forbidden of ["recipe", "grocery", "cooking session", "health", "mutation"]) {
      expect(pantryCookHelp).not.toContain(forbidden);
    }
  });

  test("fond pantry cookable status next calls the next-step API route and renders one read-only command", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["pantry", "cookable", "status", "next", "--limit", "3", "--include-risky"],
      env: {
        FOND_API_BASE_URL: "http://127.0.0.1:4317",
      },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          statusClass: "ready_with_inspection",
          inspectionClass: "inspection_recommended",
          readinessClass: "ready_to_cook",
          safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
          inspectionPreview: ["Spinach"],
          availableReadOnlyCommands: [
            "fond pantry cookable ready inspect --limit 3 --include-risky",
            "fond pantry cookable handoff --limit 3 --include-risky",
          ],
          nextStepClass: "inspect_first",
          nextCommand: "fond pantry cookable ready inspect --limit 3 --include-risky",
          nextRoute: "/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
          whyNext: [
            "Status is ready with inspection, so inspect check-first pantry items before opening the handoff.",
            "No recipe generated; no pantry mutation queued.",
          ],
          deferredBecause: [
            "recipe_generation_deferred",
            "grocery_generation_deferred",
            "pantry_mutation_deferred",
            "cooking_session_deferred",
          ],
          sourceActionName: "pantry.cooking.status.explain",
          statusRoute: "/pantry/cookable/status",
          explanationRoute: "/pantry/cookable/status/explain",
          provenance: {
            actionName: "pantry.cooking.next",
            sourceActionName: "pantry.cooking.status.explain",
            actorId: "user-api",
            householdId: "hh-api",
            correlationId: "corr-api-cooking-next",
          },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Next read-only step: fond pantry cookable ready inspect --limit 3 --include-risky",
      "Why: Status is ready with inspection, so inspect check-first pantry items before opening the handoff.",
      "Available read-only details: fond pantry cookable ready inspect --limit 3 --include-risky; fond pantry cookable handoff --limit 3 --include-risky",
      "No recipe generated; no pantry mutation queued.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe(
      "http://127.0.0.1:4317/pantry/cookable/status/next?limit=3&includeRisky=true",
    );
    expect(requests[0].headers.get("x-idempotency-key")).toBeNull();
  });

  test("fond setup bootstrap calls the API and renders local context", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: [
        "setup",
        "bootstrap",
        "--user-email",
        "brendan@eggers.dev",
        "--user-name",
        "Brendan Eggers",
        "--household",
        "Eggers Household",
        "--pantry",
        "Home Pantry",
      ],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          user: { id: "user-1", email: "brendan@eggers.dev", displayName: "Brendan Eggers" },
          household: { id: "household-1", name: "Eggers Household", role: "owner" },
          pantry: { id: "pantry-1", name: "Home Pantry" },
          localSession: { id: "session-1", active: true },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "User: Brendan Eggers <brendan@eggers.dev>",
      "Household: Eggers Household",
      "Pantry: Home Pantry",
      "Local session: active",
      'Next: fond recipes create "Soy-Garlic Salmon Bowl" ...',
    ]);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/setup/bootstrap");
  });

  test("fond recipes create calls the API with ordered ingredients and steps", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: [
        "recipes",
        "create",
        "Soy-Garlic Salmon Bowl",
        "--description",
        "Simple weeknight bowl",
        "--ingredient",
        "salmon fillet",
        "--ingredient",
        "cooked rice",
        "--step",
        "Season salmon.",
      ],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          recipe: {
            id: "recipe-1",
            name: "Soy-Garlic Salmon Bowl",
            householdId: "household-1",
            ingredientCount: 2,
            stepCount: 1,
          },
          household: { id: "household-1", name: "Eggers Household" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Recipe created: Soy-Garlic Salmon Bowl",
      "Household: Eggers Household",
      "Ingredients: 2",
      "Steps: 1",
    ]);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/recipes");
    expect(requests[0].headers.get("x-idempotency-key")).toMatch(/^cli-recipes-create-/);
    await expect(requests[0].json()).resolves.toMatchObject({
      name: "Soy-Garlic Salmon Bowl",
      description: "Simple weeknight bowl",
      ingredients: ["salmon fillet", "cooked rice"],
      steps: ["Season salmon."],
    });
  });

  test("fond recipes list calls the API and renders compact saved recipes", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "list"],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          recipes: [
            {
              id: "recipe-1",
              name: "Soy-Garlic Salmon Bowl",
              ingredientCount: 3,
              stepCount: 2,
            },
          ],
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual(["Recipes: 1", "- Soy-Garlic Salmon Bowl — 3 ingredients, 2 steps"]);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/recipes");
  });

  test("fond recipes list supports limit and renders a useful empty state", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "list", "--limit", "5"],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({ recipes: [] });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "No saved recipes yet.",
      'Next: fond recipes create "Soy-Garlic Salmon Bowl" ...',
    ]);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/recipes?limit=5");
  });

  test("fond recipes list rejects invalid limit before calling the API", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "list", "--limit", "0"],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({ recipes: [] });
      },
    });

    expect(exitCode).toBe(1);
    expect(stdout).toEqual([]);
    expect(stderr[0]).toContain("--limit must be between 1 and 50");
    expect(requests).toEqual([]);
  });

  test("fond setup status calls the API and renders selected local state", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["setup", "status"],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          bootstrapped: true,
          user: { id: "user-1", email: "brendan@eggers.dev", displayName: "Brendan Eggers" },
          household: { id: "household-1", name: "Eggers Household", role: "owner" },
          pantries: [{ id: "pantry-1", name: "Home Pantry" }],
          recipes: [{ id: "recipe-1", name: "Soy-Garlic Salmon Bowl" }],
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "User: Brendan Eggers <brendan@eggers.dev>",
      "Household: Eggers Household (owner)",
      "Pantries: 1 — Home Pantry",
      "Recipes: 1 — latest Soy-Garlic Salmon Bowl",
    ]);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/setup/status");
  });

  test("fond pantry help documents add, list, and remove commands", async () => {
    const { exitCode, stdout, stderr } = await runCli({ argv: ["pantry", "--help"] });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    const help = stdout.join("\n");

    expect(help).toContain("fond pantry add <name>");
    expect(help).toContain("--category <category>");
    expect(help).toContain("--purchased <YYYY-MM-DD>");
    expect(help).toContain("--quantity <quantity>");
    expect(help).toContain("fond pantry list");
    expect(help).toContain("fond pantry use <name>");
    expect(help).toContain("fond pantry discard <name>");
    expect(help).toContain("fond pantry remove <name>");
    expect(help).not.toContain("tonight");
    expect(help).toContain("fond recipes create <name>");
  });

  test("fond recipes show calls the API with an encoded exact name and renders full details", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "show", "Soy-Garlic Salmon Bowl"],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          recipe: {
            id: "recipe-1",
            householdId: "hh-cli",
            name: "Soy-Garlic Salmon Bowl",
            description: "Simple weeknight bowl for salmon, rice, and vegetables.",
            ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
            steps: ["Season salmon.", "Cook salmon and serve over rice."],
            source: "cli",
            createdAt: "2026-05-07T12:00:00.000Z",
            updatedAt: "2026-05-07T12:30:00.000Z",
          },
          provenance: { actionName: "recipes.show", actorId: "user-cli", householdId: "hh-cli" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Soy-Garlic Salmon Bowl",
      "Simple weeknight bowl for salmon, rice, and vegetables.",
      "",
      "Ingredients:",
      "- salmon fillet",
      "- cooked rice",
      "- soy sauce",
      "",
      "Steps:",
      "1. Season salmon.",
      "2. Cook salmon and serve over rice.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/recipes/show?name=Soy-Garlic+Salmon+Bowl");
  });

  test("fond recipes show rejects a missing name before calling the API", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "show"],
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({});
      },
    });

    expect(exitCode).toBe(1);
    expect(stdout).toEqual([]);
    expect(stderr[0]).toBe("fond recipes show requires a recipe name.");
    expect(requests).toEqual([]);
  });

  test("fond recipes show stays API-backed without database or action imports", async () => {
    const source = await Bun.file(new URL("./cli.ts", import.meta.url)).text();

    expect(source).not.toContain("@repo/database");
    expect(source).not.toContain("@repo/recipes/actions");
    expect(source).toContain("/recipes/show");
  });

  test("fond recipes cook calls the API with an encoded exact name and renders a cooking card", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "cook", "Soy-Garlic Salmon Bowl"],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          recipe: {
            id: "recipe-1",
            householdId: "hh-cli",
            name: "Soy-Garlic Salmon Bowl",
            description: "Simple weeknight bowl for salmon, rice, and vegetables.",
            source: "cli",
            createdAt: "2026-05-07T12:00:00.000Z",
            updatedAt: "2026-05-07T12:30:00.000Z",
          },
          prepChecklist: [
            { position: 1, text: "salmon fillet" },
            { position: 2, text: "cooked rice" },
            { position: 3, text: "soy sauce" },
          ],
          cookSteps: [
            { position: 1, text: "Season salmon." },
            { position: 2, text: "Cook salmon and serve over rice." },
          ],
          summary: "3 prep items, 2 cooking steps",
          deferredBecause: [
            "No pantry matching happened in this slice.",
            "No grocery list generation happened in this slice.",
            "No timers or cooking-session tracking happened in this slice.",
            "No recipe generation happened in this slice.",
          ],
          provenance: { actionName: "recipes.cook", actorId: "user-cli", householdId: "hh-cli" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Cook: Soy-Garlic Salmon Bowl",
      "Simple weeknight bowl for salmon, rice, and vegetables.",
      "",
      "Prep checklist:",
      "[ ] 1. salmon fillet",
      "[ ] 2. cooked rice",
      "[ ] 3. soy sauce",
      "",
      "Cooking steps:",
      "1. Season salmon.",
      "2. Cook salmon and serve over rice.",
      "",
      "No pantry matching, grocery list, timers, or session tracking yet.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/recipes/cook?name=Soy-Garlic+Salmon+Bowl");
  });

  test("fond recipes cook rejects a missing name before calling the API", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "cook"],
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({});
      },
    });

    expect(exitCode).toBe(1);
    expect(stdout).toEqual([]);
    expect(stderr[0]).toBe("fond recipes cook requires a recipe name.");
    expect(requests).toEqual([]);
  });

  test("fond recipes cook stays API-backed without database or action imports", async () => {
    const source = await Bun.file(new URL("./cli.ts", import.meta.url)).text();

    expect(source).not.toContain("@repo/database");
    expect(source).not.toContain("@repo/recipes/actions");
    expect(source).toContain("/recipes/cook");
  });

  test("fond recipes check calls the API with an encoded exact name and renders a pantry-check card", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "check", "Soy-Garlic Salmon Bowl"],
      env: { FOND_API_BASE_URL: "http://127.0.0.1:4317" },
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({
          recipe: {
            id: "recipe-1",
            householdId: "hh-cli",
            name: "Soy-Garlic Salmon Bowl",
            description: "Simple weeknight bowl for salmon, rice, and vegetables.",
            source: "cli",
            createdAt: "2026-05-07T12:00:00.000Z",
            updatedAt: "2026-05-07T12:30:00.000Z",
          },
          ingredients: [
            {
              position: 1,
              text: "salmon fillet",
              status: "in_pantry",
              matchedPantryItem: {
                id: "pantry-1",
                name: "salmon fillet",
                quantityEstimate: "some",
                confidence: 1,
                estimatedExpirationAt: null,
              },
            },
            {
              position: 2,
              text: "cooked rice",
              status: "in_pantry",
              matchedPantryItem: {
                id: "pantry-2",
                name: "cooked rice",
                quantityEstimate: "some",
                confidence: 1,
                estimatedExpirationAt: null,
              },
            },
            { position: 3, text: "soy sauce", status: "missing" },
          ],
          summary: "2 in pantry, 1 missing",
          coverage: { ingredientCount: 3, inPantryCount: 2, missingCount: 1 },
          deferredBecause: [
            "No grocery list generation happened in this slice.",
            "No shopping suggestion happened in this slice.",
            "No pantry decrement or use happened in this slice.",
            "No fuzzy ingredient parsing or matching happened in this slice.",
            "No recipe generation happened in this slice.",
            "No timers or cooking-session tracking happened in this slice.",
          ],
          provenance: { actionName: "recipes.check", actorId: "user-cli", householdId: "hh-cli" },
        });
      },
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toEqual([
      "Recipe check: Soy-Garlic Salmon Bowl",
      "2 in pantry, 1 missing",
      "",
      "In pantry:",
      "[x] 1. salmon fillet — pantry: salmon fillet (some)",
      "[x] 2. cooked rice — pantry: cooked rice (some)",
      "",
      "Missing from pantry:",
      "[ ] 3. soy sauce",
      "",
      "No grocery list, shopping suggestion, pantry decrement, or fuzzy ingredient parsing yet.",
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    expect(requests[0].url).toBe("http://127.0.0.1:4317/recipes/check?name=Soy-Garlic+Salmon+Bowl");
  });

  test("fond recipes check renders an empty-ingredient coverage card", async () => {
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "check", "Salt Water"],
      fetchImpl: async () =>
        createJsonResponse({
          recipe: { id: "recipe-2", householdId: "hh-cli", name: "Salt Water" },
          ingredients: [],
          summary: "No saved ingredient strings to check.",
          coverage: { ingredientCount: 0, inPantryCount: 0, missingCount: 0 },
          deferredBecause: [],
          provenance: { actionName: "recipes.check", actorId: "user-cli", householdId: "hh-cli" },
        }),
    });

    expect(exitCode).toBe(0);
    expect(stderr).toEqual([]);
    expect(stdout).toContain("Recipe check: Salt Water");
    expect(stdout).toContain("No saved ingredient strings to check.");
    expect(stdout).toContain("No missing saved ingredient strings.");
  });

  test("fond recipes check rejects a missing name before calling the API", async () => {
    const requests: Request[] = [];
    const { exitCode, stdout, stderr } = await runCli({
      argv: ["recipes", "check"],
      fetchImpl: async (request) => {
        requests.push(request instanceof Request ? request : new Request(request));
        return createJsonResponse({});
      },
    });

    expect(exitCode).toBe(1);
    expect(stdout).toEqual([]);
    expect(stderr[0]).toBe("fond recipes check requires a recipe name.");
    expect(requests).toEqual([]);
  });

  test("fond recipes check stays API-backed without database or action imports", async () => {
    const source = await Bun.file(new URL("./cli.ts", import.meta.url)).text();

    expect(source).not.toContain("@repo/database");
    expect(source).not.toContain("@repo/recipes/actions");
    expect(source).toContain("/recipes/check");
  });
});
