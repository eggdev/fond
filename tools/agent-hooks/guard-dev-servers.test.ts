import { expect, test } from 'bun:test';

import * as GuardDevServers from '@tools/agent-hooks/guard-dev-servers';
import type { Payload } from '@tools/agent-hooks/payload';
import * as SimulatorTools from '@tools/agent-hooks/simulator-tools';

/** The lines in `lines` that `directStart` does not sort into `kind`. */
const missed = (lines: string[], kind: string) =>
  lines.filter((line) => GuardDevServers.directStart(line)?.kind !== kind);

/** The decision and reason that the hook gives a payload, or null when it lets the call run. */
function answer(payload: Payload, agent: 'claude' | 'codex' = 'claude') {
  const outcome = GuardDevServers.guardDevServers(payload, { agent, root: '/repo' });
  expect(outcome.exitCode).toBe(0);
  return outcome.stdout ? JSON.parse(outcome.stdout).hookSpecificOutput : null;
}

test('a command that starts a dev server directly is named', () => {
  const blocked = [
    'vite',
    'cd apps/web && bunx vite --port 3000',
    'bun x vite dev',
    'npx vite preview',
    './node_modules/.bin/vite',
    'bun --watch src/main.ts',
    'bun run --hot src/main.ts',
    'mise exec -- bun nx run web:dev',
    'nx run-many -t dev',
    'bun nx run-many --targets=lint,dev',
    'PORTLESS_PORT=1355 bunx portless run vite',
    'portless api.acme bun src/main.ts',
    'npx expo start',
    'bunx one dev',
  ];
  expect(missed(blocked, 'server')).toEqual([]);
});

test('a command that creates, boots or erases a simulator or emulator is named', () => {
  const blocked = [
    'xcrun simctl boot "iPhone 17"',
    'xcrun simctl create test com.apple.CoreSimulator.SimDeviceType.iPhone-17',
    'xcrun simctl clone booted copy',
    'xcrun simctl erase all',
    'open -a Simulator',
    'open -g -a "Simulator.app"',
    'open /Applications/Xcode.app/Contents/Developer/Applications/Simulator.app',
    'emulator -no-snapshot -avd Pixel_9',
    '$ANDROID_HOME/emulator/emulator @Pixel_9',
    'adb -s emulator-5554 emu kill',
    'avdmanager create avd -n test -k system-images',
    'npx eas-cli simulator',
  ];
  expect(missed(blocked, 'device')).toEqual([]);
});

test('a command that makes a native build is named, through each runner', () => {
  const blocked = [
    'eas build --platform ios',
    'npx -y eas-cli build -p android --local',
    'bunx eas build:dev',
    'eas build:run -p ios',
    'mise exec -- bunx expo run:ios',
    'npx expo run:android --device',
    'bun expo prebuild --clean',
    'pnpm dlx expo prebuild',
    'yarn expo run',
    'npx one run:ios',
    'bunx one prebuild',
    'npx react-native run-ios',
    'cd apps/mobile/ios && xcodebuild -workspace App.xcworkspace -scheme App build',
    'xcrun xcodebuild -scheme App',
    'cd android && ./gradlew assembleRelease',
    'apps/mobile/android/gradlew :app:installDebug',
    '(cd android && ./gradlew bundleRelease)',
  ];
  expect(missed(blocked, 'build')).toEqual([]);
});

test('the dev command, reads and builds that make no device or native app pass', () => {
  const allowed = [
    'mise exec -- bun run dev',
    'bun run dev --check',
    'bun tools/dev.ts',
    'bunx vite build',
    'bun x vitest',
    'grep -rn vite package.json',
    'cat apps/web/vite.config.ts',
    'portless list',
    'bunx portless get api.acme',
    'nx run web:build',
    'mise exec -- bun run validate',
    'mise exec -- bun run native:build',
    'grep -rn xcodebuild docs/',
    'rg "eas build" .agents',
    'xcrun simctl list devices booted',
    'xcrun simctl io booted screenshot shot.png',
    'xcodebuild -list -workspace App.xcworkspace',
    'eas build:list --limit 5',
    'eas update --branch preview',
    'npx @expo/fingerprint fingerprint:generate',
    'adb devices',
    './gradlew tasks',
    'one build',
  ];
  expect(allowed.filter((line) => GuardDevServers.directStart(line) !== null)).toEqual([]);
});

test('both tools get a deny that names the fix for each kind', () => {
  for (const agent of ['claude', 'codex'] as const) {
    const fixFor = (command: string) =>
      answer({ tool_name: 'Bash', tool_input: { command } }, agent);
    expect(fixFor('bunx vite').permissionDecision).toBe('deny');
    expect(fixFor('bunx vite').permissionDecisionReason).toContain('mise exec -- bun run dev');
    expect(fixFor('eas build').permissionDecisionReason).toContain(
      'It makes a build only when no build of the native fingerprint exists.',
    );
    expect(fixFor('xcrun simctl boot x').permissionDecisionReason).toContain('`device_open`');
    expect(fixFor('xcrun simctl boot x').permissionDecisionReason).toContain('#the-device-pool');
    expect(fixFor('mise exec -- bun run dev')).toBeNull();
  }
});

