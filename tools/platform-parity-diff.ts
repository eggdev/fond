import { existsSync } from 'node:fs';
import path from 'node:path';

/**
 * Hard rule: never ship web-only feature PRs.
 *
 * - Any newly added non-test `.ts` file under `features/<name>/web/` must be
 *   accompanied by non-test `.ts` changes under `features/<name>/native/`.
 * - Any feature change (`feat:` / `feat(...):` commit, `PR_TITLE`, or `feat/`
 *   branch) that modifies non-test `.ts` files under `features/<name>/web/`
 *   must also modify `features/<name>/native/`.
 * - Any feature change that modifies product code under `apps/web/src/`
 *   (excluding dev gallery / worker / server entrypoints) must also modify
 *   `apps/native/` or `features/<name>/native/`.
 */
export type FeatureDiffParityOptions = {
  readonly baseRef?: string | null;
  readonly prTitle?: string;
  readonly branch?: string;
  readonly commitSubjects?: ReadonlyArray<string>;
  readonly addedFiles?: ReadonlyArray<string>;
};

type ClassifiedDiff = {
  readonly webFeatureFiles: ReadonlyMap<string, ReadonlyArray<string>>;
  readonly nativeFeatures: ReadonlySet<string>;
  readonly webAppFiles: ReadonlyArray<string>;
  readonly hasAnyNativeChange: boolean;
};

const featureSubjectPattern = /^feat(?:\([^)]+\))?!?:/u;
const webOnlyAppExclusions =
  /^apps\/web\/src\/(?:gallery(?:[-./]|$)|worker\.ts$|sw\.ts$|server(?:[-./]|$)|entry(?:[-./]|$)|vite)/u;

function runGit(root: string, ...args: ReadonlyArray<string>): string | null {
  const run = Bun.spawnSync(['git', '-C', root, ...args]);
  return run.exitCode === 0 ? run.stdout.toString().trim() : null;
}

function isProductTsPath(relPath: string): boolean {
  const base = path.posix.basename(relPath);
  return (
    base.endsWith('.ts') &&
    !base.endsWith('.test.ts') &&
    !base.endsWith('.d.ts') &&
    !base.startsWith('.')
  );
}

function isFeatureChange(
  root: string,
  baseRef: string | null,
  options?: FeatureDiffParityOptions,
): boolean {
  const title = options?.prTitle ?? process.env['PR_TITLE'] ?? '';
  if (featureSubjectPattern.test(title.trim())) {
    return true;
  }
  const hasGit = existsSync(path.join(root, '.git'));
  const branch =
    options?.branch ??
    process.env['GITHUB_HEAD_REF'] ??
    (hasGit ? (runGit(root, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '') : '');
  if (branch.trim().startsWith('feat/')) {
    return true;
  }
  const subjects =
    options?.commitSubjects ??
    (baseRef && hasGit
      ? (runGit(root, 'log', '--format=%s', `${baseRef}..HEAD`) ?? '')
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
      : []);
  return subjects.some((subject) => featureSubjectPattern.test(subject));
}

function collectAddedFiles(
  root: string,
  baseRef: string | null,
  explicitAdded?: ReadonlyArray<string>,
): ReadonlySet<string> {
  if (explicitAdded !== undefined) {
    return new Set(explicitAdded);
  }
  if (!existsSync(path.join(root, '.git'))) {
    return new Set();
  }
  const added = new Set<string>();
  const diffRef =
    baseRef ?? (runGit(root, 'rev-parse', '--verify', '--quiet', 'HEAD^{commit}') ? 'HEAD' : null);
  if (diffRef) {
    const out = runGit(root, 'diff', '--name-only', '--diff-filter=A', diffRef) ?? '';
    for (const line of out
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean)) {
      added.add(line);
    }
  }
  const untracked = runGit(root, 'ls-files', '--others', '--exclude-standard') ?? '';
  for (const line of untracked
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)) {
    added.add(line);
  }
  return added;
}

function classifyChangedFiles(changedFiles: ReadonlyArray<string>): ClassifiedDiff {
  const webFeatureFiles = new Map<string, string[]>();
  const nativeFeatures = new Set<string>();
  const webAppFiles: string[] = [];
  let hasAnyNativeChange = false;

  for (const file of changedFiles) {
    if (!isProductTsPath(file)) {
      continue;
    }
    const webMatch = /^features\/([^/]+)\/web\//u.exec(file);
    if (webMatch?.[1]) {
      const list = webFeatureFiles.get(webMatch[1]) ?? [];
      list.push(file);
      webFeatureFiles.set(webMatch[1], list);
      continue;
    }
    const nativeMatch = /^features\/([^/]+)\/native\//u.exec(file);
    if (nativeMatch?.[1]) {
      nativeFeatures.add(nativeMatch[1]);
      hasAnyNativeChange = true;
      continue;
    }
    if (file.startsWith('apps/native/')) {
      hasAnyNativeChange = true;
      continue;
    }
    if (file.startsWith('apps/web/src/') && !webOnlyAppExclusions.test(file)) {
      webAppFiles.push(file);
    }
  }

  return { webFeatureFiles, nativeFeatures, webAppFiles, hasAnyNativeChange };
}

/** Rejects web-only feature changes in the current diff. */
export function checkFeatureDiffParity(
  root: string,
  changedFiles: ReadonlyArray<string>,
  options?: FeatureDiffParityOptions,
): string[] {
  if (changedFiles.length === 0) {
    return [];
  }
  const baseRef = options?.baseRef ?? null;
  const addedFiles = collectAddedFiles(root, baseRef, options?.addedFiles);
  const featureChange = isFeatureChange(root, baseRef, options);
  const { webFeatureFiles, nativeFeatures, webAppFiles, hasAnyNativeChange } =
    classifyChangedFiles(changedFiles);

  const issues: string[] = [];
  for (const feature of [...webFeatureFiles.keys()].toSorted()) {
    if (nativeFeatures.has(feature)) {
      continue;
    }
    const files = webFeatureFiles.get(feature) ?? [];
    const added = files.filter((file) => addedFiles.has(file)).toSorted();
    if (added.length > 0) {
      issues.push(
        `New web feature module(s) under features/${feature}/web/ (${added.join(', ')}) have no features/${feature}/native/ changes in this PR. Never ship web-only features — implement native parity in the same PR.`,
      );
      continue;
    }
    if (featureChange) {
      issues.push(
        `Feature PR modifies features/${feature}/web/ without updating features/${feature}/native/. Never ship web-only feature PRs — ship both web and native in the same PR.`,
      );
    }
  }

  if (featureChange && webAppFiles.length > 0 && !hasAnyNativeChange) {
    issues.push(
      `Feature PR modifies apps/web/src/ (${webAppFiles.toSorted().join(', ')}) without updating apps/native/ or features/*/native/. Never ship web-only feature PRs — ship both web and native in the same PR.`,
    );
  }

  return issues;
}
