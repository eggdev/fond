---
stepsCompleted:
  - 1
  - 2
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/prfaq-fond.md
  - _bmad-output/planning-artifacts/prfaq-fond-distillate.md
  - _bmad-output/planning-artifacts/implementation-readiness-report-2026-04-28.md
  - docs/architecture/2026-04-20-fond-architecture-reference.md
  - docs/architecture/package-taxonomy.md
  - docs/constitutions/2026-04-20-architecture-constitution.md
  - docs/constitutions/2026-04-20-testing-constitution.md
  - docs/constitutions/2026-04-20-verification-constitution.md
  - docs/constitutions/2026-04-20-enforcement-constitution.md
  - docs/development/local-dev.md
  - docs/development/database.md
  - docs/development/git-workflow.md
  - docs/observability/otel.md
workflowType: "architecture"
project_name: "fond"
user_name: "Clyde"
date: "2026-04-28"
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:** 44 FRs across 8 capability areas (Pantry Management, Freshness Intelligence, Recipe Generation, Dietary Safety, Household Configuration, Conversational Interaction, Action Platform, Observability), phased into 4 implementation slices (0-3).

**Non-Functional Requirements:** 18 NFRs with concrete targets — 15s recipe generation, 500ms pantry queries, 100ms action overhead, always-on OTEL, append-only event integrity, fail-closed dietary safety.

**Scale & Complexity:**

- Primary domain: consumer food-tech, CLI-first MVP evolving to mobile
- Complexity level: low-medium domain, moderate technical (LLM integration, event-sourced state, freshness modeling)
- Brownfield: existing Effect-native TypeScript monorepo with established constitutions, enforcement stack, and action model

### Technical Constraints & Dependencies

- Existing infrastructure decisions locked April 20: Effect runtime, Bun + NX, Hono API, Drizzle ORM, Neon Postgres, Zero sync, OTEL, package-kind matrix, bounded-context package shape
- 8 interface blockers must be defined as TypeScript types before Slice 0 implementation
- 5 technical spikes required (conversational inference, backdated events, shelf-life defaults, Neon pooling, OTEL GenAI semconv)

### Cross-Cutting Concerns

- Confidence scoring permeates pantry data model, recipe generation, check-in logic, and OTEL traces
- Dietary safety enforcement must cross bounded context boundaries (Recipe → Household)
- Actor identity resolution spans all platform surfaces (CLI, API, App)
- OTEL instrumentation is non-optional on every action invocation
- Idempotency required on every mutation path

## First Principles Validation

Existing architecture decisions (April 20) validated against PRD requirements (April 28).

### Confirmed decisions

| Decision                             | Status                        | Notes                                                                                                                                                                                                                       |
| ------------------------------------ | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every mutation through kernel action | **Holds**                     | Conversational inference uses full action path with confidence/source fields. 100ms overhead is acceptable for observability payoff.                                                                                        |
| Apps are delivery adapters           | **Holds, with clarification** | Hermes skill is a "translation adapter" — owns NL→intent translation and multi-turn orchestration, NOT business logic. Architecture should name this explicitly.                                                            |
| Effect as mandatory runtime          | **Holds, with extension**     | Kernel needs streaming action support. Actions declaring `streamable: true` return `Stream<Chunk, Error>` instead of `Effect<Output, Error>`. OTEL span behavior for streams TBD.                                           |
| Confidence-scored event model        | **Holds, load-bearing**       | Not over-engineering. Minimum viable model for backdated events (J3), OTEL debugging (J6), threshold-based projections, and undo/revert (FR17). CRUD alternative would require more complexity.                             |
| Bounded contexts as packages         | **Holds**                     | Three cross-boundary seams identified: Recipe→Pantry (freshness query), Recipe→Household (dietary restrictions), Recipe selection→Pantry (consumption events via orchestrator). All clean dependency directions, no cycles. |

### Open decision: Dietary validation gate enforcement

**Decision:** Start with orchestrator pattern (D). `recipe.suggestion.generate` is an orchestrator that calls the atomic generator then the dietary validator. Explicit, testable, no kernel pollution.

**Enforcement:** Lint rule / enforcement gate check ensures any Recipe context action returning suggestions must go through the dietary validation seam.

**Escalation path:** If bypass risk proves unacceptable in practice, escalate to kernel middleware (C) — action tag `requiresDietaryValidation` triggers automatic gate. Deferred because the constitution warns against domain logic in the kernel.

