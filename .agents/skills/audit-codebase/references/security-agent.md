# The daily security pass

A T3 scheduled task runs this pass daily at 12:00 UTC. It keeps the
promises in [SECURITY.md](../../../../SECURITY.md) without a person on call:
acknowledge a report within 3 business days, triage it within 7 days, and fix
a critical bug within 30 days. Run each input command below exactly as
written, then commit and open the pull request with the delivery commands. The
scheduled task allows only these commands.

## Inputs

Read each input. When one fails, for example because the token cannot read
it, say so in [the result](#the-result) and go on.

1. **New private reports.**
   `gh api repos/<REPO>/security-advisories?state=triage`. Each one is a
   vulnerability report that nobody has triaged yet.
2. **Code scanning alerts.** `gh api repos/<REPO>/code-scanning/alerts?state=open`
3. **Dependabot alerts.** `gh api repos/<REPO>/dependabot/alerts?state=open`
4. **Secret scanning alerts.**
   `gh api repos/<REPO>/secret-scanning/alerts?state=open&hide_secret=true`
5. **Open dependency updates.** `gh pr list --label dependencies --state open`
6. **The dependency audit.** `bun tools/audit-prod.ts`
7. **The whole git history.** `gitleaks git --redact`. `.gitleaksignore` holds
   the approved false positives.
8. **The project's logs.** `bun run security-logs`, when `package.json` has
   that script. [The security page](../../../../docs/contributing/security.md#logs)
   names the source. Look for signs of abuse: bursts of failed sign-ins,
   requests that probe for files, and errors that a payload causes.

## Private reports

A private report stays private until the owner publishes it.

- Never write a report's id, title or details in a file, a commit, the pull
  request title or its body. Check the proposed public diff and PR text before pushing; neither may name one.
- For each report, add a triage note directly to the private report description, where only the owner and reporter can read it. Set severity only when none exists. This is the acknowledgement.
- The note says whether you could confirm the report, and how: the file and
  line, or the request that shows it. Rate the severity from the impact and
  the reach, as CVSS does. Then propose a fix in prose, with the files it
  changes. The owner makes the fix in the report's private fork.
- Never publish, close or accept a report, even though the scheduled task's
  token could reach one: only the owner does. The task's only public output is
  its pull request.

## Other findings

- Fix what you can confirm with small edits to files: update a vulnerable
  package, remove a secret from a file and name its rotation in the body, or
  fix the code that an alert names.
- Commit verified fixes on a security branch and open one PR through the normal delivery commands.
- Never copy a secret's value anywhere, even a revoked one.
- An alert that is a false positive goes in the body with the reason. Do not
  dismiss it: the owner does.
- A change to a guardrail file needs the owner's decision. Write it in the
  body as a proposal, not as an edit.

## The result

The task opens one pull request when it has an edit, and skips the run while
a security pull request is still open.

- Its title is a Conventional Commit of 72 characters or fewer.
- Its body names each edit and its reason, each false positive, each proposal
  and each input that you could not read.
- With no edit, it opens no pull request. Its final message in the T3 thread
  gives the same list, for the owner to read.
- Private report triage stays in the private reports; public output must not identify them.
