import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const fileDiffMeta = {
  component: 'fileDiff',
  whenNotToUse: [],
  aliases: ['code diff', 'patch view', 'unified diff'],
  example: "fileDiff(h, { file: 'src/auth.ts', rows: fileRows })",
} satisfies ComponentMeta;
