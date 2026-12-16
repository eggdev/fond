import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import * as BlockAiAnswerBlocks from '@repo/design-system/ui/block-ai-answer-blocks';
import type { AnswerBlock } from '@repo/design-system/ui/block-ai-answer-blocks';
import type { AnswerSource } from '@repo/design-system/ui/block-ai-answer-data';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import type { Run } from '@repo/design-system/ui/block-reply-data';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { blockAiAnswer } from '@repo/design-system/ui/native/styles/block-ai-answer';
import { blockAiAnswerParts } from '@repo/design-system/ui/native/styles/block-ai-answer-parts';
import { blockReply } from '@repo/design-system/ui/native/styles/block-reply';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { Check, Copy } from 'lucide';

type H<M> = ThemedH<M>;

export type CopyPillOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly copied: boolean;
  readonly onPress: M;
  /** `code` is the round pill on a code block; `link` the square-cornered one in the share popup. */
  readonly variant: 'code' | 'link';
};

/** A button that says "Copy", then "Copied" for a moment, with a spoken label of its own. */
export const copyPill = <M>(h: H<M>, o: CopyPillOptions<M>) => {
  const pt = blockAiAnswerParts(h.reads.theme);
  const { theme } = h.reads;
  const variant = o.variant === 'code' ? pt.copyCode : pt.copyLink;
  const ink = o.copied ? theme.successFg : variant.text.color;
  return Pressable(h, { onPress: o.onPress, props: { hitSlop: 8, pressedStyle: { opacity: 0.8 } } })
    .key(o.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', o.copied ? `Copied: ${o.label}` : o.label)
    .style({ ...pt.copyPill.view, ...variant.view })
    .children(
      icon(h, { icon: o.copied ? Check : Copy, size: 14, color: ink }),
      h.text
        .style({ ...pt.copyPill.text, ...variant.text, color: ink })
        .children(o.copied ? 'Copied' : 'Copy'),
    );
};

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
  h: H<M>,
  list: ReadonlyArray<Run>,
  n: number,
  o: RenderOptions<M>,
  base: string,
) => {
  const s = blockAiAnswer(h.reads.theme);
  const r = blockReply(h.reads.theme);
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
      const src = o.sources.find((x) => x.n === run.cite);
      out.push(
        h.text
          .key(`${base}-c${i}`)
          .prop('accessibilityRole', 'button')
          .prop(
            'accessibilityLabel',
            src === undefined ? `Source ${run.cite}` : `Source ${run.cite}: ${src.title}`,
          )
          .style({ ...r.cite.text, color: h.reads.theme.fgMuted })
          .on('press', o.onCite(run.cite))
          .children(` ${run.cite} `),
      );
      continue;
    }
    out.push(
      h.text
        .key(`${base}-k${i}`)
        .style({ ...s.code.text, backgroundColor: s.code.view.backgroundColor })
        .children(run.code),
    );
  }
  flush();
  return out;
};

const list = <M>(
  h: H<M>,
  block: Extract<AnswerBlock, { kind: 'ol' }>,
  n: number,
  last: boolean,
  total: number,
  o: RenderOptions<M>,
  key: string,
) => {
  const s = blockAiAnswer(h.reads.theme);
  let used = 0;
  const items: Native.NoTextInput<M>[] = [];
  for (const [ii, item] of block.items.entries()) {
    const units = BlockReplyData.runUnits(item);
    const shown = Math.max(0, Math.min(units, n - used));
    used += units;
    if (shown === 0) {
      continue;
    }
    const lastItem = last && n - (used - units) <= units;
    items.push(
      h.view
        .key(`${key}-i${ii}`)
        .style(s.li.view)
        .children(
          h.text.style(s.marker.text).children(`${ii + 1}.`),
          h.text
            .style({ ...s.item.text, flexShrink: 1 })
            .children(
              ...runs(h, item, shown, o, `${key}-i${ii}`),
              ...(o.caret && lastItem && o.count < total ? [AgentKit.caret(h)] : []),
            ),
        ),
    );
  }
  return h.view
    .key(key)
    .style(s.ol.view)
    .children(...items);
};

const table = <M>(
  h: H<M>,
  block: Extract<AnswerBlock, { kind: 'table' }>,
  n: number,
  key: string,
) => {
  const s = blockAiAnswer(h.reads.theme);
  const widths = [s.col0.view, s.col1.view];
  const rows = block.rows.slice(0, Math.max(0, n - 1));
  const cell = (text: string, ci: number, style: object, view: object) =>
    h.view
      .style({ ...view, ...(widths[ci] ?? s.colRest.view) })
      .children(h.text.style(style).children(text));
  return h.view
    .key(key)
    .style(s.table.view)
    .children(
      h.view
        .style(rows.length === 0 ? { ...s.tr.view, ...s.trLast.view } : s.tr.view)
        .children(...block.head.map((c, ci) => cell(c, ci, s.th.text, s.th.view))),
      ...rows.map((row, ri) =>
        h.view
          .key(`${key}-r${ri}`)
          .style(ri === rows.length - 1 ? { ...s.tr.view, ...s.trLast.view } : s.tr.view)
          .children(...row.map((c, ci) => cell(c, ci, s.td.text, s.td.view))),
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
) => {
  const s = blockAiAnswer(h.reads.theme);
  return h.view
    .key(key)
    .style(s.codeBlock.view)
    .children(
      h.view.style(s.codeHead.view).children(
        h.text.style(s.codeLabel.text).children(block.label),
        copyPill(h, {
          key: `${key}-copy`,
          label: `Copy ${block.label.toLowerCase()}`,
          copied: o.copied === `${key}-copy`,
          onPress: o.onCopy(`${key}-copy`, block.lines.join('\n')),
          variant: 'code',
        }),
      ),
      h.view
        .style(s.codePre.view)
        .children(
          h.text
            .style(s.codePre.text)
            .children(
              block.lines.slice(0, n).join('\n'),
              ...(o.caret && last ? [AgentKit.caret(h)] : []),
            ),
        ),
    );
};

/**
 * The blocks as far as `count` units have arrived. A paragraph or list shows its
 * first words, a table its header and first rows, a code block its first lines.
 */
export const renderAnswerBlocks = <M>(
  h: H<M>,
  blocks: ReadonlyArray<AnswerBlock>,
  o: RenderOptions<M>,
) => {
  const s = blockAiAnswer(h.reads.theme);
  let before = 0;
  const out: Native.NoTextInput<M>[] = [];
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
        h.text
          .key(key)
          .style({ ...s.p.view, ...s.p.text })
          .children(...runs(h, block.runs, n, o, key), ...caret),
      );
    } else if (block.kind === 'h') {
      out.push(
        h.text
          .key(key)
          .prop('accessibilityRole', 'header')
          .style({ ...s.h.view, ...s.h.text })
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
