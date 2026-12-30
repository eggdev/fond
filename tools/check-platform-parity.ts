import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as CheckBase from '@tools/check-base';
import { checkFeatureDiffParity } from '@tools/platform-parity-diff';
import type { FeatureDiffParityOptions } from '@tools/platform-parity-diff';

/**
 * Keeps web and native product surfaces aligned across Fond:
 *
 * - App manifests (`apps/web/package.json` and `apps/native/package.json`)
 *   depend on the exact same set of `@features/*` packages.
 * - Every feature directory with a `web/` or `native/` folder ships both
 *   `web/` and `native/` with at least one source file.
 * - Every non-system package `packages/<pkg>/ui/{web,native}` ships matching
 *   top-level UI modules and component folders on both platforms.
 * - Retiring a design proposal (`status: current`) that touches
 *   `features/<name>/web/` also touches `features/<name>/native/`, and vice versa.
 * - Never ship web-only feature PRs or new web feature modules without native
 *   changes in the same diff.
 */

function runGit(root: string, ...args: ReadonlyArray<string>): string | null {
  const run = Bun.spawnSync(['git', '-C', root, ...args]);
  return run.exitCode === 0 ? run.stdout.toString().trim() : null;
}

function listDirs(dir: string): ReadonlyArray<string> {
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .toSorted();
}

function isProductTsFile(name: string): boolean {
  return (
    name.endsWith('.ts') &&
    !name.endsWith('.test.ts') &&
    !name.endsWith('.d.ts') &&
    !name.startsWith('.')
  );
}

function hasNonTestTs(dir: string): boolean {
  if (!existsSync(dir)) {
    return false;
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && hasNonTestTs(full)) {
      return true;
    }
    if (entry.isFile() && isProductTsFile(entry.name)) {
      return true;
    }
  }
  return false;
}

function readFeatureDeps(manifestPath: string): ReadonlySet<string> {
  if (!existsSync(manifestPath)) {
    return new Set();
  }
  const parsed: unknown = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  const record =
    parsed !== null && typeof parsed === 'object'
      ? (parsed as globalThis.Record<string, unknown>)
      : {};
  const deps =
    record['dependencies'] && typeof record['dependencies'] === 'object'
      ? (record['dependencies'] as globalThis.Record<string, unknown>)
      : {};
  const devDeps =
    record['devDependencies'] && typeof record['devDependencies'] === 'object'
      ? (record['devDependencies'] as globalThis.Record<string, unknown>)
      : {};
  const keys = new Set<string>();
  for (const name of [...Object.keys(deps), ...Object.keys(devDeps)]) {
    if (name.startsWith('@features/')) {
      keys.add(name);
    }
  }
  return keys;
}

function checkAppFeatures(root: string): string[] {
  const webPath = path.join(root, 'apps/web/package.json');
  const nativePath = path.join(root, 'apps/native/package.json');
  if (!existsSync(webPath) || !existsSync(nativePath)) {
    return [];
  }
  const webDeps = readFeatureDeps(webPath);
  const nativeDeps = readFeatureDeps(nativePath);
  const issues: string[] = [];
  for (const name of [...webDeps].toSorted()) {
    if (!nativeDeps.has(name)) {
      issues.push(
        `apps/web/package.json includes ${name}, but apps/native/package.json does not. Ship ${name} on native too.`,
      );
    }
  }
  for (const name of [...nativeDeps].toSorted()) {
    if (!webDeps.has(name)) {
      issues.push(
        `apps/native/package.json includes ${name}, but apps/web/package.json does not. Ship ${name} on web too.`,
      );
    }
  }
  return issues;
}

function checkFeatureSurfaces(root: string): string[] {
  const issues: string[] = [];
  for (const feature of listDirs(path.join(root, 'features'))) {
    const featureDir = path.join(root, 'features', feature);
    const hasWebDir = existsSync(path.join(featureDir, 'web'));
    const hasNativeDir = existsSync(path.join(featureDir, 'native'));
    if (!hasWebDir && !hasNativeDir) {
      continue;
    }
    if (!hasNonTestTs(path.join(featureDir, 'web'))) {
      issues.push(
        `features/${feature}/ has native code without a web/ module. Add features/${feature}/web/.`,
      );
    }
    if (!hasNonTestTs(path.join(featureDir, 'native'))) {
      issues.push(
        `features/${feature}/ has web code without a native/ module. Add features/${feature}/native/.`,
      );
    }
  }
  return issues;
}

