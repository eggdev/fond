#!/usr/bin/env bun
import * as Build from '@/build';
import * as Commands from '@/commands';
import * as Format from '@/format';

const args = process.argv.slice(2);
const [name = '', ...rest] = args;

async function run(command: string, commandArgs: string[]) {
  const entry = Commands.commands[command];
  if (!entry) {
    throw new Error(`Unknown command: ${command}`);
  }
  if (entry.clone && !(await Format.inClone())) {
    console.error(
      `clutch ${command} runs from a Clutch clone. Run it with \`bun <clutch clone>/apps/cli/src/main.ts ${command}\`.`,
    );
    return 1;
  }
  return entry.run(commandArgs, process.cwd());
}

if (name === '--version') {
  console.log(await Build.clutchVersion());
  process.exit(0);
}
if (Object.hasOwn(Commands.commands, name)) {
  if (rest.includes('--help')) {
    console.log(Commands.usage([name]));
    process.exit(0);
  }
  process.exit(await run(name, rest));
}
if (args.includes('--help')) {
  console.log(Commands.usage());
  process.exit(0);
}
if (name && !name.startsWith('-')) {
  console.error(`Unknown command: ${name}\n\n${Commands.usage()}`);
  process.exit(1);
}
process.exit(await run('install', args));
