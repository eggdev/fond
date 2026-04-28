---
stepsCompleted:
  - step-01-init
  - step-02-discovery
  - step-02b-vision
  - step-02c-executive-summary
  - step-03-success
  - step-04-journeys
  - step-05-domain-skipped
  - step-06-innovation
  - step-07-project-type
  - step-08-scoping
  - step-09-functional
  - step-10-nonfunctional
  - step-11-polish
  - step-12-complete
releaseMode: phased
classification:
  projectType: "cli-tool-to-mobile-app"
  domain: "consumer-food-tech"
  complexity: "low-medium"
  projectContext: "brownfield"
inputDocuments:
  - _bmad-output/planning-artifacts/prfaq-fond.md
  - _bmad-output/planning-artifacts/prfaq-fond-distillate.md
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
  - docs/README.md
documentCounts:
  briefs: 0
  research: 0
  prfaq: 2
  projectDocs: 13
workflowType: "prd"
---

# Product Requirements Document - Fond

**Author:** Clyde
**Date:** 2026-04-28

## Executive Summary

Fond is a kitchen companion that tracks what's in your pantry, models when each ingredient is at its best, and generates recipes timed to use them before they go bad. The core inversion: instead of asking users to plan meals and then shop for ingredients, Fond starts with what's already in the kitchen and works forward. Your kitchen tells you what to cook, not the other way around.

The primary user is a busy, disorganized home cook who buys groceries with ambition but can't maintain planning systems. They want to cook better, eat healthier, and stop wasting food, but the cognitive load of tracking inventory, planning meals, and being creative on a weeknight defeats them by midweek. American households throw away about $1,500 in groceries each year. The problem isn't that people don't care — it's that nobody has the bandwidth to track what they have, what's going bad, and what to do with all of it at once.

The real job Fond does: break the cooking rut by turning pantry surplus into possibility. Waste reduction is a co-benefit, but the primary value is expanding what users cook by surfacing ingredients and recipes that wouldn't come to mind on their own. Over time, Fond creates an identity shift — from "I waste money on ingredients I never use" to "I'm actually the kind of person who cooks with gochujang."

The MVP is a conversational CLI agent. The user tells Fond what they bought, Fond maintains pantry state as a confidence-scored event log, and generates recipes using tool-based LLM prompting shaped by cooking principles. No UI, no receipt scanning, no custom model training. The engine proves itself before the interface gets built.

### What makes this special

**Supply-side product in a demand-side market.** Every competing app starts with "what do you want to eat?" and works backward. Fond starts with "what do you have, and when does it peak?" and works forward. This is a category inversion, not an incremental feature difference.

**Freshness-timed recipe curation.** Recipes are suggested based on when ingredients are at their best, not just what's available. No competitor does this. The gap is confirmed by market research: meal planning apps have no pantry awareness, pantry tracking apps have no recipe intelligence, and recipe apps are preference-driven rather than urgency-driven.

**Bidirectional ingredient flywheel.** Fond uses up expiring ingredients AND keeps leftover specialty ingredients from ambitious recipes moving through future meals. You cook Korean short rib tacos, and the leftover gochujang and sesame oil get woven into your next few meals instead of sitting in the pantry for six months.

**Variable intensity.** The product scales to the user's energy on any given night. A 15-minute weeknight save or a new technique to learn — the user controls the dial. This directly addresses why people quit meal planning apps: rigid plans break when life doesn't cooperate.

**Confidence-scored pantry state.** Pantry inventory is modeled as uncertain, not authoritative. Every event (recipe usage, time-based freshness decay, conversational inference like "I snacked on some grape tomatoes") carries a confidence score and source tag. Projections fold events with their confidence and filter by threshold. This is architecturally load-bearing — it's what makes approximate pantry tracking actually work.

## Project Classification

- **Project type:** CLI tool (MVP) evolving to mobile app (Expo 55)
- **Domain:** Consumer food tech — meal planning, pantry management, recipe generation
- **Complexity:** Low-medium domain complexity, moderate technical complexity (AI/freshness modeling, event-sourced pantry state, conversational agent with tool calling)
- **Project context:** Brownfield — existing Effect-native TypeScript monorepo with Hono API, Drizzle ORM, Zero sync, OTEL observability, and full enforcement stack. Product features will be built as bounded-context packages following the established vertical slice pattern.

## Success Criteria

### User success

A recipe suggestion is "good enough" when it meets all of these:

- Cohesive from a flavor, texture, and content standpoint — something you'd want to cook again
- Uses available pantry ingredients without trying to empty the kitchen in one meal
- Ranges from 10-minute weeknight meals to 2-hour weekend projects depending on the user's stated energy and time
- Matches dietary goals without sacrificing taste — not "chicken and white rice with broccoli because calories are low"
- Changes theme daily by default (Mexican Monday, Asian Tuesday) unless the user explicitly wants to stay on one cuisine path
- Offers 2-3 options per day, with the ability to ask for more or bring back past recipes

The "aha" moment: the first time Fond suggests a recipe that uses ingredients you already have, matches your mood, and you think "I wouldn't have come up with that on my own — and I'd actually make this."

