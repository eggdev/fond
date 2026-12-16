import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

/** Adds each `@repo/<name>` import under `directory` to `edges`. */
function collectEdges(directory, edges) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === 'out-tsc' ||
      entry.name === 'dist' ||
      entry.name.startsWith('.')
    ) {
      continue;
    }
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      collectEdges(entryPath, edges);
    } else if (/\.[cm]?[jt]sx?$/u.test(entry.name)) {
      for (const match of readFileSync(entryPath, 'utf-8').matchAll(
        /(?:\bfrom|\bimport|\brequire\s*\(|\bimport\s*\()\s*['"`]@repo\/([^/'"`]+)\//gu,
      )) {
        edges.add(match[1]);
      }
    }
  }
}

const graphs = new Map();
/** Package-to-package edges from every source and test file under `packages/`. */
function graphOf(root) {
  if (graphs.has(root)) {
    return graphs.get(root);
  }
  const graph = new Map();
  const packages = path.join(root, 'packages');
  if (existsSync(packages)) {
    for (const entry of readdirSync(packages, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const edges = new Set();
        collectEdges(path.join(packages, entry.name), edges);
        edges.delete(entry.name);
        graph.set(entry.name, edges);
      }
    }
  }
  graphs.set(root, graph);
  return graph;
}
/** The package path from `from` back to `to`, or null when there is none. */
function pathBetween(graph, from, to) {
  const queue = [[from]];
  const seen = new Set([from]);
  while (queue.length) {
    const route = queue.shift();
    for (const next of graph.get(route.at(-1)) ?? []) {
      if (next === to) {
        return [...route, next];
      }
      if (!seen.has(next)) {
        seen.add(next);
        queue.push([...route, next]);
      }
    }
  }
  return null;
}

/** The dependency route that would close a package cycle, if any. */
export function packageCycle(root, from, to) {
  return pathBetween(graphOf(root), from, to);
}
