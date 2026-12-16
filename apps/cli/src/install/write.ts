import { randomUUID } from 'node:crypto';
import { chmod, mkdir, rename, symlink, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as ReviewSource from '@/review-source';
import type { ReviewFile } from '@/review-source';

export async function writeEntry(root: string, filename: string, file: ReviewFile): Promise<void> {
  await ReviewSource.localFile(root, filename);
  const target = path.join(root, filename);
  const temporary = `${target}.clutch-${randomUUID()}`;
  await mkdir(path.dirname(target), { recursive: true });
  try {
    if (file.mode === '120000') {
      const link = file.content.toString();
      const resolved = path.resolve(path.dirname(target), link);
      if (!resolved.startsWith(`${root}${path.sep}`)) {
        throw new Error(`Review symlink escapes project: ${filename}`);
      }
      await symlink(link, temporary);
    } else {
      await writeFile(temporary, file.content);
      await chmod(temporary, file.mode === '100755' ? 0o755 : 0o644);
    }
    await rename(temporary, target);
  } finally {
    await unlink(temporary).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    });
  }
}