The identity shift (month 2+): you stop thinking of Fond as a tool and start thinking of it as how your kitchen works.

### Business success

**3-month milestone (MVP validation):**

- Founder uses Fond daily for recipe decisions and it feels better than the alternative (browsing recipes, winging it, ordering takeout)
- 5 external users can onboard in a single session: answer baseline questions, build initial pantry, choose a plan for the week, and cook from it
- At least 2 of those 5 users voluntarily come back and use it a second week

**12-month milestone (product viability):**

- A defined pricing model exists and at least one paying user outside the founder's personal network
- Recipe quality is measurably better than month 1 (user feedback loop producing signal)
- At least one non-CLI surface exists (mobile or web)

### Technical success

- Pantry state maintains useful accuracy over 2+ weeks of regular use without full manual reconciliation
- Confidence scoring produces meaningful signal: high-confidence items are reliably accurate, low-confidence items get surfaced in check-ins
- Recipe generation consistently produces cohesive, cookable meals (not ingredient salads or nonsensical combinations)
- OTEL traces thread from conversation turn through tool call into transaction — every pantry mutation and recipe generation is observable
- Event log is replayable: you can reconstruct pantry state at any point in time from the event stream
- Freshness modeling produces correct "use soon" signals for common ingredient categories (produce, proteins, dairy)

### Measurable outcomes

| Metric                               | MVP target                                              | Method                     |
| ------------------------------------ | ------------------------------------------------------- | -------------------------- |
| Daily recipe acceptance rate         | >60% (user cooks one of the suggested recipes)          | Conversation tracking      |
| Pantry accuracy after 2 weeks        | >70% of items roughly correct without full manual audit | Check-in confirmation rate |
| Onboarding to first useful recipe    | <15 minutes for new user                                | Session timing via OTEL    |
| Food waste reduction (self-reported) | User perceives less waste than before Fond              | Qualitative feedback       |
| Recipe quality score                 | User would cook the recipe again (binary per recipe)    | Conversation feedback      |

## User Journeys

### Journey 1: Clyde's Tuesday evening — the core loop

Clyde gets home at 6:15. He opens the CLI.

```
clyde: what should I cook tonight? got about 30 minutes
fond:  Based on what's in your kitchen, here are three options:
       1. Sheet pan salmon + asparagus + lemon (25 min) — your salmon is day 4, use it tonight
       2. Salmon rice bowl with spinach and soy glaze (20 min)
       3. Quick garlic shrimp pasta if you'd rather skip the salmon (22 min)
clyde: let's do the sheet pan
fond:  Good call. I've updated your pantry — salmon, asparagus, and lemon marked as used.
```

After dinner, while talking about the next day:

```
clyde: oh btw the kids demolished the grapes today
fond:  Got it — I'll knock grapes down by about a serving. Anything else go missing?
clyde: nah that's it
```

Fond emits an `IngredientConsumed` event for grapes with source tag `conversational` and confidence `0.4`. Tomorrow's suggestions won't rely on grapes being available.

**Capabilities revealed:** Pantry state query, freshness-aware recipe generation with time constraint, recipe selection and confirmation, high-confidence consumption events (recipe-driven), low-confidence consumption events (conversational inference), brief confirmation without interrogation.

### Journey 2: Sarah's onboarding — the first session

Sarah opens the CLI for the first time.

```
fond:  Hey! I'm Fond. I'll help you figure out what to cook based on what's
       actually in your kitchen. Let me ask a few things to get started.
       How many people are you cooking for?
sarah: just me and my husband, sometimes my daughter on weekends
fond:  Got it — 2 adults, occasional third. Any dietary restrictions I should
       know about? Allergies are non-negotiable, preferences I'll respect but
       can flex on.
sarah: I'm dairy-free. No allergies though.
fond:  Noted — dairy-free is a hard rule. How adventurous do you like to cook?
       Scale of 1-5, where 1 is "comfort food only" and 5 is "surprise me."
sarah: like a 3? I'll try new things but don't make it weird
fond:  Perfect. Now let's build your pantry. Don't worry about exact amounts —
       rough is fine. What proteins do you have right now?
sarah: chicken thighs and some ground turkey
fond:  What produce?
sarah: tomatoes, spinach, an onion, garlic, couple bell peppers
fond:  Pantry staples you always keep around?
sarah: olive oil, rice, pasta, canned beans, soy sauce, cumin, paprika
fond:  Anything hiding in the back? Condiments, sauces, that jar you bought
       once and forgot about?
sarah: oh yeah, tahini and some sambal
```

Fond builds the inventory: each item gets an `IngredientAdded` event with source `onboarding`, moderate confidence on quantities (no amounts specified, defaults to 1 standard unit per item), and no purchase date (freshness unknown, treated as "use within a reasonable window").

```
fond:  Here's what I've got for your kitchen: [lists back the pantry]
       Based on what you have, here are three meals for this week:
       1. Spiced chicken thighs with bell pepper and rice (35 min)
       2. Turkey and black bean taco bowls with cumin-lime (25 min)
       3. Tahini spinach pasta with garlic and sambal (20 min)
       Want to keep any of these, swap one out, or see more options?
sarah: love 1 and 3, swap 2 for something else
fond:  How about: Ground turkey stir-fry with bell pepper and soy sauce (20 min)?
sarah: yeah that works
```

