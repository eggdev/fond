---
title: "PRFAQ Distillate: Fond"
type: llm-distillate
source: "prfaq-fond.md"
created: "2026-04-28"
purpose: "Token-efficient context for downstream PRD creation"
---

## Product identity

- Fond is a kitchen companion that tracks pantry contents, models ingredient freshness, and generates recipes timed to use ingredients at their peak
- Core promise: "Your kitchen tells you what to cook, not the other way around"
- Headline: "Fond Turns Everything You Buy Into Something Worth Cooking"
- Concept type: consumer product (mobile/web app, CLI-first MVP)
- Founder is the primary customer; building for himself first

## Customer and problem

- Primary persona: disorganized busy parent who wants to cook better, eat healthier, and lose weight but can't maintain planning systems
- The pain: buying groceries with ambition, then defaulting to the same three dinners as food rots in the fridge. $1,500/year in household food waste.
- Existing solutions fail because they require the user to do the planning. The planning is what breaks down.
- Specialty ingredient problem: buy gochujang for one recipe, it sits for six months. No existing app connects that purchase to a cooking journey.

## Key differentiators

- Freshness-timed recipe curation: recipes are suggested based on when ingredients are at their best, not just what's available
- Bidirectional ingredient flywheel: Fond uses up expiring ingredients AND keeps leftover specialty ingredients from ambitious recipes moving through future meals
- Variable intensity: "as much or as little as you want" — 15-minute weeknight save or a new technique to learn, user controls the dial
- Cooking skill progression: over time, Fond builds you a cooking journey (buying ginger and soy sauce regularly → proper stir-fry technique)

## Rejected framings

- "Food waste prevention app" — too narrow, doesn't capture the cooking skill growth and creativity angles
- "Meal planning app" — actively wrong; Fond's differentiator is NOT requiring the user to plan
- "Pantry-to-order automation" — originally the user's framing; reframed as a downstream benefit of recipe curation, not the core product
- "The first kitchen app that..." — dropped; unverifiable claim

## MVP definition (critical for PRD)

- Conversational CLI agent, no UI for v1
- User tells Fond what they bought via conversation
- Fond maintains pantry state (what's in the kitchen, estimated freshness windows)
- Fond generates recipes using available ingredients, prioritizing freshness timing
- Tool-based LLM generation with cooking-informed prompts — no fine-tuning, no RAG, no custom model
- POC already running for a few weeks with positive signal

## What's NOT in MVP

- Receipt scanning (later)
- Swipe-card check-in UI (later — inspired by CoPilot Finance "review transactions" pattern)
- Polished mobile/web UI (later — design pass with AI agents first)
- Cooking skill tracks/progression system (later)
- Grocery list automation and export (later)
- Store integration / order submission (later — Instacart etc.)
- On-device model execution (aspirational — depends on ecosystem)
- Photo capture of grocery hauls (roadmap)
- Storage optimization advice (vision — where to store onions, avocado/banana proximity, etc.)
- Multi-meal household support (consciously deferred — "kids eat what the family eats")

## Technical context

- Fond monorepo exists: Effect-native TypeScript, Bun + NX, Hono API, planned Expo 55 client
- Database: Postgres (Neon) + Drizzle ORM
- Architecture is constitution-based with enforcement gates
- MVP is CLI-first, testing the conversational agent loop before building UI
- Recipe generation: LLM with tool use and cooking-principle prompts; collect usage data before investing in RAG/fine-tuning
- Freshness modeling: start with FDA baseline data per ingredient category, refine over time

## Competitive landscape (April 2026)

- Meal planning apps (Mealime, Plan to Eat): no pantry awareness
- Pantry tracking apps (PantryBud, PantryAI, Grocery AI): reactive expiry alerts, no recipe intelligence
- Recipe apps (Yummly, Whisk): preference-driven suggestions, not freshness/urgency-driven
- CozZo: shut down Dec 2025, orphaned user base with freshness-tracking intent
- Market: meal planning app market ~$2.45B (2025), AI sub-segment growing 28.1% CAGR
- Afresh raised $34M (Apr 2026) validating AI + fresh food + waste reduction space
- Gap confirmed: nobody doing freshness-timed recipe curation

## Moat and defensibility

- No market-level moat; any funded competitor could build this
- Switching cost moat: Fond learns your kitchen, habits, taste, skill level over months of use
- Founder's advantage: building for himself, will dogfood daily, knows immediately when quality drops

## Team and resources

- Solo founder (Clyde), technical
- Potential co-founder: sister (cook, non-technical perspective)
- Incubator team available for future support if traction
- Timeline: milestone-based, not date-based ("when onboarding + recipes + store trip feel frictionless")

## Pricing

- Undefined; instinct is free tier with premium features
- Premium candidates: cooking skill tracks, nutrition analysis, grocery automation
- Needs resolution before public launch

## Open questions for PRD

- What is the concrete data model for freshness windows? (per ingredient category, storage method, household size adjustments)
- What does the conversational onboarding flow look like? (adding pantry, setting dietary goals, calibrating adventure level)
- What is the quality bar for "good enough" recipe generation? How is it measured?
- How does the check-in/review mechanism work in CLI? (before it becomes swipe cards in a UI)
- What data gets collected during MVP usage to inform later RAG/fine-tuning decisions?
- How does Fond handle the gap between "press release product" and "MVP product" in user expectations?

## Verdict summary

- **Forged in steel:** core insight (freshness-timed curation), MVP scope, bidirectional ingredient flywheel, founder-as-customer, variable intensity principle
- **Needs more heat:** freshness data model, recipe quality measurement, pricing, validation path beyond dogfooding
- **Cracks:** pantry accuracy is product-survival risk (unproven beyond POC), no market moat, large gap between vision and MVP