function topLevelUiEntries(dir: string): ReadonlySet<string> {
  if (!existsSync(dir)) {
    return new Set();
  }
  const entries = new Set<string>();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    if (entry.isDirectory() && hasNonTestTs(path.join(dir, entry.name))) {
      entries.add(`${entry.name}/`);
    } else if (entry.isFile() && isProductTsFile(entry.name)) {
      entries.add(entry.name);
    }
  }
  return entries;
}

function checkPackageUiParity(root: string): string[] {
  const issues: string[] = [];
  for (const pkg of listDirs(path.join(root, 'packages'))) {
    if (pkg === 'design-system') {
      continue;
    }
    const uiDir = path.join(root, 'packages', pkg, 'ui');
    if (!existsSync(uiDir)) {
      continue;
    }
    const webDir = path.join(uiDir, 'web');
    const nativeDir = path.join(uiDir, 'native');
    if (!existsSync(webDir) && !existsSync(nativeDir)) {
      continue;
    }
    const webEntries = topLevelUiEntries(webDir);
    const nativeEntries = topLevelUiEntries(nativeDir);
    for (const entry of [...webEntries].toSorted()) {
      if (!nativeEntries.has(entry)) {
        issues.push(
          `packages/${pkg}/ui/web/${entry} has no native counterpart under packages/${pkg}/ui/native/.`,
        );
      }
    }
    for (const entry of [...nativeEntries].toSorted()) {
      if (!webEntries.has(entry)) {
        issues.push(
          `packages/${pkg}/ui/native/${entry} has no web counterpart under packages/${pkg}/ui/web/.`,
        );
      }
    }
  }
  return issues;
}

function gitBaseRef(root: string): string | null {
  if (!existsSync(path.join(root, '.git'))) {
    return null;
  }
  const base = CheckBase.findBase(root, process.env['CHECK_BASE']);
  if (base) {
    return base;
  }
  return runGit(root, 'rev-parse', '--verify', '--quiet', 'HEAD^{commit}') ? 'HEAD' : null;
}

function readFileAtRef(root: string, ref: string, relPath: string): string | null {
  const run = Bun.spawnSync(['git', '-C', root, 'show', `${ref}:${relPath}`]);
  return run.exitCode === 0 ? run.stdout.toString() : null;
}

