# Decision records

A steering list of product-shaped decisions that are already made. Most are a no
with a revisit-if. Read the steering list before you propose a new primitive,
surface or storage home. [Architecture](../architecture/index.md) and code
describe how the system works.

## Keep a record short

Agents load these records often. A record has three parts: context, decision,
consequences. It has at most 500 words. A record that needs more is usually two
decisions, or an architecture page.

## When to add a record

The template docs describe the baseline that every project starts with. Do not
write a record for a template default. Write one only for a project's own
departure from the baseline, or for its own no.

Write one after you decide not to build something that the next agent would
otherwise propose again. Also write one before you go through a
[one-way door](../../principles/two-way-doors.md), such as a stored shape change.

1. Copy [`0000-template.md`](./0000-template.md) to the next unused number, with
   a kebab-case slug. Check this index on `main` first.
2. Add the record to the steering list below with a one-line summary of the no.

Do not write a record for each PR, for a layout or UI change, or for a library
pick that the code already shows.

The `check-decisions` target rejects:

- A duplicate number, or a file name that is not `NNNN-kebab-slug.md`
- A status other than the three above, or a status link to a record that does
  not exist or is not later
- A record with no `**Revisit if:**` line
- A record over 500 words
- A record that this index does not list once, or lists in the wrong section

## Changing a decision

Do not edit or delete an accepted record. Write a new record, then change only
the status line of the old one:

| The new record               | Old status                             | Old record in the index |
| ---------------------------- | -------------------------------------- | ----------------------- |
| Replaces the whole decision  | `superseded by [NNNN](./NNNN-slug.md)` | Historical              |
| Changes part of the decision | `amended by [NNNN](./NNNN-slug.md)`    | Steering list           |

A record amended more than once lists each amending record:
`amended by [0007](./0007-a.md), [0012](./0012-b.md)`.

## Steering list

<!-- kickoff: One line for each record that kickoff wrote: the number as a link, then the no in one sentence. -->

- [0001](./0001-allow-shrink-only-ratchets.md): a repository may keep a shrink-only ratchet baseline for a rule it adopts. No other baseline of old violations.
- [0002](./0002-merge-most-prs-with-no-human.md): 80% of PRs merge with no human. No person reviews a change outside the hard core unless a deterministic check finds a weaker journey or budget.
- [0004](./0004-no-design-canvas-tool-for-proposals.md): no design canvas tool, such as Pencil or Paper. Design proposals render in the app, on the real design system.
- [0005](./0005-the-owner-signs-off-what-cannot-be-paid-back.md): the owner signs off a major change, a contract break, a credential, auth, access, identity and a migration that can lose data. Other changes merge on proof, and the owner pays a problem back.
- [0006](./0006-no-cap-on-the-blocking-checks.md): no cap on the blocking checks, no not-doing list and no monthly target for checks. A check stays only when it stops a real mistake, and in a session a rule changes on the owner's word.

- [0007](./0007-separate-effect-ui-hosts.md): separate Effect UI web and native hosts share domain logic and durable sync; no universal React view tree.

- [0008](./0008-shared-effect-application-and-manual-upgrades.md): one scoped Effect application supplies separate hosts; generated projects own their files and teams apply upgrades manually.

- [0009](./0009-observe-prose-checks.md): observe sentence length, rejected terms and temporal phrasing until reports show real mistakes.

- [0011](./0011-verified-workflows-with-lemmascript.md): use LemmaScript only on pure `*.machine.ts` workflow kernels across two separate workflow systems (factory and application); no redundant state specs or trivial CRUD proofs.

- [0012](./0012-sqlite-and-better-auth-starter.md): drop PGlite from the starter and default to SQLite with BetterAuth baked into `packages/identity`; keep `repo/` private for future Postgres upgrades.

- [0013](./0013-effectcn-adapter-design-system.md): build a curated `effectcn` core design system on official Effect `4.2.0` behind shared web and native adapters; restrict kit imports to `packages/design-system` and enforce adapter parity.

- [0014](./0014-project-owned-identity-and-opt-in-addons.md): keep the `clutch` CLI as credited tooling while generated projects own their own branch and ticket identity with no upstream sync; defer optional SaaS vendors to an opt-in `addons/` catalog.

- [0015](./0015-pure-effect-sql-and-stream-sync.md): drop Drizzle ORM and the custom IndexedDB/op-sqlite storage stack; standardize on native `effect/sql`, `SqliteMigrator`, and a slim reactive store backed by Effect `KeyValueStore` warm cache and `effect/rpc` live streams.

- [0016](./0016-ci-checks-run-on-github-actions.md): no CI check on local runners but agent review and the promoter's reruns; GitHub Actions runs `validate` on each PR and every check on `main`.

## Historical

- [0010](./0010-ci-runs-on-local-runners.md): no GitHub Actions execution; local-ci ran PR and main checks. Record 0016 supersedes it: Actions runs the checks, and local CI the agent review.

- [0003](./0003-a-pure-clutch-sync-takes-owner-findings-as-approved-upstream.md): a pure Clutch sync's owner findings held no PR. Record 0005 supersedes it, and no model finding holds a merge.
