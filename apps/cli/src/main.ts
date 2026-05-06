#!/usr/bin/env bun

import { runFondCli } from "@/cli";

void runFondCli({
  argv: Bun.argv.slice(2),
  env: Bun.env,
  fetch: (request) => fetch(request),
  stderr: (line) => console.error(line),
  stdout: (line) => console.log(line),
}).then((exitCode) => {
  process.exit(exitCode);
});
