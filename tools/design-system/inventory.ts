import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import type { Located } from '@tools/design-system/baseline';

/** The page that lists every module of the web folder, and the folder. */
export const inventoryFile = 'docs/design/inventory.md';
const webFolder = 'packages/design-system/ui/web';

/**
 * The inventory lists every module of the web folder in its text blocks, and
 * no other name. It counts the `block-*` modules instead of listing them, and
 * the count matches the folder. None when either is missing.
 */
export function inventoryFindings(root: string): Located[] {
  const page = path.join(root, inventoryFile);
  const folder = path.join(root, webFolder);
  if (!existsSync(page) || !existsSync(folder)) {
    return [];
  }
  const text = readFileSync(page, 'utf-8');
  const modules = readdirSync(folder)
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.slice(0, -'.ts'.length));
  const listed = new Map<string, number>();
  let inBlock = false;
  for (const [index, line] of text.split('\n').entries()) {
    if (line.startsWith('```')) {
      inBlock = !inBlock && line.trim() === '```text';
    } else if (inBlock) {
      for (const name of line.split(/\s+/u).filter(Boolean)) {
        listed.set(name, index + 1);
      }
    }
  }
  const blocks = modules.filter((name) => name.startsWith('block-')).length;
  const others = new Set(modules.filter((name) => !name.startsWith('block-')));
  const finding = (name: string, problem: string, fix: string, line?: number) => ({
    file: inventoryFile,
    rule: 'design-system/inventory',
    text: name,
    line,
    problem,
    fix,
  });
  const found: Located[] = [...others]
    .filter((name) => !listed.has(name))
    .map((name) =>
      finding(
        name,
        `\`${name}\` is a module of \`${webFolder}/\` that the inventory leaves out.`,
        'Add it to the group of its kind.',
      ),
    );
  for (const [name, line] of listed) {
    if (!others.has(name)) {
      found.push(
        finding(
          name,
          `\`${name}\` names no module in \`${webFolder}/\`.`,
          'Fix the name, or remove it.',
          line,
        ),
      );
    }
  }
  const count = /\bthe (\d+) `block-\*` modules/iu.exec(text);
  if (blocks > 0 && Number(count?.[1]) !== blocks) {
    found.push(
      finding(
        'block count',
        `The folder has ${blocks} \`block-*\` modules.`,
        `Say "the ${blocks} \`block-*\` modules".`,
      ),
    );
  }
  return found;
}