**Rationale:** Constitution says "the kernel must not become a second home for business logic." Dietary validation is domain logic. Enforcement-layer checks (lint, CI gate) provide structural safety without kernel coupling.

## Architecture Decision Records

### ADR-1: Bounded Context Boundaries

**Decision:** Three bounded contexts for MVP, additive as the product grows.

```
packages/pantry/      — items, events, freshness, confidence projections, shelf-life
packages/recipe/      — generation, suggestions, selections, feedback, dietary gate orchestrator
packages/household/   — profiles, members, restrictions, preferences, cooking context
```

**Rationale:** Clean domain separation with unidirectional dependencies. Recipe depends on Pantry + Household, not the reverse. Freshness is Pantry-internal (meaningless without pantry items). Household is its own domain with its own entities, rules, and lifecycle. Auth remains a capability package for identity resolution — Household owns who lives there and what they eat.

**Cross-boundary seam contracts:**

| Seam                                     | Direction          | Contract                                                                                 |
| ---------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------- |
| Pantry contents for recipe generation    | Recipe → Pantry    | `pantry.contents.list` — items with freshness status, filterable by confidence threshold |
| Dietary restrictions for validation gate | Recipe → Household | `household.restrictions.list` — strict restrictions for active cooking context           |
| Dietary preferences for prompt shaping   | Recipe → Household | `household.preferences.list` — soft constraints for LLM prompt                           |
| Consumption events on recipe selection   | Recipe → Pantry    | `pantry.item.consumed` — orchestrator emits high-confidence consumption events           |
| Household profile for generation context | Recipe → Household | `household.profile.get` — adventure level, servings, cuisine preferences                 |

### ADR-2: Interface Blocker Types

#### ActorIdentity (Blocker 1)

**Decision:** Separate identity from household context. Actor is who you are, household context is where you're operating.

```typescript
interface ActorIdentity {
  readonly id: string;
  readonly type: "user" | "agent";
}

interface HouseholdContext {
  readonly householdId: string;
  readonly role: "owner" | "member"; // resolved from household_memberships
}

interface SessionContext {
  readonly cookingContext: "household" | "solo"; // session-level, defaults to 'household'
}

interface AuthenticatedContext {
  readonly actor: ActorIdentity;
  readonly household?: HouseholdContext; // optional — policy enforces when needed
  readonly session: SessionContext;
}
```

**Rationale:** Users can own or belong to multiple households. Household members can be full users or referenced humans (kids, spouses without accounts). `cookingContext` is a session-level ephemeral choice, not a household attribute. Pre-household actions (onboarding, session selection) work without requiring household context. Existing `requireHouseholdContext()` policy pattern from EGG-92 enforces when needed.

#### ActionName (Blocker 2)

**Decision:** Template literal type for compile-time verb enforcement, branded for runtime safety.

```typescript
type CommandVerb =
  | "create"
  | "update"
  | "delete"
  | "generate"
  | "send"
  | "enqueue"
  | "consume"
  | "modify";
type QueryVerb = "get" | "list" | "search";
type ActionName = `${string}.${string}.${CommandVerb | QueryVerb}`;
```

Event names are a separate type — events are emitted by actions, not called by the LLM:

```typescript
type DomainEventName = `${string}.${string}.${string}`;
```

**Rationale:** The template literal catches invalid verbs at compile time (typos, wrong vocabulary). The verb set is small (9 verbs) and stable. Domain and entity segments are validated at boot by the registry. Event verbs are open-ended (past tense) and validated by convention. This replaces the need for a custom Oxlint rule — the type system IS the linter.

#### ActionInvocationRequest / Response (Blocker 3)

```typescript
interface ActionInvocationRequest<TInput = unknown> {
  readonly action: ActionName;
  readonly input: TInput;
  readonly idempotencyKey: string;
  readonly correlationId: string;
  readonly causationId?: string;
  readonly surface: "cli" | "api" | "app" | "skill";
}

type ActionInvocationResponse<TOutput = unknown> =
  | { readonly success: true; readonly data: TOutput; readonly metadata: ResponseMetadata }
  | { readonly success: false; readonly error: ActionError; readonly metadata: ResponseMetadata };
```

**Rationale:** Effect errors internally, success/error envelope at the boundary. The skill layer never crashes the host agent. The kernel catches Effect failures and encodes them in the envelope.

