# Local Development

Harness keeps plain port-based dev commands available, but also provides `portless`
for stable named local URLs.

## API

Run the API:

```sh
./bin/nx run @repo/api:dev
```

The named URL is:

```text
https://api.harness.localhost
```

`portless` injects `PORT` into the child process, and the Bun/Hono API reads
`process.env.PORT` during startup.

The root dev commands delegate to Nx targets:

```sh
bun run dev
bun run dev:api
```

## Portless

Use the pinned workspace dependency through Bun when you need direct portless
maintenance commands:

```sh
bunx portless list
bunx portless get api.harness
bunx portless proxy stop
```

First use may prompt for local certificate trust and privileged proxy setup.
That machine-level state is intentionally owned by `portless`, not by Harness
application code. To bypass the proxy for one run, use:

```sh
PORTLESS=0 ./bin/nx run @repo/api:dev
```

If local proxy state gets stale:

```sh
bunx portless clean
```