Total time: about 12 minutes. If Sarah closes the terminal halfway through, her partial data persists — individual `IngredientAdded` events are already committed. Fond picks up where she left off next session.

**Capabilities revealed:** Onboarding flow (household profile, dietary restrictions as hard rules, adventure level), category-based pantry building with N individual events, quantity defaults with moderate confidence, immediate recipe generation from initial pantry, recipe swapping, multi-day loose planning, partial onboarding recovery.

### Journey 3: Clyde two weeks in — the drift and recovery

Clyde has been using Fond for two weeks. He forgot to log Wednesday's grocery run, and the kids have been snacking freely. Several items have passed their estimated expiration dates, and Fond hasn't seen a grocery event in 8 days — both signals that the pantry state has drifted.

Next time Clyde opens the CLI:

```
fond:  Hey — it's been about 8 days since your last grocery log and a few things
       are getting fuzzy. Quick check on some items I'm not sure about?
clyde: sure
fond:  Still have parmesan?
clyde: yeah
fond:  The cherry tomatoes from last week?
clyde: nope, kids got those
fond:  Spinach?
clyde: think so but it's probably sad at this point
fond:  I'll mark it as low-confidence, won't build a recipe around it. Eggs?
clyde: yeah we have eggs
fond:  Chicken thighs from Saturday?
clyde: used those Monday, forgot to tell you
fond:  No worries — I'll backdate that. Anything else I should know?
clyde: oh I went to the store a few days ago. Got chicken, broccoli, milk,
       eggs, some berries, bread, and I grabbed miso paste because I want
       to try miso soup
fond:  Nice — logged everything. I see miso paste is new for you. Tomorrow
       I'll suggest a miso-glazed chicken alongside the regular options,
       start working that in.
```

Fond processes: confirmations bump confidence, denials remove items, "used Monday" emits a backdated `IngredientConsumed` event (sorted by `eventTime`, not `insertedAt`), the grocery log creates N new `IngredientAdded` events with source `conversational`, and miso paste triggers the specialty ingredient flywheel.

**Capabilities revealed:** Expiration-based staleness detection, confidence-driven check-in initiation, batch confirmation/denial, backdated event handling, retroactive grocery logging, new ingredient detection and flywheel activation, conversational tone during correction (no guilt, no interrogation).

### Journey 4: The rejection — "none of these work"

It's Thursday. Clyde is tired and nothing sounds good.

```
clyde: what's for dinner tonight
fond:  Three options based on what you've got:
       1. Miso-glazed chicken with broccoli and rice (30 min)
       2. Egg fried rice with whatever veg is left (15 min)
       3. Berry and spinach salad with bread on the side (10 min)
clyde: honestly none of these. not feeling any of it
fond:  No problem. What direction are you leaning? Something specific you're
       craving, or more like "not chicken, not salad, surprise me"?
clyde: I want something warm and kind of comforting, like a soup or stew
fond:  Got it. With what you have:
       1. Miso soup with egg drop and scallions (20 min)
       2. Quick broccoli cheddar-style soup — I can make it dairy-free
          with the miso for body (25 min)
       Wait, you don't have scallions. Scratch option 1.
       Updated: Miso broccoli soup with egg drop (25 min)
clyde: yeah let's do that
```

After cooking, next morning:

```
fond:  Morning. How was the miso broccoli soup last night?
clyde: actually really good, would make that again
fond:  Noted. I'll keep that in rotation. Quick question — the first three
       suggestions I gave you yesterday, was it just the mood or were they
       off base in general?
clyde: nah they were fine recipes, I was just tired and wanted comfort food
fond:  Makes sense. I'll factor in day-of-week patterns over time.
```

**Capabilities revealed:** Rejection handling with directional follow-up, mood-based re-generation, dietary validation gate (catches dairy restriction mid-suggestion), next-morning post-cook feedback (proactive, lightweight), recipe quality signal capture ("would make again"), optional rejection reason collection (non-blocking, after positive outcome).

### Journey 5: Re-engagement after a break

Clyde went on vacation for 10 days. He opens Fond for the first time since getting back.

```
fond:  Hey, it's been about 10 days. Welcome back. Your pantry is probably
       pretty different from what I have on file — most of the perishables
       I was tracking are likely gone. Want to do a quick reset?
clyde: yeah the fridge is basically empty, we just got back
fond:  Got it. I'll clear out anything perishable that was there before you
       left. Your pantry staples (olive oil, rice, pasta, spices, soy sauce,
       that miso paste) should still be good. Sound right?
clyde: yeah that's about it. we're going shopping tomorrow
fond:  Cool. When you get back from the store, just tell me what you grabbed
       and we'll be back up and running. Want me to suggest a pantry-staples-
       only meal for tonight in the meantime?
clyde: sure why not
fond:  Soy sauce noodles with garlic and whatever oil you've got (15 min).
       Simple but it works.
```