#### ActionRegistry + ActionDescriptor (Blocker 4)

```typescript
interface ActionDescriptor<TInput = unknown, TOutput = unknown> {
  readonly name: ActionName;
  readonly kind: "atomic" | "orchestrator" | "reactive";
  readonly visibility: "public" | "internal";
  readonly streamable: boolean;
  readonly optimisticSafe: boolean;
  readonly transactional: boolean;
  readonly capabilities: ReadonlyArray<CapabilityName>;
  readonly inputSchema: JSONSchema;
  readonly outputSchema: JSONSchema;
  readonly examples: ReadonlyArray<ActionExample>; // required — LLM grounding
  readonly description: string;
}

interface ActionRegistry {
  register(descriptor: ActionDescriptor): void;
  get(name: ActionName): ActionDescriptor | undefined;
  list(filter?: ActionFilter): ReadonlyArray<ActionDescriptor>;
  validate(): void; // boot-time — throws if invalid
}
```

**Rationale:** Pattern is structurally identical to MCP tool registration. The registry is queryable by the `fond_invoke_action` skill for LLM grounding. Examples are required (not optional) so the registry validation catches actions without grounding at boot. `streamable` and `optimisticSafe` are defined in the type now for schema stability but deferred in kernel implementation until needed.

#### Error Codes (Blocker 5)

**Decision:** Per-bounded-context error codes, merged at boot. No central enum.

```typescript
type ErrorCode = string & { readonly __brand: unique symbol };

interface ActionError {
  readonly code: ErrorCode;
  readonly message: string;
  readonly details?: Readonly<Record<string, unknown>>;
}
```

Each bounded context exports its own error codes. The registry collects them at boot. Extensible without touching a central type.

#### Idempotency (Blocker 6)

**Decision:** Duplicate key within a window returns the original response, does not re-execute. 24-hour window for MVP. Stored in Postgres keyed by `(actorId, idempotencyKey)`.

#### Reactive Response Contract (Blocker 7)

**Decision:** Actions that emit events include `events: ReadonlyArray<EmittedEvent>` in response metadata. Events are for observability and the outbox — the caller doesn't process them.

#### Controlled Verb Vocabulary (Blocker 8)

**Decision:** The TypeScript template literal type IS the vocabulary document. Commands: `create`, `update`, `delete`, `generate`, `send`, `enqueue`. Queries: `get`, `list`, `search`. Events: past tense, separate type, validated by pattern at boot.

### ADR-3: Pantry Event Model

**Decision:** Append-only confidence-scored events with latest-event-wins projection.

#### Event schema

```typescript
type PantryEventSource = "explicit" | "conversational" | "onboarding" | "recipe" | "system";

type PantryEventType =
  | "ingredient_added"
  | "ingredient_consumed"
  | "ingredient_discarded"
  | "ingredient_corrected";

interface PantryEvent {
  readonly id: string;
  readonly householdId: string;
  readonly ingredientId: string;
  readonly type: PantryEventType;
  readonly source: PantryEventSource;
  readonly confidence: number; // 0.0–1.0
  readonly actorId: string;
  readonly actorType: "user" | "agent";
  readonly eventTime: Date; // when it happened (supports backdating)
  readonly insertedAt: Date; // when recorded
  readonly data: PantryEventData;
  readonly correlationId: string; // links to recipe, conversation, check-in
}
```

**Default confidence by source:**

| Source         | Default confidence | Rationale                              |
| -------------- | ------------------ | -------------------------------------- |
| explicit       | 0.95               | User directly stated                   |
| onboarding     | 0.7                | Rough initial inventory, no quantities |
| recipe         | 0.9                | System inferred from recipe selection  |
| conversational | 0.3–0.6            | Casual mention, ambiguous              |
| system         | 1.0                | Computed (freshness expiration)        |

**Event time vs insert time:** Reducer sorts by `eventTime`, not `insertedAt`. Enables backdated events (Journey 3: "I used the chicken Monday"). `insertedAt` is the audit trail.

**Grocery trips:** Fan out into N individual `ingredient_added` events with a shared `correlationId`. Each item gets its own confidence, freshness computation, and can be individually corrected.

#### Pantry projection

