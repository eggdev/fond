import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const codeBlockMeta = {
  component: 'codeBlock',
  whenNotToUse: [],
  aliases: ['code listing', 'snippet'],
  example:
    "codeBlock(h, { key: 'program', code: program, filename: 'program.ts', language: 'ts', showLineNumbers: true })",
} satisfies ComponentMeta;