**Capabilities revealed:** Gap detection (time since last interaction), graceful pantry reset for perishables while preserving staples, re-onboarding without repeating the full flow, staples-only recipe generation as a fallback, natural re-engagement tone (no guilt, no marketing energy).

### Journey 6: Founder debugging — the recipe quality investigation

Clyde has been noticing that Fond's suggestions have been slightly off for the last few days — suggesting ingredients he doesn't have, or recipes that don't quite hang together. He puts on his developer hat.

He pulls up the OTEL traces for the last 48 hours of recipe generation. Each trace shows the conversation turn, the tool calls (pantry query, freshness computation, recipe generation), and the LLM's structured output. He filters for recipes where the pantry query returned items with confidence below 0.5 — and finds three suggestions that relied on low-confidence spinach that was actually gone two days ago.

He traces further: the spinach confidence was 0.3 after a conversational inference event, but the recipe generator's confidence threshold was set to 0.25. The threshold is too low — it's including items that are probably not there.

He bumps the threshold to 0.5 in the recipe generation constraints and checks the next day's suggestions. They're tighter — no phantom ingredients. He makes a note to revisit the threshold as more check-in data comes in.

**Capabilities revealed:** OTEL trace inspection across tool call chains, filtering by confidence attributes, recipe-to-pantry-event correlation, threshold tuning based on observed behavior, feedback loop between monitoring and product quality.

### Journey requirements summary

| Capability                          | J1 Core | J2 Onboard | J3 Drift | J4 Reject | J5 Re-engage | J6 Debug |
| ----------------------------------- | ------- | ---------- | -------- | --------- | ------------ | -------- |
| Pantry state query                  | x       | x          | x        | x         | x            | x        |
| Freshness-aware recipe generation   | x       | x          |          | x         |              |          |
| Time/effort constraint              | x       |            |          |           |              |          |
| Recipe selection + confirmation     | x       | x          |          | x         |              |          |
| High-confidence consumption events  | x       |            |          | x         |              |          |
| Conversational inference events     | x       |            | x        |           |              |          |
| Dietary validation gate             |         | x          |          | x         |              |          |
| Onboarding flow                     |         | x          |          |           |              |          |
| N individual IngredientAdded events |         | x          | x        |           |              |          |
| Drift detection (expiration-based)  |         |            | x        |           | x            |          |
| Check-in initiation                 |         |            | x        |           |              |          |
| Backdated events                    |         |            | x        |           |              |          |
| Rejection handling + re-generation  |         |            |          | x         |              |          |
| Post-cook feedback (next morning)   |         |            |          | x         |              |          |
| Perishable reset                    |         |            |          |           | x            |          |
| Staples-only recipe fallback        |         |            |          |           | x            |          |
| OTEL trace inspection               |         |            |          |           |              | x        |
| Confidence threshold tuning         |         |            |          |           |              | x        |

### Critical constraint: Dietary validation gate

Dietary restrictions (allergies, intolerances, hard restrictions like dairy-free) are **never-violate rules**. Every recipe suggestion must pass a validation gate against the household's restriction profile before it is ever surfaced to the user. This is not a recovery scenario — there is no acceptable recovery from suggesting nuts to someone with a nut allergy. The gate runs before the suggestion is presented, not after.

### Technical spikes required

| #   | Spike                                                                                | Blocks     |
| --- | ------------------------------------------------------------------------------------ | ---------- |
| 1   | Conversational inference: NER/LLM extraction + event schema with source discriminant | J1, J3     |
| 2   | Event ordering: backdated events + reducer idempotency                               | J3         |
| 3   | Freshness model: category shelf-life defaults + estimatedExpirationDate computation  | J1, J2, J3 |
| 5   | Neon connection pooling: latency under sequential tool calls                         | J1         |
| 6   | OTEL GenAI semconv: verify stability of gen_ai.\* attributes                         | J6         |

### Resolved decisions

1. **Shelf-life reference data (FR9):** Custom table populated from upstream sources (FDA/USDA). Requires research to identify and curate the data. This is a Slice 1 dependency.
2. **Recipe coherence validation (FR22):** Prompt constraints to start. Founder validates output quality during dogfooding. No separate LLM validation call for MVP.
3. **Session context loading (FR35):** Conversation history stored in database. Approach informed by Hermes memory patterns. Token budget and history window to be determined during architecture.

### Open schema decisions

1. `ConversationalInferenceEvent` schema: `source`, `confidence`, `extractedEntities[]`, `rawUtterance`
2. Staleness detection: query-based (time since last interaction + items past estimatedExpirationDate), no scheduled job needed for MVP
3. Backdated events: reducer sorts by `eventTime`, not `insertedAt`
4. OTEL accuracy metric ground truth: drift recovery confirmations from Journey 3
5. Recipe Elo ranking system: Phase 2+ feature, full UI-based ranking in growth phase with lightweight CLI precursor

## Innovation and novel patterns

### User-facing innovations (primary differentiators)

**1. Supply-side recipe curation (category inversion).** Every competing product is demand-side: "what do you want to eat?" then shop for it. Fond is supply-side: "what do you have, and when does it expire?" then cook with it. This inversion hasn't been executed in a consumer product with freshness timing. Architecturally it's a constrained query — the novelty is in the product positioning, not the engineering. This is the innovation users feel most directly.

