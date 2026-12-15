import * as BlockAiAnswerBlocks from '@repo/design-system/ui/block-ai-answer-blocks';
import type { AnswerBlock } from '@repo/design-system/ui/block-ai-answer-blocks';
import type { AnswerSource } from '@repo/design-system/ui/block-ai-answer-data';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import type { Run } from '@repo/design-system/ui/block-reply-data';
import { blockAiAnswer as styles } from '@repo/design-system/ui/styles/block-ai-answer';
import { blockAiAnswerParts as partsStyles } from '@repo/design-system/ui/styles/block-ai-answer-parts';
import { blockReply as reply } from '@repo/design-system/ui/styles/block-reply';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiAnswerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-answer.stylex';
import { blockReplyWeb as replyWeb } from '@repo/design-system/ui/web/internal/block-reply.stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Check, Copy } from 'lucide';

export type CopyPillOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly copied: boolean;
  readonly onPress: M;
  /** `code` is the round pill on a code block; `link` the square-cornered one in the share popup. */
  readonly variant: 'code' | 'link';
};

/** A button that says "Copy", then "Copied" for a moment, and says so to a screen reader. */
export const copyPill = <M>(h: Html.H<M>, o: CopyPillOptions<M>) =>
  h.button
    .key(o.key)
    .attr('type', 'button')
    .attr('aria-label', o.copied ? `Copied: ${o.label}` : o.label)
    .class(
      AgentKit.css(
        partsStyles.copyPill,
        o.variant === 'code' ? partsStyles.copyCode : partsStyles.copyLink,
        web.copy,
        o.variant === 'link' && web.copyMuted,
        o.copied && partsStyles.copied,
      ),
    )
    .on('click', o.onPress)
    .children(
      icon(h, { icon: o.copied ? Check : Copy, size: 14 }),
      h.span.children(o.copied ? 'Copied' : 'Copy'),
      h.span
        .attr('role', 'status')
        .class(AgentKit.srOnly)
        .children(o.copied ? 'Copied' : ''),
    );

export type RenderOptions<M> = {
  /** Unique across the page: keys the nodes. */
  readonly key: string;
  /** Units that have arrived. */
  readonly count: number;
  /** A blinking caret after the last arrived unit. */
  readonly caret: boolean;
  readonly onCite: (n: number) => M;
  readonly sources: ReadonlyArray<AnswerSource>;
  readonly onCopy: (id: string, value: string) => M;
  readonly copied: string;
};

const runs = <M>(
  h: Html.H<M>,
  list: ReadonlyArray<Run>,
  n: number,
  o: RenderOptions<M>,
  base: string,
) => {
  const out: View.Input<M>[] = [];
  let used = 0;
  let pending = '';
  const flush = () => {
    if (pending !== '') {
      out.push(pending);
      pending = '';
    }
  };
  for (const [i, run] of list.entries()) {
    if (used >= n) {
      break;
    }
    if (typeof run === 'string') {
      for (const word of BlockReplyData.words(run)) {
        if (used >= n) {
          break;
        }
        pending += word;
        used += 1;
      }
      continue;
    }
    flush();
    used += 1;
    if ('cite' in run) {
      const src = o.sources.find((s) => s.n === run.cite);
      out.push(
        h.button
          .key(`${base}-c${i}`)
          .attr('type', 'button')
          .attr(
            'aria-label',
            src === undefined ? `Source ${run.cite}` : `Source ${run.cite}: ${src.title}`,
          )
          .class(AgentKit.css(reply.cite, replyWeb.citeButton))
          .on('click', o.onCite(run.cite))
          .children(String(run.cite)),
      );
      continue;
    }
    out.push(h.code.key(`${base}-k${i}`).class(AgentKit.css(styles.code)).children(run.code));
  }
  flush();
  return out;
};

type H<M> = Html.H<M>;

