# Git Workflow

Harness uses Conventional Commits and Lefthook from the start so generated
applications have consistent history, release notes, and branch names.

## Branches

Permanent branches are:

- `main`
- `master`
- `trunk`
- `develop`

Work branches use:

```text
<type>/<short-description>
```

Examples:

```text
feat/action-registry
fix/api-problem-response
docs/local-development
```

Allowed branch types are:

- `build`
- `chore`
- `ci`
- `docs`
- `feat`
- `fix`
- `hotfix`
- `perf`
- `refactor`
- `release`
- `revert`
- `style`
- `test`

## Commits

Commit messages follow Conventional Commits:

```text
feat(runtime): add action registry
fix(api): map auth failures to problem responses
docs(dev): explain portless workflow
```

The `commit-msg` hook runs `commitlint`.

## Hooks

Install hooks after cloning:

```sh
bun install
```

If hooks need to be repaired:

```sh
bun run hooks:install
```

Lefthook currently runs:

- `pre-commit`: `bun run lint`
- `commit-msg`: `bun run commitlint --edit <message-file>`
- `pre-push`: `bun run enforce:branch` and `bun run check`

## Changelog

Generate or update `CHANGELOG.md` from Conventional Commits:

```sh
bun run changelog
```
