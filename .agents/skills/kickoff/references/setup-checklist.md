# Setup checklist

Use this page before the product interview, for new and existing projects.
The checklist records scope in one pass. The interview can then stay on users
and journeys. These are scope choices. They are not runtime feature flags.

## Three kinds of setup

- **Capability checklist.** Choices that change the scope of the product.
  Collect them together, before the interview.
- **Automatic defaults.** Template rules and configuration that follow from
  the chosen capabilities and the repository. Apply them, then report what you
  applied. Do not ask the owner to approve each one.
- **Product conversation.** Behavior, business limits and tradeoffs that the
  code and the defaults cannot decide. Ask one question at a time.

A slot is not always a question for the owner. Fill a fact from evidence and
routine setup from a default. Ask only about a decision that is still open.

## Present it

Read the choices already in project intent first. For an existing project,
fill the checklist from the survey and cite a source file for each inferred
answer. Mark an inference as an inference until the owner confirms it. Code
that is missing does not prove that the owner does not want a capability. For
a new project, show the proposals below as proposals.

Show one short checklist, not a series of questions. Use a form with toggles
when the host has one. Otherwise use a Markdown table that the owner can edit
in one reply. Close with: "Accept these choices or list changes. Undecided is
fine."

A choice the owner does not answer stays undecided, unless the owner accepts
the whole checklist. Silence is not acceptance. Kickoff closes only when each
choice that the first feature needs is decided.

## Choices

Kickoff asks these decisions. Each one is a one-way door or decides what the
first feature looks like.

| Choice | Options | New-project proposal |
| --- | --- | --- |
| Intent and users | The core idea, each user group and its goal, who pays | Drafted from the owner's first answer |
| Experience | The reference product and the share that follows it, each primary screen and its job, the voice | Drafted from the owner's first answer |
| App access and authentication | Public, no sign-in / private with sign-in / mixed public and private; with sign-in, name a provider or "recommend one" and the sign-in methods | Undecided |
| Multi-tenancy | Off / personal accounts / organizations / both | Off |
| Storage | One Postgres for all tenants / one for each tenant; the region when data residency matters | One Postgres, in the hosting region |
| Platforms | Web (Effect UI on Vite) / iOS (Effect UI on Expo) / Android / a combination | Web and iOS |
| Hosting | The host of the API and the web app, its price at the owner's scale, and its deploy command and URL | Researched: two or three hosts, one proposed |
| Factory | Keep the stage agents and verified workflows in `factory/` (configure `factory/runners/`) / remove | Keep |

"Public, no sign-in" is a supported choice: the API runs in public mode (see
[request-context.md](../../../../docs/contributing/architecture/request-context.md)).

Every other capability starts off. Name it in the table only when the owner's
brief calls for it, or, in an existing project, when the code already has it, and record it as a "Later, not now" item or a follow-up
issue: MCP server, third-party API and API tokens, billing and metering, AI
features, file uploads, notifications, background jobs, search, product
analytics, feature flags, inbound webhooks. The repository stays private with
no outside contributions, and `sast` stays `auto`, unless the owner says
otherwise. Validation, accessibility, authorization and performance are
quality rules, never optional capabilities. Shared realtime updates and
offline editing are not a row: every client app uses the template's sync
engine. Do not add a sync vendor, an ORM or a data-fetching library.

## Apply automatic defaults