function gitChangedFiles(root: string): ReadonlyArray<string> {
  if (!existsSync(path.join(root, '.git'))) {
    return [];
  }
  const base = CheckBase.findBase(root, process.env['CHECK_BASE']);
  if (base) {
    return (CheckBase.changedFiles(root, base) ?? []).toSorted();
  }
  const lines = (...args: ReadonlyArray<string>) =>
    (runGit(root, ...args) ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  return [
    ...new Set([
      ...lines('diff', '--name-only', 'HEAD'),
      ...lines('diff', '--name-only', '--cached'),
      ...lines('ls-files', '--others', '--exclude-standard'),
    ]),
  ].toSorted();
}

function parseProposalMeta(content: string): {
  readonly status?: string | undefined;
  readonly screen?: string | undefined;
} {
  if (!content.startsWith('---')) {
    return {};
  }
  const end = content.indexOf('\n---', 3);
  if (end === -1) {
    return {};
  }
  const header = content.slice(content.indexOf('\n') + 1, end);
  let status: string | undefined;
  let screen: string | undefined;
  for (const line of header.split('\n')) {
    const match = /^(status|screen):\s*(.+)$/u.exec(line.trim());
    if (!match?.[1] || !match[2]) {
      continue;
    }
    const val = match[2].trim().replaceAll(/^["']|["']$/gu, '');
    if (match[1] === 'status') {
      status = val;
    } else {
      screen = val;
    }
  }
  return { status, screen };
}

function referencedProposalFeatures(
  root: string,
  relPath: string,
  screen?: string,
): ReadonlyArray<string> {
  const features = new Set<string>();
  const screenMatch = screen ? /^features\/([^/]+)\/(?:web|native)\//u.exec(screen) : null;
  if (screenMatch?.[1]) {
    features.add(screenMatch[1]);
  }
  const fullPath = path.join(root, relPath);
  if (existsSync(fullPath)) {
    const raw = readFileSync(fullPath, 'utf-8');
    for (const hit of raw.matchAll(/features\/([^/\s)]+)\/(?:web|native)\//gu)) {
      if (hit[1]) {
        features.add(hit[1]);
      }
    }
  }
  return [...features].toSorted();
}

function checkRetiredProposalParity(
  root: string,
  changedFiles: ReadonlyArray<string>,
  baseRef: string | null,
): string[] {
  const retired: { readonly file: string; readonly features: ReadonlyArray<string> }[] = [];
  for (const file of changedFiles) {
    if (!/^docs\/design\/proposals\/[^/]+\.md$/u.test(file)) {
      continue;
    }
    const full = path.join(root, file);
    if (!existsSync(full)) {
      continue;
    }
    const meta = parseProposalMeta(readFileSync(full, 'utf-8'));
    if (meta.status !== 'current') {
      continue;
    }
    const baseContent = baseRef ? readFileAtRef(root, baseRef, file) : null;
    if (baseContent !== null && parseProposalMeta(baseContent).status === 'current') {
      continue;
    }
    retired.push({ file, features: referencedProposalFeatures(root, file, meta.screen) });
  }
  if (retired.length === 0) {
    return [];
  }
  const webFeatures = new Set<string>();
  const nativeFeatures = new Set<string>();
  for (const file of changedFiles) {
    const webMatch = /^features\/([^/]+)\/web\//u.exec(file);
    if (webMatch?.[1]) {
      webFeatures.add(webMatch[1]);
    }
    const nativeMatch = /^features\/([^/]+)\/native\//u.exec(file);
    if (nativeMatch?.[1]) {
      nativeFeatures.add(nativeMatch[1]);
    }
  }
  const issues: string[] = [];
  for (const proposal of retired) {
    const targets =
      proposal.features.length > 0
        ? proposal.features
        : [...new Set([...webFeatures, ...nativeFeatures])].toSorted();
    for (const feature of targets) {
      if (!webFeatures.has(feature)) {
        issues.push(
          `${proposal.file} transitioned to status: current, but features/${feature}/web/ has no implementation changes in this diff.`,
        );
      }
      if (!nativeFeatures.has(feature)) {
        issues.push(
          `${proposal.file} transitioned to status: current, but features/${feature}/native/ has no implementation changes in this diff.`,
        );
      }
    }
  }
  return issues;
}

/** Verifies web/native parity across app dependencies, features, shared UI packages, retired UI proposals, and feature PR diffs. */
export function checkPlatformParity(
  root: string,
  changedFiles: ReadonlyArray<string> = gitChangedFiles(root),
  baseRef?: string | null,
  diffOptions?: FeatureDiffParityOptions,
): ReadonlyArray<string> {
  const resolvedBase = baseRef === undefined ? gitBaseRef(root) : baseRef;
  return [
    ...checkAppFeatures(root),
    ...checkFeatureSurfaces(root),
    ...checkPackageUiParity(root),
    ...checkRetiredProposalParity(root, changedFiles, resolvedBase),
    ...checkFeatureDiffParity(root, changedFiles, {
      ...diffOptions,
      baseRef: diffOptions?.baseRef === undefined ? resolvedBase : diffOptions.baseRef,
    }),
  ];
}

if (import.meta.main) {
  const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
  const prTitle = process.env['PR_TITLE'];
  const headRef = process.env['GITHUB_HEAD_REF'];
  const problems = checkPlatformParity(root, undefined, undefined, {
    ...(prTitle ? { prTitle } : {}),
    ...(headRef ? { branch: headRef } : {}),
  });
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}
