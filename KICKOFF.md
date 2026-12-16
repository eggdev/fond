# Kickoff

This repository comes from Clutch. It has the principles, the
checks, the doc structure and a notes example. It does not have a product yet.

Open the project in any agent and run the kickoff skill with the owner:
`$kickoff`, `/kickoff`, or "follow `.agents/skills/kickoff/SKILL.md`". For an
existing project, the installer puts the checkout on the branch
`template/install`. The skill reads the manifest on that branch and continues
from the stage it finds there.

In a repository made from the GitHub template, kickoff first removes Clutch's
own records and the owner's state with `tools/kickoff-strip.ts`.

Kickoff asks only the product decisions: intent, users, access and sign-in,
tenancy, storage, platforms, hosting and the factory. It replaces the notes
example with the first feature, generated and proven by a web journey. The
contract and journey checks treat that replacement as no break while `main`
is still the one commit that the template copy made, so it all goes in the
first pull request.

Each open question is a `<!-- kickoff: … -->` slot in a doc.
`mise exec -- bun tools/check-kickoff-slots.ts --list` lists them. A slot that
is not a product decision becomes a tracker issue at close, and
`--defer <id> <file>` marks it. The slot check accepts a deferred slot while
its issue is open.

Kickoff deletes this file when the first feature's web journey passes.
