import { lstat, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isNode, isSeq, parseDocument } from 'yaml';

/** lstat, so a symlink whose target is gone still counts. */
const exists = async (file: string) => Boolean(await lstat(file).catch(() => null));

/** Whether `target` is a path in `gone`, or lies in a folder of `gone`. */
export const isGone = (gone: string[], target: string) =>
  gone.some((item) => item === target || (item.endsWith('/') && target.startsWith(item)));

export const registryFile = 'docs/contributing/architecture/primitives.yaml';

/**
 * Drops each primitive of the registry whose `code` lies in a path in `gone`,
 * so the registry names no folder that the strip removed. It keeps the
 * comments, and `format` formats the file it writes. Returns
 * `<registry> <id>` for each primitive it dropped.
 */
export async function dropPrimitives(root: string, gone: string[], format: (file: string) => void) {
  const file = path.join(root, registryFile);
  if (!(await exists(file))) {
    return [];
  }
  const doc = parseDocument(await readFile(file, 'utf-8'));
  const list = doc.get('primitives');
  if (!isSeq(list)) {
    return [];
  }
  const dropped: string[] = [];
  list.items = list.items.filter((item) => {
    const entry = (isNode(item) ? item.toJSON() : item) as { id?: string; code?: string[] };
    const code = entry.code ?? [];
    const drop = code.length > 0 && code.every((folder) => isGone(gone, folder));
    if (drop) {
      dropped.push(`${registryFile} ${entry.id ?? ''}`);
    }
    return !drop;
  });
  if (dropped.length > 0) {
    await writeFile(file, doc.toString());
    format(file);
  }
  return dropped;
}