```typescript
interface PantryItem {
  readonly id: string;
  readonly householdId: string;
  readonly name: string;
  readonly category: IngredientCategory;
  readonly quantity: Quantity;
  readonly confidence: number; // from most recent event (latest wins)
  readonly freshness: FreshnessStatus;
  readonly estimatedExpirationDate: Date;
  readonly addedAt: Date;
  readonly lastEventAt: Date;
  readonly source: PantryEventSource;
}

type FreshnessStatus = "fresh" | "use_soon" | "expiring" | "expired" | "unknown";
```

**Freshness computation** — static, no scheduled jobs:

- `estimatedExpirationDate = (purchaseDate ?? now) + shelfLifeDays(category, storageMethod)`
- `FreshnessStatus` derived at query time: fresh (>3d), use_soon (1-3d), expiring (<24h), expired (past), unknown (no purchase date)

**Confidence projection** — latest event wins. Simple, debuggable, correct in common cases. Check-in confirmations raise confidence, conversational inference lowers it. No weighted decay complexity.

### ADR-4: Ingredient Normalization Strategy

**Decision:** Layered approach — category-level catalog now, canonical ingredient table post-dogfooding.

**Layer 1 (MVP):** Curated category table drives shelf-life. LLM normalizes ingredient names at extraction time in the skill layer. Deduplication via fuzzy matching at add time.

```typescript
type IngredientCategory =
  | "protein.poultry"
  | "protein.beef"
  | "protein.pork"
  | "protein.seafood"
  | "produce.leafy"
  | "produce.root"
  | "produce.fruit"
  | "produce.herb"
  | "dairy.milk"
  | "dairy.cheese"
  | "dairy.yogurt"
  | "pantry.grain"
  | "pantry.canned"
  | "pantry.oil"
  | "pantry.spice"
  | "condiment.sauce"
  | "condiment.paste"
  | "condiment.vinegar";
```

**Layer 2 (post-dogfooding):** Canonical ingredient table built from real usage data with aliases, per-ingredient shelf-life overrides.

**Layer 3 (growth):** User corrections feed back into shelf-life refinements.

**Normalization ownership:** The skill layer (translation adapter) owns NL→structured extraction including ingredient normalization. Actions receive clean, structured input.

### ADR-5: Shelf-Life Reference Table

```typescript
interface ShelfLifeDefault {
  readonly category: IngredientCategory;
  readonly storageMethod: "refrigerated" | "frozen" | "pantry" | "counter";
  readonly shelfLifeDays: number;
  readonly source: "fda" | "usda" | "cooking_science" | "custom";
  readonly notes?: string;
}
```

**Storage method defaults:** System defaults per category (poultry → refrigerated, spices → pantry). Users override in conversation ("I froze the chicken"). Overrides stored per household.

```typescript
interface StoragePreference {
  readonly householdId: string;
  readonly category: IngredientCategory;
  readonly defaultMethod: StorageMethod;
  readonly learned: boolean; // system-inferred vs explicitly set
}
```

**Data sourcing:** FDA/USDA FoodKeeper baseline (~30-40 rows covering common categories), supplemented with cooking science sources. Full catalog not needed — just the categories the pantry actually contains.

**Learned storage preferences** (Phase 2): System detects patterns ("Clyde froze chicken 3/3 times") and updates household defaults. Schema supports it from day one.

### ADR-6: Dietary Restrictions vs Preferences (Aggressive Separation)

**Decision:** Two completely separate data structures, code paths, and query seams. Never mixed.

#### Restrictions (safety-critical, never-violate, fail-closed)

```typescript
interface DietaryRestriction {
  readonly id: string;
  readonly memberId: string;
  readonly ingredient: string;
  readonly type: "allergy" | "intolerance" | "medical" | "religious";
  readonly notes?: string;
}
```

- Goes through the dietary validation gate (orchestrator)
- Gate collects ALL strict restrictions from ALL active members in cooking context
- Every recipe must pass every restriction before being surfaced
- Failure = recipe is silently filtered, never shown to user

#### Preferences (product quality, soft constraints)

```typescript
interface DietaryPreference {
  readonly id: string;
  readonly memberId: string;
  readonly direction: "prefer" | "avoid";
  readonly ingredient: string;
  readonly context?: string; // "use olive oil instead of butter"
  readonly strength: "strong" | "mild";
}
```

- Goes into the recipe generation prompt as soft guidance
- Never touches the validation gate
- Can be learned from behavior over time (Phase 2)