const list = <M>(
  h: H<M>,
  block: Extract<AnswerBlock, { kind: 'ol' }>,
  n: number,
  last: boolean,
  total: number,
  o: RenderOptions<M>,
  key: string,
) => {
  let used = 0;
  const items: View.Input<M>[] = [];
  for (const [ii, item] of block.items.entries()) {
    const units = BlockReplyData.runUnits(item);
    const shown = Math.max(0, Math.min(units, n - used));
    used += units;
    if (shown === 0) {
      continue;
    }
    const lastItem = last && n - (used - units) <= units;
    items.push(
      h.li
        .key(`${key}-i${ii}`)
        .class(AgentKit.css(styles.item, web.decimalItem, web.marker))
        .children(
          ...runs(h, item, shown, o, `${key}-i${ii}`),
          ...(o.caret && lastItem && o.count < total ? [AgentKit.caret(h)] : []),
        ),
    );
  }
  return h.ol
    .key(key)
    .class(AgentKit.css(styles.ol, web.decimal))
    .children(...items);
};

const table = <M>(
  h: H<M>,
  block: Extract<AnswerBlock, { kind: 'table' }>,
  n: number,
  key: string,
) => {
  const widths = [styles.col0, styles.col1];
  return h.div
    .key(key)
    .class(AgentKit.css(styles.table))
    .children(
      h.table.class(AgentKit.css(web.table)).children(
        h.thead.children(
          h.tr.class(AgentKit.css(web.trHead)).children(
            block.head.map((cell, ci) =>
              h.th
                .key(`${key}-h${ci}`)
                .class(AgentKit.css(styles.th, web.th, widths[ci]))
                .children(cell),
            ),
          ),
        ),
        h.tbody.children(
          block.rows.slice(0, Math.max(0, n - 1)).map((row, ri) =>
            h.tr
              .key(`${key}-r${ri}`)
              .class(AgentKit.css(web.tr))
              .children(
                row.map((cell, ci) =>
                  h.td.key(`${key}-r${ri}c${ci}`).class(AgentKit.css(styles.td)).children(cell),
                ),
              ),
          ),
        ),
      ),
    );
};

const code = <M>(
  h: H<M>,
  block: Extract<AnswerBlock, { kind: 'code' }>,
  n: number,
  last: boolean,
  o: RenderOptions<M>,
  key: string,
) =>
  h.div
    .key(key)
    .class(AgentKit.css(styles.codeBlock))
    .children(
      h.div.class(AgentKit.css(styles.codeHead)).children(
        h.span.class(AgentKit.css(styles.codeLabel)).children(block.label),
        copyPill(h, {
          key: `${key}-copy`,
          label: `Copy ${block.label.toLowerCase()}`,
          copied: o.copied === `${key}-copy`,
          onPress: o.onCopy(`${key}-copy`, block.lines.join('\n')),
          variant: 'code',
        }),
      ),
      h.pre
        .class(AgentKit.css(styles.codePre, web.scrollX))
        .children(
          h.code.children(block.lines.slice(0, n).join('\n')),
          ...(o.caret && last ? [AgentKit.caret(h)] : []),
        ),
    );

/**
 * The blocks as far as `count` units have arrived. A paragraph or list shows its
 * first words, a table its header and first rows, a code block its first lines.
 */
export const renderAnswerBlocks = <M>(
  h: H<M>,
  blocks: ReadonlyArray<AnswerBlock>,
  o: RenderOptions<M>,
) => {
  let before = 0;
  const out: View.Input<M>[] = [];
  const total = BlockAiAnswerBlocks.totalAnswerUnits(blocks);
  for (const [bi, block] of blocks.entries()) {
    const size = BlockAiAnswerBlocks.answerUnits(block);
    const n = Math.max(0, Math.min(size, o.count - before));
    before += size;
    if (n === 0) {
      continue;
    }
    const key = `${o.key}-b${bi}`;
    const last = o.count < total && before >= o.count;
    const caret = o.caret && last ? [AgentKit.caret(h)] : [];
    if (block.kind === 'p') {
      out.push(
        h.p
          .key(key)
          .class(AgentKit.css(styles.p))
          .children(...runs(h, block.runs, n, o, key), ...caret),
      );
    } else if (block.kind === 'h') {
      out.push(
        h.h3
          .key(key)
          .class(AgentKit.css(styles.h))
          .children(block.text, ...caret),
      );
    } else if (block.kind === 'ol') {
      out.push(list(h, block, n, last, total, o, key));
    } else if (block.kind === 'table') {
      out.push(table(h, block, n, key));
    } else {
      out.push(code(h, block, n, last, o, key));
    }
  }
  return out;
};