**2. Conversational inference as a data input channel.** "The kids ate all the grapes" triggers a pantry mutation event. This is a UX innovation — LLMs make the extraction cheap, but no competing product treats casual conversation as a pantry data source. The hard part isn't the NER extraction, it's the UX for resolving low-confidence states without being annoying. Users care that it works, not how it works.

### Enabling architecture (supporting infrastructure)

**3. Confidence-scored pantry events.** Every pantry event carries a `confidence` score (0.0-1.0) and a `source` tag (`explicit | conversational | onboarding`). Projections filter by threshold at query time. This is a known pattern (event sourcing + probabilistic state) applied to a new domain. The simplest shipping version: a number on an event record, a threshold filter on the projection. Ship the field, not the system — tune the scoring model once there's real production data.

**4. Static expiration dating with category shelf-life defaults.** Each ingredient gets an `estimatedExpirationDate` computed at add time from `purchaseDate + categoryShelfLife`. No scheduled jobs, no heartbeat decay, no continuous recomputation. Fond queries "what's closest to expiring?" at recipe generation time — that's a sort, not a computation. Proactive notifications and per-item shelf-life overrides from user corrections are future enhancements, not MVP requirements.

### Validation approach

| Innovation               | Validation method                                       | Target                        |
| ------------------------ | ------------------------------------------------------- | ----------------------------- |
| Supply-side curation     | Recipe acceptance rate (user cooks a suggestion)        | >60%                          |
| Conversational inference | Extraction accuracy on casual mentions (spike required) | >80%                          |
| Confidence scoring       | Pantry accuracy after 2 weeks without full manual audit | >70%                          |
| Static expiration dating | "Use soon" signals correct for common categories        | Qualitative during dogfooding |

### Risk mitigation

| Innovation               | Risk                                                                          | Mitigation                                                                                   |
| ------------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Supply-side curation     | Suggestions feel random without enough pantry data                            | Onboarding captures baseline; expiration dates give recipes urgency ("use tonight")          |
| Conversational inference | Ambiguous utterances ("had friends over") cause wrong mutations               | Low confidence on inferred events; check-ins catch errors; user can always correct           |
| Confidence scoring       | Wrong threshold: too low → phantom ingredients, too high → ignores real items | Start conservative (0.5), tune via OTEL traces                                               |
| Static expiration        | Category defaults too generic for specific items                              | Capture user corrections ("basil went bad after 3 days, not 7") as refinement data for later |

## Platform architecture requirements

### Foundational principle: platforms are skins, actions are the product

Every product capability is expressed as a named action. All platforms (CLI, API, App) call the same actions through the same action system. No platform owns business logic. If the CLI does something the API can't, or the app has behavior the CLI doesn't, the architecture is broken. This is non-negotiable.

### Uniform action architecture

**Action naming convention:** `{domain}.{entity}.{verb}` — Stripe-style naming with a controlled verb vocabulary.

Controlled verb vocabulary (enforced by linting):

- **Commands:** `create`, `update`, `delete`, `generate`, `send`, `enqueue`
- **Queries:** `get` (single), `list` (collection), `search`
- **Events:** past tense — `consumed`, `generated`, `completed`

Example actions:

```
pantry.contents.list
pantry.item.create
pantry.item.consumed
recipe.suggestion.generate
recipe.suggestion.modify
recipe.feedback.create
household.profile.get
household.profile.update
household.member.update
```

**Action declarations** extend the existing model with:

- `name: ActionName` — branded type enforcing `${Domain}.${Entity}.${Verb}` pattern
- `kind: 'atomic' | 'orchestrator' | 'reactive'`
- `visibility: 'public' | 'internal'`
- `streamable: boolean` — whether the action supports streaming output (e.g., recipe generation via LLM)
- `optimisticSafe: boolean` — whether the App can safely execute this optimistically via `enqueueAction`
- `input: JSONSchema` / `output: JSONSchema` — typed and validated at definition time
- `capabilities` — for atomic actions, manually declared. For orchestrator actions, inferred from the dependency graph.
- `examples` — grounded input/output examples for LLM action discovery. Not optional in practice.

**Action registry:** All actions register at boot time with schema validation. Invalid name, missing kind, or unknown capability = program fails to start. The registry is queryable by the agent skill layer for LLM grounding.

### Platform invocation paths

```
CLI/Hermes → invokeAction(intent)  → Effect handler → Response
API (HTTP) → invokeAction(intent)  → Effect handler → Response
App (Expo) → enqueueAction(intent) → Optimistic handler → Sync → Effect handler → Response
```

All three paths resolve to the same action handler. The differences are:

- **Auth resolution:** Each platform resolves the actor differently (local session, JWT, Clerk session), but all resolve to the same `ActorIdentity` shape. Actor resolution is shared infrastructure, not platform logic.
- **Execution model:** `invokeAction` is synchronous. `enqueueAction` is optimistic with eventual consistency. Actions declare `optimisticSafe` to constrain which path is valid.
- **Streaming:** Actions that declare `streamable: true` support token-by-token output. Platforms consume the stream differently (SSE for API, print-as-you-go for CLI, reactive state for App) but the action produces one stream type.