**Rationale:** A severity field on a shared structure is one wrong enum value away from treating a nut allergy as a mild preference. Separate tables, separate queries, separate code paths. The validation gate never sees preferences. The prompt builder sees both.

**Public seams:**

- `household.restrictions.list` → dietary validation gate (Recipe orchestrator)
- `household.preferences.list` → recipe generation prompt builder

### ADR-7: Recipe Generation Flow

**Decision:** Orchestrator pattern with structural dietary gate.

```
recipe.suggestion.generate (orchestrator)
  1. Query: pantry.contents.list (filtered by confidence threshold)
  2. Query: household.restrictions.list (for active cooking context)
  3. Query: household.preferences.list (for prompt shaping)
  4. Call LLM: pantry + restrictions + preferences + constraints → suggestions
  5. DIETARY VALIDATION GATE: check every suggestion against restrictions
  6. Filter: remove any that fail the gate
  7. If fewer than requested count survive, regenerate
  8. Return surviving suggestions
```

Steps 5-7 are the structural guarantee. The gate runs inside the orchestrator, after generation, before any suggestion is returned.

#### Generation metadata (for Journey 6 debugging)

```typescript
interface GenerationMetadata {
  readonly model: string;
  readonly promptVersion: string;
  readonly pantrySnapshot: ReadonlyArray<string>; // ingredient IDs considered
  readonly confidenceThreshold: number;
  readonly freshnessWeighting: boolean;
  readonly traceId: string; // OTEL correlation
}
```

#### Recipe selection emits consumption events

On selection: emit `ingredient_consumed` events to Pantry (high confidence, source: `recipe`, correlationId linking to selection).
On cancellation: emit compensating events that reverse consumption. Pantry projection re-folds.

#### Recognized future concept: CookSession

A session-level wrapper for 1+ recipe selections ("tonight's cooking"). Supports multi-recipe meals (main + sides) and concurrent cooks (bread + bolognese). Not Slice 2 — current model works with individual RecipeSelections. Schema supports adding CookSession later without migration.

### ADR-8: Session Context Loading

**Decision:** ~3K token context loaded at skill session start via orchestrator.

```typescript
interface SkillSessionContext {
  readonly householdId: string;
  readonly actor: ActorIdentity;
  readonly cookingContext: "household" | "solo";
  readonly currentTime: Date; // local time for time-aware defaults
  readonly dayOfWeek: string;
  readonly daysSinceLastInteraction: number;
  readonly pantry: ReadonlyArray<PantryItemSummary>;
  readonly restrictions: ReadonlyArray<DietaryRestriction>;
  readonly preferences: ReadonlyArray<DietaryPreference>;
  readonly recentRecipes: ReadonlyArray<RecentRecipe>; // last 7 days
  readonly householdProfile: HouseholdDefaults;
}
```

**Loaded by:** `session.context.get` orchestrator that fans out to the three bounded contexts. No special infrastructure.

**Time awareness:** `currentTime` enables implicit constraints — 6:30pm means cap at 30-45 min unless user says otherwise. `daysSinceLastInteraction` triggers re-engagement flow (Journey 5) vs normal flow.

## Pre-mortem Analysis

Five failure scenarios examined from the perspective of July 2026.

### Findings

| #   | Failure scenario                                                                                            | Risk       | Gap?                                            | Required action                                                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Pantry accuracy never good enough — confidence scores cluster, threshold doesn't separate real from phantom | Medium     | No — tunable config, swappable projection logic | Watch during dogfooding. Keep projection fold logic swappable if latest-event-wins proves too simple.                                                                                |
| 2   | Dietary validation gate bypassed — new recipe action skips orchestrator                                     | **High**   | Known risk of orchestrator pattern              | **Enforcement gate check is a HARD prerequisite for Slice 2.** Must exist before any Recipe actions are implemented. Escalate to kernel middleware if bypassed even once in testing. |
| 3   | Recipe generation too slow (>15s NFR) — sequential queries + action ceremony overhead                       | Low-Medium | No — parallel queries solve it                  | Design orchestrator with parallel fan-out (`Effect.all`) from day one. Skip idempotency ceremony for read-only queries.                                                              |
| 4   | Ingredient normalization is a mess — "olive oil" / "evoo" / "extra virgin olive oil" as separate items      | Medium     | Known gap — canonical table deferred            | **Add `pantry.item.merge` action** to action catalog. Invest in extraction prompt quality for Slice 1.                                                                               |
| 5   | New bounded context (Grocery) breaks dependency boundaries                                                  | Low        | No — constitution + enforcement handle it       | Maintain enforcement gate discipline. Provenance is a field on pantry events, not a cross-boundary query.                                                                            |

