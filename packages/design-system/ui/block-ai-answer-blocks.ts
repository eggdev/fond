import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import type { Block } from '@repo/design-system/ui/block-reply-data';

/**
 * What an answer is made of: the chat's paragraphs, numbered lists and code
 * blocks, with a heading and a table in addition.
 */
export type AnswerBlock =
  | Block
  | { readonly kind: 'h'; readonly text: string }
  | {
      readonly kind: 'table';
      readonly head: ReadonlyArray<string>;
      readonly rows: ReadonlyArray<ReadonlyArray<string>>;
    };

/** How many units a block streams as: a word, a citation, a table row or a code line each. */
export const answerUnits = (block: AnswerBlock): number => {
  if (block.kind === 'h') {
    return 1;
  }
  if (block.kind === 'table') {
    return 1 + block.rows.length;
  }
  return BlockReplyData.blockUnits(block);
};

export const totalAnswerUnits = (blocks: ReadonlyArray<AnswerBlock>): number =>
  blocks.reduce((sum, b) => sum + answerUnits(b), 0);

/** The blocks as plain text, for Copy. */
export const answerText = (blocks: ReadonlyArray<AnswerBlock>): string =>
  blocks
    .map((b) => {
      if (b.kind === 'h') {
        return b.text;
      }
      if (b.kind === 'table') {
        return [b.head.join(' | '), ...b.rows.map((r) => r.join(' | '))].join('\n');
      }
      return BlockReplyData.plainText([b]);
    })
    .join('\n\n');