### Actor identity (cross-platform contract)

Actor is a role — user or agent — not a platform concept. An agent can be the actor in a UI chat. A user can be the actor in a CLI or REST API. Both are valid.

```
ActorIdentity
  ├── id: string
  ├── type: 'user' | 'agent'
  ├── householdId: string
  ├── cookingContext: 'household' | 'solo'  (default: 'household')
  ├── permissions: resolved from household membership + role
  └── metadata: platform-agnostic session context
```

All platforms must resolve to this shape before calling `invokeAction`. The resolution logic differs per platform but the output type is identical.

### Presenter layer (named contract)

Between action output and platform display, there is a presenter layer. This is not business logic, but it's not zero logic. Each platform has a presenter that:

- Takes typed action output
- Formats for the platform (JSON envelope for API, formatted text for CLI, reactive state for App)
- Never calls business logic directly
- Never modifies the action output semantically

The presenter is explicitly named in the architecture so it doesn't become an invisible source of platform divergence.

### Agent integration model (MVP)

```
User (natural language)
  → Hermes/Agent (LLM translation layer)
    → Fond Skill (knows action vocabulary)
      → fond_invoke_action tool call
        → Action name + input payload + actor identity
          → invokeAction(request)
            → Effect handler → Response
          ← ActionInvocationResponse
        ← Formatted for agent presentation
      ← Parsed result
    ← Natural language response
  ← User sees result
```

**Single entry point:** The LLM calls one tool — `fond_invoke_action` — with an action name and input payload. It never calls individual actions directly. The skill routes based on the action registry.

**Error handling:** The invocation response uses an envelope where the error channel is `never`. Errors are encoded in `{ success: false, error: { code, message } }`. The skill never crashes the host agent.

**Action discovery:** The skill constructs its prompt from the action registry — action names, descriptions, input schemas, and grounded examples. Adding a new action to Fond automatically makes it available to the agent layer.

### Household configuration model

```
Household (source of truth)
  ├── defaults: dietary restrictions, adventure level, cooking frequency
  ├── members: [user profiles]
  │     └── overrides: spice preference, personal restrictions, adventure level
  └── cooking context (per session):
        ├── 'household' (default) → merged restrictions from all members
        └── 'solo' (explicit) → cooking user's personal profile only
```

Default: household profile. User explicitly declares "cooking just for me" to switch to solo. The dietary validation gate always runs against the active cooking context.

### Platform parity testing

A shared test harness that takes an action invocation fixture and runs it through all platform adapters, asserting identical business outcomes:

- Fixtures live in `packages/action-core/src/testing/fixtures/` — owned by the action, not any platform
- Each fixture: action name + input + expected output + test actor + idempotency key
- The parity test executes via CLI adapter, API adapter, and skill adapter, then deep-equals all three responses
- This is the mechanical proof that "platforms are skins" is actually true

### Interface blockers (must be defined before implementation)

| #   | Interface                                                            | Why it blocks                                  |
| --- | -------------------------------------------------------------------- | ---------------------------------------------- |
| 1   | `ActorIdentity` cross-platform type                                  | Every platform adapter, every action handler   |
| 2   | `ActionName` branded type (`${Domain}.${Entity}.${Verb}`)            | Type safety on all action references           |
| 3   | `ActionInvocationRequest` / `ActionInvocationResponse<T>`            | Skill layer, all platform adapters             |
| 4   | `ActionRegistry` + `ActionDescriptor` with JSON schemas and examples | Skill grounding, LLM prompts                   |
| 5   | Error code registry (exhaustive enum)                                | Skill error handling, presenter layer, tests   |
| 6   | Idempotency semantics (duplicate key behavior)                       | Skill retry safety, parity tests               |
| 7   | Reactive action response contract                                    | Skill + API adapter for event-emitting actions |
| 8   | Controlled verb vocabulary document                                  | Action naming linter                           |

## Project scoping and phased development

### MVP strategy

**Approach:** Problem-solving MVP. The minimum that proves the concept: "I tell Fond what I have, it tells me what to cook, and the suggestion is actually good enough that I'd cook it."

**Resource:** Solo founder, CLI-first, Fond skill for Hermes is the primary interface.

**The MVP is sliced into three buildable increments,** each independently usable:

### Slice 0: Foundation (infrastructure)

No product features. The architectural spine everything else builds on.

- ActionName branded type + controlled verb vocabulary + linter
- ActorIdentity cross-platform contract
- ActionInvocationRequest / ActionInvocationResponse contract
- Action registry with schema validation at boot
- OTEL instrumentation on action invocations
- Fond skill scaffold for Hermes with `fond_invoke_action` entry point

**After this:** The action system works. Nothing a user sees yet.

### Slice 1: "What's in my kitchen?" (pantry exists)

- `pantry.item.create` / `pantry.contents.list` actions
- Category shelf-life defaults + `estimatedExpirationDate` computed at add time
- Pantry onboarding conversation via Hermes skill (category-based, N individual events)
- Confidence scoring on pantry events (ship the field: `confidence: number`, `source: string`)

