import * as KickoffPrimitives from '@tools/kickoff-primitives';
import * as KickoffStrip from '@tools/kickoff-strip';
import type { Git, Strip } from '@tools/kickoff-strip';
import { isMap, isNode, isScalar, parse, parseDocument } from 'yaml';

/** What the strip itself removes from a starter commit. */
export type StarterRemovals = {
  /** The `remove` and `empty` entries of `strip:`. An entry that ends in `/` is a folder. */
  paths: string[];
  /** The lines of clutch.yaml that `config.drop` takes out, such as the template owner's login. */
  configLines: string[];
};

/** Whether `file` is a `paths` entry of `removals`, or lies in a folder entry. */
export const strippedPath = (removals: StarterRemovals, file: string) =>
  KickoffPrimitives.isGone(removals.paths, file);

/** The lines of `text` that hold each dotted `keys` path: its key line and its whole value. */
function keyLines(text: string, keys: string[]) {
  const doc = parseDocument(text);
  const starts = [0, ...[...text.matchAll(/\n/gu)].map((match) => match.index + 1)];
  const lineAt = (offset: number) => starts.findLastIndex((start) => start <= offset);
  const all = text.split('\n');
  return keys.flatMap((key) => {
    const at = KickoffStrip.keyPath(key);
    const parent = at.length === 1 ? doc.contents : doc.getIn(at.slice(0, -1), true);
    const pair = isMap(parent)
      ? parent.items.find((item) => isScalar(item.key) && item.key.value === at.at(-1))
      : undefined;
    const from = isNode(pair?.key) ? pair.key.range?.[0] : undefined;
    const to = isNode(pair?.value) ? pair.value.range?.[1] : undefined;
    if (from === undefined || to === undefined) {
      return [];
    }
    return all.slice(lineAt(from), lineAt(Math.max(from, to - 1)) + 1);
  });
}

/**
 * What the strip removes from the starter `base`, or null when `base` is not
 * the starter. It reads `strip:` from the clutch.files.yaml of `base`, so a
 * pull request cannot widen it. `clutch risk` lets these removals through on
 * kickoff's first pull request; every other change keeps its tier.
 */
export async function starterRemovals(run: Git, base: string): Promise<StarterRemovals | null> {
  if (!(await KickoffStrip.isStarter(run, base))) {
    return null;
  }
  const files = await run(['show', `${base}:clutch.files.yaml`]);
  const list = (parse(files ?? '') as { strip?: Partial<Strip> } | null)?.strip;
  if (!list) {
    return null;
  }
  const config = await run(['show', `${base}:clutch.yaml`]);
  return {
    paths: [...(list.remove ?? []), ...(list.empty ?? [])],
    configLines: config === null ? [] : keyLines(config, list.config?.drop ?? []),
  };
}
