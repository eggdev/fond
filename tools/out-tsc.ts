import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

/** Workspace parent folders whose child directories can hold TypeScript project `out-tsc/` folders. */
const workspaceGroups = ['apps', 'features', 'packages', 'addons'] as const;

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === 'ENOENT';

/** Recursively collects files matching `suffix` inside `folder`, skipping folders deleted concurrently. */
export function filesEndingWith(folder: string, suffix: string): string[] {
  let entries;
  try {
    entries = readdirSync(folder, { withFileTypes: true });
  } catch (error) {
    if (isMissing(error)) {
      return [];
    }
    throw error;
  }
  const found: string[] = [];
  for (const entry of entries) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      found.push(...filesEndingWith(full, suffix));
    } else if (entry.isFile() && entry.name.endsWith(suffix)) {
      found.push(full);
    }
  }
  return found;
}

/** Whether `resolved` is a workspace source file (inside `root`, outside `node_modules` and `out-tsc`). */
function isWorkspaceSource(root: string, resolved: string): boolean {
  const rel = path.relative(root, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    return false;
  }
  const segments = rel.split(path.sep);
  return !segments.includes('node_modules') && !segments.includes('out-tsc');
}

/** Whether a `.tsbuildinfo` file is unreadable or points at a workspace source file that no longer exists. */
export function isBuildInfoStale(root: string, file: string): boolean {
  let text: string;
  try {
    text = readFileSync(file, 'utf-8');
  } catch (error) {
    if (isMissing(error)) {
      return false;
    }
    return true;
  }
  let parsed: { program?: { fileNames?: unknown }; fileNames?: unknown };
  try {
    parsed = JSON.parse(text);
  } catch {
    return true;
  }
  const names = parsed.program?.fileNames ?? parsed.fileNames;
  if (!Array.isArray(names)) {
    return true;
  }
  const dir = path.dirname(file);
  for (const entry of names) {
    if (typeof entry !== 'string') {
      continue;
    }
    const resolved = path.resolve(dir, entry);
    if (isWorkspaceSource(root, resolved) && !existsSync(resolved)) {
      return true;
    }
  }
  return false;
}

/** Whether a `.d.ts.map` file is unreadable or points at a workspace source file that no longer exists. */
export function isDeclarationMapStale(root: string, file: string): boolean {
  let text: string;
  try {
    text = readFileSync(file, 'utf-8');
  } catch (error) {
    if (isMissing(error)) {
      return false;
    }
    return true;
  }
  let parsed: { sources?: unknown };
  try {
    parsed = JSON.parse(text);
  } catch {
    return true;
  }
  if (!Array.isArray(parsed.sources)) {
    return false;
  }
  const dir = path.dirname(file);
  for (const source of parsed.sources) {
    if (typeof source !== 'string') {
      continue;
    }
    const resolved = path.resolve(dir, source);
    if (isWorkspaceSource(root, resolved) && !existsSync(resolved)) {
      return true;
    }
  }
  return false;
}

/** Candidate `out-tsc` directories across the root and workspace packages. */
function outTscDirs(root: string): string[] {
  const dirs: string[] = [];
  const rootOut = path.join(root, 'out-tsc');
  if (existsSync(rootOut)) {
    dirs.push(rootOut);
  }
  for (const group of workspaceGroups) {
    const parent = path.join(root, group);
    let entries;
    try {
      entries = readdirSync(parent, { withFileTypes: true });
    } catch (error) {
      if (isMissing(error)) {
        continue;
      }
      throw error;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const candidate = path.join(parent, entry.name, 'out-tsc');
      if (existsSync(candidate)) {
        dirs.push(candidate);
      }
    }
  }
  return dirs.toSorted();
}

/**
 * Removes any `out-tsc/` directory whose `.tsbuildinfo` or `.d.ts.map` files
 * reference deleted or moved workspace source files (or failed to parse).
 * Fresh `out-tsc/` directories stay untouched so Nx and TypeScript incremental
 * caches stay warm. Returns the relative paths that were removed.
 */
export function cleanStaleOutTsc(root: string): string[] {
  const cleaned: string[] = [];
  for (const dir of outTscDirs(root)) {
    try {
      const buildInfos = filesEndingWith(dir, '.tsbuildinfo');
      const maps = filesEndingWith(dir, '.d.ts.map');
      const stale =
        buildInfos.some((file) => isBuildInfoStale(root, file)) ||
        maps.some((file) => isDeclarationMapStale(root, file));
      if (stale) {
        rmSync(dir, { recursive: true, force: true });
        cleaned.push(path.relative(root, dir));
      }
    } catch (error) {
      if (isMissing(error)) {
        continue;
      }
      throw error;
    }
  }
  return cleaned;
}