Keep each provider, framework, host and constraint that the brief or the
repository names. See [keep what works](../SKILL.md#rules-of-the-interview).
Do not add a checklist row for each one. In a new project, use the template
default where it fits. Research and ask only when no default fits or a
requirement conflicts with it.

Apply these in the phase that owns the work:

- Keep the validation gate, lint, format, type checks, and the security and
  performance rules. Add checks and test coverage from the journeys.
- Keep the Effect UI host of each chosen platform, as
  [client architecture](../../../../docs/contributing/architecture/client.md#profiles)
  describes. In an existing project, keep a framework and test runners that work, and record
  each departure from the template stack as a decision record.
- In a new project, name the production deploy of the hosting choice in
  `deploy:` of `clutch.yaml`, and add `deploy` to `autoRevert.watch`. PR
  previews belong to the Harness issue. In an existing project, keep the
  deploy pipeline. Ask about staging only when a release requirement needs it.
- Apply the standard API error shape, request context and authorization to the
  chosen surfaces. Fit them to the real access model.
- Derive seed fixtures from the journeys and roles, environment variable
  schemas from the integrations, and the secret inventory from configuration.
  Never put a secret value in a doc.
- Derive delivery verification from the selected platforms: complete-stack
  commands, test accounts, platform launch and old-data fixtures. Fill
  [verification setup](../../../../docs/contributing/setup/verification.md)
  with commands or links to their owning pages and verify the available paths.
- Draft health checks, rollback steps and runbooks from the chosen deploy.
  Keep existing error tracking. Write the integration configuration when the
  provider is settled. When a provider, account or alert recipient is not
  chosen, write it as an open question. Do not invent one.
- When API tokens or webhooks are on, apply their security defaults from the
  question bank. Do not interview the owner about each safeguard.

Automatic setup never chooses a paid service, creates an external account or
publishes a deploy without the owner's approval. Finish the local
configuration, and name the prerequisite that blocks activation. Do not call
an integration working until you have verified it.

## Product questions

Use the journeys to ask about roles and invitations, tenant boundaries,
sensitive data, retention and restore windows, customer exports, support
access, recovery, languages and currencies. Skip a topic that does not apply
or that project intent already answers. Defaults implement these decisions.
They do not make customer promises or accept risks for the owner.

Examples:

- Auth is on with a named provider. Set up its sign-in and the standard
  session handling. Who can invite members is still a product question.
- MCP is off. Skip its transport, its tools and its vendor research.
- The project has a deploy pipeline. Keep it. Do not open a hosting interview
  unless a written requirement conflicts with it.

## Record and use it

Write the reviewed choices under **Setup choices** in
`docs/contributing/project-intent.md`: one row for each choice, with the
selection and any provider or constraint. Provider details live in the owning
architecture page or decision record. The row links to it. The table records
scope. It is not a list of what is built. Keep a kickoff slot for each open
decision, so that a later session can resume. Do not copy the table into the
install manifest.

Check the dependencies between choices before you draft a design:

- Private access needs an access boundary: app sign-in or an existing
  infrastructure gate.
- Public access does not mean auth is off. A public app can have private
  account areas.
- Multi-tenancy needs isolation and a model of who acts and what they can
  reach.
- MCP does not need a separate published REST API.

Ask about a real conflict, one at a time. Never turn another capability on
without asking.

Use the on choices to route the services and harness questions. A chosen
provider needs no second selection interview. Check its facts when you design
the integration. Off is an answer. Do not propose an off capability again.
Open a choice again only when the owner asks, or when a journey conflicts with
it. Name the conflict.

Fit the architecture pages to the chosen scope, including prose outside the
slots:

- Tenancy off removes personal tenants and membership roles from request
  context, authorization and storage. Describe the real owner of the data and
  the access boundary. Access checks stay.
- MCP off means no MCP package, transport or tools.
- For a page that does not apply, replace it with a short scope statement that
  links to the choice. Or delete it and fix each link to it.

Apply the same rule to the user docs, registry entries, seed data and
operations pages. The principles do not change. Tenant isolation applies when
tenant data exists. It does not require tenants in a public app.

In an existing project, the architecture pages describe the current behavior.
A change the owner asks for goes into a decision record and the Reconcile
phase. The checklist alone never permits you to delete a feature, migrate
data or claim that the code matches the new scope. The migration still does
not change behavior without an owner decision.

Before close, decide each undecided choice that the first feature needs. Move
each deferral to "Later, not now". Do not turn a deferral into off. When
kickoff resumes, use the saved answers and ask only what is still open.
