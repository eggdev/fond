# Environment variables

Effect `Config` defines each environment variable. It is the source for the
types and for the runtime check. Each package reads its own variables in
`config/`. An app reads its runtime variables in its composition root.

## Rules

- **Fail fast.** Startup checks the environment against the schema. A missing
  or bad required value stops startup. See
  [fail loudly in the right module](../../principles/fail-loudly.md).
- **Say where to get the value.** The error message names the variable and
  where to get its value.
- **One change for a new variable.** Update the example env file, the schema
  and the deploy workflow in the same change.
- **Fall back only for optional metadata.** When a value is optional metadata,
  such as a release name or a sample rate, startup ignores a bad value and logs
  a warning. Any other bad value stops startup.
- **Secrets stay secret.** Put a secret in the deploy secret store, never in a
  plain variable or in the example env file.

## Example

```ts
// packages/mail/config/keys.ts
export const mailConfig = Config.all({
  apiKey: Config.Redacted('MAIL_API_KEY'),
  from: Config.String('MAIL_FROM').pipe(Config.withDefault('hello@example.com')),
});
```

A Layer reads the `Config` when it builds. A missing `MAIL_API_KEY` stops
startup with an error that names the variable.

## Add a variable

1. Add it to the `config/` of the package that reads it.
2. Add it to the example env file with a safe local value.
3. Add it to the deploy workflow as a variable or a secret.
4. Add its secret name to [operator accounts](../operations/operator-accounts.md)
   when a vendor issues it.
5. Add a row to the table below.

## Variables

| Name                  | Required | Secret | Purpose                                                                 |
| --------------------- | -------- | ------ | ----------------------------------------------------------------------- |
| `APP_ENV`             | Local    | No     | `development` or `production`. The default is production                |
| `APP_ACCESS`          | No       | No     | `public` runs the API with no sign-in. See below                        |
| `DATABASE_PATH`       | No       | No     | SQLite database file path. The default is `.data/app.sqlite`            |
| `BETTER_AUTH_SECRET`  | No       | Yes    | Signing secret for BetterAuth cookies (auto-generated beside SQLite)    |
| `BETTER_AUTH_URL`     | No       | No     | Public origin for BetterAuth callbacks and cookies                      |
| `PORT`                | No       | No     | The API port. The default is 4000                                       |
| `DEV_USER_ID`         | No       | No     | The development actor's user ID                                         |
| `DEV_ORGANIZATION_ID` | No       | No     | The development actor's organization ID                                 |
| `SYNC_ORIGINS`        | Deployed | No     | Origins that may open the sync socket, comma-separated                  |
| `DEV_TAILNET_HOST`    | Dev only | No     | Exact node hostname set by dev for trusted HTTPS origins and Vite hosts |
| `SYNC_LOG_KEEP_DAYS`  | No       | No     | Days of sync events to keep. Without it, the log keeps all              |

<!-- kickoff: One row for each other variable that exists at kickoff. -->

## Production

The API runs as production unless `APP_ENV=development`. A deploy that leaves
`APP_ENV` unset, or misspells its name, still runs as production. Production
runs on SQLite (`DATABASE_PATH`, default `.data/app.sqlite`) with BetterAuth
as `ActorsLive`, and never trusts development actor headers. See
[request context](../architecture/request-context.md#sources). An unknown
`APP_ENV` value stops startup too.

A product with no sign-in sets `APP_ACCESS=public` instead of writing a Live
Layer. Every request is then an anonymous visitor, and each tenant-scoped sync
load and command refuses it. Only the exact value `public` selects it, and an
unknown value stops startup. The production proof reads the same variable, so
set it in the deploy environment. The API reports its mode in `GET /health`,
and the proof in public mode fails unless the deployment reports `public`. See
[public mode](../architecture/request-context.md#public-mode).

The API's `dev` target in `apps/api/package.json` sets `APP_ENV=development`,
so `bun run dev` and the journeys run as development. A test of the API
provides its own Layers and reads no `APP_ENV`.