**After this:** You can tell Fond what you have and it remembers it.

### Slice 2: "What should I cook?" (recipes work)

- `recipe.suggestion.generate` action with freshness-aware ingredient prioritization
- Dietary validation gate (never-violate rules, runs before any suggestion is surfaced)
- Variable intensity (time/effort constraint on recipe generation)
- Recipe selection as a committed event (`recipe.selection.create`)
- "Give me more options" — request additional or replacement suggestions
- Rejection handling with basic direction ("something warm", "something fast")
- `pantry.item.consumed` emitted on recipe selection (high-confidence consumption event)

**After this:** You can ask Fond what to cook and get a useful answer. Daily dogfooding starts here.

### Slice 3: "Keep it honest" (pantry stays accurate)

- Explicit pantry updates via conversation ("I used the chicken", "I bought milk today")
- `pantry.item.update` / `pantry.item.delete` actions
- Basic staleness query (items past estimatedExpirationDate, time since last grocery event)

**After this:** The pantry stays roughly accurate with your explicit help.

### Post-MVP (Phase 2 — growth)

| Capability                                   | Dependency                                  |
| -------------------------------------------- | ------------------------------------------- |
| Conversational inference ("kids ate grapes") | Spike: NER/LLM extraction + event schema    |
| Drift detection and check-in initiation      | Expiration-based staleness query            |
| Post-cook feedback (next-morning prompt)     | Lightweight good/meh/bad                    |
| Re-engagement flow after a break             | Perishable reset, staples preservation      |
| Backdated events                             | Spike: event ordering + reducer idempotency |
| Cook session helper (in-recipe guidance)     | Needs product definition                    |
| Receipt scanning (OCR)                       | Automated pantry input                      |
| Mobile UI (Expo 55)                          | Swipe-card check-ins, visual pantry         |
| Platform parity test suite                   | Required when second platform ships         |
| Presenter layer implementation               | Required when second platform ships         |
| Grocery list generation and export           | Pantry depletion + upcoming recipes         |
| Recipe history and favorites                 | "Cook again" support                        |
| Household sharing                            | Multi-user pantry via Zero sync             |

### Vision (Phase 3 — future)

| Capability                                | Notes                                   |
| ----------------------------------------- | --------------------------------------- |
| Elo ranking system                        | Beli-style comparative ranking, full UI |
| Cuisine path progression                  | Multi-week cooking tracks               |
| On-device model execution                 | Full privacy, no server dependency      |
| Storage optimization advice               | Ripening management, storage location   |
| Professional chef-reviewed recipe quality | Training and QC layer                   |
| Cooking skill assessment and progression  | Track improvement over time             |
| Photo capture of grocery hauls            | Camera-based pantry updates             |
| Store integration (Instacart, etc.)       | Order submission                        |
| Nutritional analysis and health tracking  | Detailed reporting                      |

### Risk mitigation

**Recipe quality** is the make-or-break risk. Founder dogfoods daily — immediate signal on whether suggestions are cohesive and cookable. If quality is too low with tool-based prompting, the approach pivots before anything else ships.

**Pantry accuracy** without conversational inference. MVP relies on explicit updates only. If users don't update their pantry, the product degrades. Check-in mechanism in Phase 2 is the primary mitigation.

**Action architecture** has 8 interface blockers. Define `ActorIdentity` and `ActionName` first — everything else follows.

**Solo founder.** CLI-first eliminates UI work. Hermes skill is the interface. Action architecture is additive — new platforms don't require rewrites. Potential co-founder and incubator team available if traction.

## Functional requirements

### Pantry management

- FR1: User can onboard their pantry through a guided category-based conversation (proteins, produce, staples, condiments) [Slice 1]
- FR2: User can add individual ingredients to their pantry at any time via conversation [Slice 1]
- FR3: User can view the current state of their pantry, including estimated quantities and freshness status [Slice 1]
- FR4: User can explicitly mark an ingredient as used, partially used, or discarded [Slice 3]
- FR5: User can log a grocery trip by listing what they bought, creating new pantry entries [Slice 3]
- FR6: System tracks the provenance and reliability of each pantry change [Slice 1]
- FR7: User can correct pantry state at any time (wrong quantity, item they don't have, item the system doesn't know about) [Slice 3]
- FR8: User can search or filter pantry contents by name, category, or freshness status [Slice 3]

### Freshness intelligence

- FR9: System computes an estimated expiration date for each ingredient at add time based on category shelf-life defaults [Slice 1]
- FR10: System can identify which ingredients are approaching or past their estimated expiration date [Slice 1]
- FR11: Recipe generation prioritizes ingredients closest to expiration when selecting what to suggest [Slice 2]

### Recipe generation

