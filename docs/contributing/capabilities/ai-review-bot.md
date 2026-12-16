# AI review bot configured in repo

An AI review bot is an agent that reviews each pull request against the review rules of the repository.

## Why

Rank 18 of the researched practices. About three in five of the leading repositories use it (59%). Agents open more pull requests than people can read line by line. An agent review applies the written rules to each one, and a person reads the findings.

## Detection

`clutch doctor` recognizes external AI review integrations: Cursor Bugbot
(`.cursor/BUGBOT.md`), CodeRabbit (`.coderabbit.yaml`), or Claude Code Action
(`anthropics/claude-code-action`) paired with remote bot review activity under
`--remote`. See the `ai_review_bot` entry in [the registry](./registry.yaml).

## Adopt

1. Write the review rules in one page. This repository uses [review](../review.md).
2. Configure an external review bot or workflow (Bugbot, CodeRabbit, or `claude-code-action`).
3. Confirm a real run on a pull request.
4. Set `ai_review_bot` to `adopted` in `clutch.yaml`.

## Waive

Set `ai_review_bot` to `waived` in `clutch.yaml` with a reason. A waiver fits when pre-CI session review replaces a CI bot or a person reviews each PR.