### Actions from pre-mortem

1. **New action identified:** `pantry.item.merge` — combine duplicate pantry items, rewrite event history to surviving ingredient ID
2. **Hard prerequisite reinforced:** Enforcement gate check for dietary validation must exist before Slice 2 implementation begins
3. **Design requirement:** Recipe generation orchestrator must parallel fan-out queries from day one (not sequential)
4. **Monitoring requirement:** Track confidence score distributions during dogfooding via OTEL to detect clustering early

## Self-Consistency Validation

Cross-checked architecture decisions against PRD, architecture reference (April 20), constitutions, package taxonomy, and database docs.

### Inconsistencies found and resolved

| #   | Check                                                    | Finding                                                         | Resolution                                                                                                                                                                                                                                                    |
| --- | -------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | PRD action `pantry.item.consumed` uses past-tense verb   | Past tense not in ActionName verb vocabulary                    | **Added `consume` as a command verb.** Semantically distinct from `update` — directional operation meaning "was eaten/used."                                                                                                                                  |
| 2   | PRD action `recipe.suggestion.modify` not in verb list   | `modify` not in original vocabulary                             | **Added `modify` as a command verb.** General state change (reclassify, correct, annotate) — distinct from `update` which implies field replacement.                                                                                                          |
| 3   | Non-user household members (kids) have no database table | Existing `household_memberships` only joins authenticated users | **New table: `household_members`** in the Household bounded context. All people in the household (including non-users). `userId` nullable — linked to authenticated user when present. Dietary gate queries `household_members`, not `household_memberships`. |

### Confirmed consistent

| Check                                           | Status     | Notes                                                                                                                       |
| ----------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| Auth/identity alignment                         | Consistent | `ActorIdentity` in auth, `HouseholdContext` resolves from memberships, `requireHouseholdContext()` policy pattern unchanged |
| Package taxonomy + session                      | Consistent | `session.context.get` orchestrator lives in `packages/session/`, fans out to Pantry/Household/Recipe                        |
| Constitution testing requirements               | Consistent | No-bypass test for dietary gate is constitutionally mandatory via orchestrator testing rules                                |
| Package-kind matrix vs. cross-boundary seams    | Consistent | `domain -> domain` allowed through public seams only — Recipe→Pantry and Recipe→Household are clean                         |
| Enforcement gate rules vs. dietary orchestrator | Consistent | Enforcement gate can mechanically check that Recipe actions returning suggestions route through the dietary gate            |

### Updated verb vocabulary (11 verbs)

```typescript
type CommandVerb =
  | "create"
  | "update"
  | "delete"
  | "generate"
  | "send"
  | "enqueue"
  | "consume"
  | "modify";
type QueryVerb = "get" | "list" | "search";
```

### Database schema addition

```
household_members (NEW — Household bounded context)
  id, household_id, user_id (nullable FK → users), name,
  role ('owner' | 'member'), is_active

Separate from:
household_memberships (EXISTING — identity/auth schema)
  household_id, user_id, role
```

`household_memberships` remains the auth join (which authenticated users belong to which households). `household_members` represents ALL people in the household for domain purposes (dietary restrictions, preferences, cooking context). A member with a `userId` is linked; a member without is a referenced human.

## Roundtable Review Findings

Architecture reviewed by four independent perspectives (System Architect, Senior Engineer, Product Manager, Business Analyst). Findings incorporated below.

### Platform rationale

This architecture is a **reusable platform** — Fond is the first product on it, not the only one. The repository is designed to be peelable to studs: remove custom domain layers, repackage the action system + enforcement stack + constitution model for a new business. Slice 0 is building the engine for everything going forward. The development loop target: "create a type and add an action" for every new capability.

### Implementation gaps closed

#### PantryEvent discriminated union (from engineer review)

Events must use a discriminated union with exhaustive type tags so the compiler catches incomplete projections when new event types are added:

```typescript
type PantryEvent =
  | { type: "ingredient_added"; payload: IngredientAddedPayload }
  | { type: "ingredient_consumed"; payload: IngredientConsumedPayload }
  | { type: "ingredient_discarded"; payload: IngredientDiscardedPayload }
  | { type: "ingredient_corrected"; payload: IngredientCorrectedPayload };

// Projection function uses exhaustive switch — compiler enforces completeness
```

Each event variant carries the shared fields (id, householdId, ingredientId, source, confidence, actorId, actorType, eventTime, insertedAt, correlationId) plus type-specific payload.

#### ActionInvocationResponse concrete generics (from engineer review)

The response envelope must be generic, not `unknown`:

```typescript
type ActionInvocationResponse<TOutput> =
  | { readonly success: true; readonly data: TOutput; readonly metadata: ResponseMetadata }
  | { readonly success: false; readonly error: ActionError; readonly metadata: ResponseMetadata };
```

The kernel maps Effect typed failures to `ActionError` at the boundary. Callers get full type safety on `data` without casting.

#### FreshnessStatus computation (from engineer review, refined)

**Decision:** App layer, not SQL.

`computeFreshnessStatus(estimatedExpirationDate, now)` is a pure function — testable without a database, works identically across all platforms, keeps the Drizzle schema simple.

**Persisted staleness flag:** When freshness status crosses a threshold (expired, needs restock), persist a flag back to the database. For MVP this happens at query time — compute on read, write back when status changes. No scheduled nightly job required initially. Mechanism can be refined later (nightly batch, event-driven update).

#### Session context failure semantics (from engineer review, refined)

**Decision:** Partial degradation with fail-closed dietary safety.

- Pantry query fails → skill proceeds without pantry, asks "what do you have?"
- Preferences query fails → skill proceeds without preferences, uses defaults
- **Restrictions query fails → skill DOES NOT proceed with recipe generation.** No restrictions loaded = no recipes suggested. This is the never-violate rule applied to session loading. Fail-closed on safety-critical data.

#### Dietary gate visibility in development (from architect review)

Make bypass **loud and ugly** in dev. Not just a typed error — a screaming log line when the dietary validation gate is skipped or returns an unexpected result. The silent bypass is the failure mode. Zero implementation cost, high value during fast iteration at 11pm.

#### Ingredient normalization at write time (from architect review)

Do not defer entirely to post-dogfooding. Apply minimal normalization at write time in the skill layer before the action receives input:

- Lowercase
- Trim whitespace
- Category assignment from the category enum
- Basic dedup check (fuzzy match against existing pantry items for the household)

Retrofitting normalization onto existing data is expensive. Retrofitting it onto user habits is harder. The canonical ingredient table (Layer 2) is still post-dogfooding, but the write-time cleanup is Slice 1.

#### Minimal reconciliation prompt in Slice 1 (from business review)

Pantry decay is the retention cliff from day one. A minimal check-in prompt belongs in Slice 1, not Slice 3:

- At session start, if `daysSinceLastInteraction > 3` or items are past `estimatedExpirationDate`, the skill proactively asks about 2-3 suspect items
- Not a formal check-in flow — just a conversational prompt: "Still have the spinach from last week?"
- Captures confirmations as explicit events (high confidence), denials as discard/correction events

This is lightweight and lives in the skill layer (translation adapter), not in the bounded contexts. No new actions required — it calls existing `pantry.item.update` and `pantry.item.delete`.

#### Recipe generation latency budget (from business review)

**Hard product commitment, not just an engineering NFR:**

- First suggestion visible within 10 seconds (not 15 — the NFR is an outer bound, the product target is faster)
- Achieved by: parallel fan-out of pantry + household queries, streaming first suggestion while others generate
- If latency exceeds 10s, the skill shows a "thinking..." indicator with the first available suggestion as soon as it's ready

### Untracked Slice 0 blockers (from engineer review)

Added to implementation prerequisites:

1. **Idempotency Postgres table migration** — must exist before a single action can be tested
2. **Category shelf-life seed data script** — `estimatedExpirationDate` is dead code without rows in the lookup table
3. **NX generator for actions** — scaffolds action definition + handler + test + placeholder example as a single unit

### ActionDescriptor.examples refinement

**Decision:** Optional in the TypeScript type, required by lint rule before merge to main. NX action generator scaffolds a structurally valid placeholder example. This prevents bootstrapping stalls while ensuring nothing ships without LLM grounding.