- FR12: User can request recipe suggestions based on current pantry contents and a time/effort constraint [Slice 2]
- FR13: System generates 2-3 recipe options per request, varying cuisine theme daily by default unless user requests otherwise [Slice 2]
- FR14: User can request additional or replacement recipe suggestions at any point [Slice 2]
- FR15: User can provide directional feedback when rejecting suggestions ("something warm", "not chicken", "surprise me") and receive regenerated options [Slice 2]
- FR16: User can select a recipe to cook for a given meal, which is recorded as a committed event [Slice 2]
- FR17: User can cancel a recipe selection before cooking and revert associated pantry consumption events [Slice 2]
- FR18: When a recipe is selected, the system emits consumption events for the ingredients used with high confidence [Slice 2]
- FR19: User can specify dietary goals (calorie targets, macros) that constrain recipe generation [Slice 2]
- FR20: User can view a complete recipe including ingredients, quantities, steps, and estimated time [Slice 2]
- FR21: User can view their recipe history (what they've cooked previously) [Slice 2]
- FR22: System validates recipe coherence (compatible flavors, logical steps, realistic timing) before surfacing suggestions to the user [Slice 2]
- FR23: Recipe generation excludes pantry items below a configurable confidence threshold [Slice 2]
- FR24: System can generate recipes from pantry staples only when perishable inventory is empty or unknown [Slice 2]

### Dietary safety

- FR25: System enforces dietary restrictions (allergies, intolerances, hard rules like dairy-free) as never-violate constraints, validating every recipe suggestion against the active cooking context profile before surfacing it to the user [Slice 2]
- FR26: User can define, update, and remove dietary restrictions at the household and individual member level [Slice 1]
- FR27: User can specify ingredient preferences (likes and dislikes) that influence but do not hard-constrain recipe generation [Slice 2]

### Household configuration

- FR28: User can create a household profile with number of members, general dietary defaults, and cooking preferences [Slice 1]
- FR29: Individual household members can have personal overrides (e.g., spice preference, personal restrictions) that differ from household defaults [Slice 1]
- FR30: User can switch cooking context between "household" (default, merged restrictions) and "solo" (personal profile only) per session [Slice 2]

### Conversational interaction

- FR31: User can interact with Fond through natural language via a Hermes skill [Slice 0]
- FR32: The Fond skill translates natural language into action invocations using a single `fond_invoke_action` tool entry point [Slice 0]
- FR33: The skill discovers available actions from the action registry, including input schemas and grounded examples [Slice 0]
- FR34: Errors from action invocations are returned to the user as clear, actionable messages [Slice 0]
- FR35: System loads session context (recent recipes, current pantry snapshot, household profile) at skill session start [Slice 1]

### Action platform

- FR36: Every product capability is expressed as a named action following the `{domain}.{entity}.{verb}` convention [Slice 0]
- FR37: All actions validate their name against a controlled verb vocabulary at registration time [Slice 0]
- FR38: All actions register with typed input/output schemas that are validated at boot [Slice 0]
- FR39: Action invocations produce identical business outcomes regardless of which platform initiated them [Slice 0]
- FR40: Every action invocation resolves an ActorIdentity (user or agent) before execution [Slice 0]
- FR41: System supports batch action invocation for operations that create or modify multiple items in a single request [Slice 1]

### Observability

- FR42: Every action invocation produces an OTEL trace span with action name, input parameters, actor, and result [Slice 0]
- FR43: Founder can inspect recipe generation traces to diagnose suggestion quality issues [Slice 2]
- FR44: Founder can query pantry accuracy trends via confidence score distributions over time [Slice 3]

## Non-functional requirements

### Performance

- NFR1: Recipe generation (pantry query → freshness check → LLM generation → dietary validation → response) completes within 15 seconds end-to-end for a pantry of up to 50 items
- NFR2: Pantry state queries (list, search, filter) return within 500ms
- NFR3: Action invocation overhead (routing, actor resolution, OTEL span creation) adds no more than 100ms to any action
- NFR4: Batch action invocation (onboarding 20+ items) completes within 5 seconds
- NFR5: Hermes skill round-trip (user message → action invocation → formatted response) feels conversational — total latency under 20 seconds including LLM inference

### Security and privacy

- NFR6: All pantry, dietary, and household data is encrypted at rest and in transit
- NFR7: No pantry, dietary, or household data is shared with third parties or used for advertising
- NFR8: Recipe generation prompts sent to the LLM do not include personally identifiable information (household member names, addresses). Ingredient lists and dietary constraints are sufficient context.
- NFR9: Local session authentication for CLI access — no shared credentials, no remote auth dependency for MVP
- NFR10: Dietary restriction data is treated as safety-critical — any system failure defaults to restricting, not permitting

### Observability

- NFR11: Every action invocation is traced end-to-end with OTEL spans, including nested tool calls within recipe generation
- NFR12: Trace attributes include action name, actor type, confidence scores for pantry items used, and recipe generation parameters
- NFR13: OTEL data is queryable for debugging within 1 minute of the action completing
- NFR14: No OTEL instrumentation is conditional or toggleable — it is always on in all environments
- NFR15: Trace data is retained for a minimum of 30 days for debugging and quality analysis

### Data integrity

- NFR16: Pantry events are append-only and immutable once committed — corrections create new events, they don't modify existing ones
- NFR17: Event replay from the log produces identical pantry state (deterministic projections)
- NFR18: No pantry data is lost on application crash — events are committed to Postgres before acknowledgment