test('a Simulator tool build is denied, and a control call that names a device is denied', () => {
  expect(
    answer({
      tool_name: SimulatorTools.simulatorTools.build,
      tool_input: { action: 'build', scheme: 'App' },
    }).permissionDecisionReason,
  ).toContain(
    'Run `mise exec -- bun run native:build` instead. It makes a build only when no build of the native fingerprint exists.',
  );
  expect(
    answer({
      tool_name: SimulatorTools.simulatorTools.build,
      tool_input: { action: 'build_status' },
    }),
  ).toBeNull();
  for (const pick of [{ device: 'iPhone 17 Pro' }, { udid: 'ABC-123' }]) {
    expect(
      answer({
        tool_name: SimulatorTools.simulatorTools.control,
        tool_input: { action: 'attach', ...pick },
      }).permissionDecisionReason,
    ).toContain("Open a device of the shared pool with T3 Code's `device_open` instead. See");
  }
  for (const action of ['attach', 'launch', 'screenshot', 'tap']) {
    expect(
      answer({ tool_name: SimulatorTools.simulatorTools.control, tool_input: { action } }),
    ).toBeNull();
  }
});

/** The hint that the hook gives a shell line, or null. It never sets a decision. */
function hint(command: string) {
  const outcome = GuardDevServers.guardDevServers(
    { tool_input: { command } },
    { agent: 'claude', root: '/repo' },
  );
  expect(outcome.exitCode).toBe(0);
  if (!outcome.stdout) {
    return null;
  }
  const output = JSON.parse(outcome.stdout);
  expect(output.hookSpecificOutput.permissionDecision).toBeUndefined();
  expect(output.systemMessage).toBe(output.hookSpecificOutput.additionalContext);
  return output.systemMessage as string;
}

test('a raw gh call that a pr command replaces runs, with a hint that names the command', () => {
  expect(hint('mise exec -- gh pr checks 72')).toContain('bun run pr status <number>');
  expect(hint('gh run view 123 --log-failed | tail')).toContain('bun run pr failures <number>');
  expect(hint('gh run view 123 --json conclusion')).toBeNull();
  expect(hint('gh pr view 72 --json state')).toBeNull();
  expect(hint('mise exec -- bun run pr status 72')).toBeNull();
  expect(hint('cd /repo && GH_TOKEN=x gh pr checks 72')).toContain('bun run pr status');
  expect(hint(`echo "use gh pr checks 72 later"`)).toBeNull();
  expect(hint("grep -n 'gh pr merge' docs/a.md")).toBeNull();
});

test('a direct merge of a pull request is refused, so every merge passes the gates of pr merge', () => {
  const merges = [
    'gh pr merge 72 --merge',
    'mise exec -- gh pr merge 72 --admin --merge',
    'GH_TOKEN=x gh stack merge 68 --merge --yes',
    'cd /repo && gh api --method PUT repos/eggdev/clutch/pulls/411/merge',
    'gh api -X PUT repos/eggdev/clutch/pulls/411/merge -f merge_method=merge',
    'curl --request PUT https://api.github.com/repos/eggdev/clutch/pulls/411/merge',
    'gh api graphql -f query=\'mutation { mergePullRequest(input: {pullRequestId: "x"}) { clientMutationId } }\'',
    'gh api graphql -f query=\'mutation { enablePullRequestAutoMerge(input: {pullRequestId: "x"}) { clientMutationId } }\'',
  ];
  expect(missed(merges, 'merge')).toEqual([]);
  for (const line of merges) {
    const decided = answer({ tool_input: { command: line } });
    expect(decided.permissionDecision).toBe('deny');
    expect(decided.permissionDecisionReason).toContain('mise exec -- bun run pr merge <number>');
    expect(decided.permissionDecisionReason).toContain('no screens of a visible change');
  }
  // Reads, the pr command itself and quoted text run.
  for (const line of [
    'gh pr view 72 --json mergeCommit',
    'mise exec -- bun run pr merge 72',
    "grep -n 'gh pr merge' docs/a.md",
    'gh api repos/eggdev/clutch/pulls/411/files',
    // A read of whether the PR merged, and a read of a PR through GraphQL.
    'gh api repos/eggdev/clutch/pulls/411/merge',
    'curl https://api.github.com/repos/eggdev/clutch/pulls/411/merge',
    'gh api graphql -f query=\'query { repository(owner: "eggdev", name: "clutch") { id } }\'',
  ]) {
    expect(GuardDevServers.directStart(line)).toBeNull();
  }
});
