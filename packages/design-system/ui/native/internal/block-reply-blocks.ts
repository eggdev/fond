import type * as Native from '@effect/ui-native/Native';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import type { Block, Run, Source } from '@repo/design-system/ui/block-reply-data';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockReplyParts from '@repo/design-system/ui/native/internal/block-reply-parts';
import { blockReply } from '@repo/design-system/ui/native/styles/block-reply';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

export type RenderOptions<M> = {
  /** Unique across the page: keys the nodes. */
  readonly key: string;
  /** Units that have arrived. */
  readonly count: number;
  /** A blinking caret after the last arrived unit. */
  readonly caret?: boolean | undefined;
  /** A citation was pressed. */
  readonly onCite?: ((n: number) => M) | undefined;
  readonly sources?: ReadonlyArray<Source> | undefined;
  /** The message that copies a block of code, and the id that says it is copied. */
  readonly onCopy?: ((id: string, value: string) => M) | undefined;
  readonly copied?: string | undefined;
};

/** A citation as nested text that can be pressed. */
const cite = <M>(h: ThemedH<M>, n: number, o: RenderOptions<M>, key: string) => {
  const s = blockReply(h.reads.theme);
  const src = o.sources?.find((x) => x.n === n);
  const node = h.text
    .key(key)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', src === undefined ? `Source ${n}` : `Source ${n}: ${src.title}`)
    .style({ ...s.cite.text, color: h.reads.theme.fgMuted });
  return o.onCite === undefined
    ? node.children(` ${n} `)
    : node.on('press', o.onCite(n)).children(` ${n} `);
};

/** The runs of one paragraph or list item as nested text, as far as `n` units have arrived. */
const runs = <M>(
  h: ThemedH<M>,
  list: ReadonlyArray<Run>,
  n: number,
  o: RenderOptions<M>,
  base: string,
) => {
  const s = blockReply(h.reads.theme);
  const out: View.Input<M>[] = [];
  let used = 0;
  let textSoFar = '';
  const flush = () => {
    if (textSoFar !== '') {
      out.push(textSoFar);
      textSoFar = '';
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
        textSoFar += word;
        used += 1;
      }
      continue;
    }
    flush();
    used += 1;
    out.push(
      'cite' in run
        ? cite(h, run.cite, o, `${base}-c${i}`)
        : h.text
            .key(`${base}-k${i}`)
            .style({ ...s.code.text, backgroundColor: s.code.view.backgroundColor })
            .children(run.code),
    );
  }
  flush();
  return out;
};

type BlockOf<B extends Block['kind']> = Extract<Block, { readonly kind: B }>;

const orderedList = <M>(
  h: ThemedH<M>,
  block: BlockOf<'ol'>,
  n: number,
  last: boolean,
  o: RenderOptions<M>,
  key: string,
) => {
  const s = blockReply(h.reads.theme);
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
              ...(lastItem ? [AgentKit.caret(h)] : []),
            ),
        ),
    );
  }
  return h.view
    .key(key)
    .style(s.ol.view)
    .children(...items);
};

const codeBlock = <M>(
  h: ThemedH<M>,
  block: BlockOf<'code'>,
  n: number,
  last: boolean,
  o: RenderOptions<M>,
  key: string,
) => {
  const s = blockReply(h.reads.theme);
  return h.view
    .key(key)
    .style(s.codeBlock.view)
    .children(
      h.view.style(s.codeHead.view).children(
        h.text.style(s.codeLabel.text).children(block.label),
        o.onCopy !== undefined &&
          BlockReplyParts.copyAction(h, {
            key: `${key}-copy`,
            label: `Copy ${block.label.toLowerCase()}`,
            copied: o.copied === `${key}-copy`,
            onPress: o.onCopy(`${key}-copy`, block.lines.join('\n')),
            labelled: true,
          }),
      ),
      h.view
        .style(s.codePre.view)
        .children(
          h.text
            .style(s.codePre.text)
            .children(
              block.lines.slice(0, n).join('\n'),
              ...(o.caret === true && last ? [AgentKit.caret(h)] : []),
            ),
        ),
    );
};

/**
 * The blocks as far as `count` units have arrived: a paragraph or list shows
 * its first words and a code block its first lines.
 */
export const renderBlocks = <M>(
  h: ThemedH<M>,
  blocks: ReadonlyArray<Block>,
  o: RenderOptions<M>,
) => {
  const s = blockReply(h.reads.theme);
  let before = 0;
  const out: Native.NoTextInput<M>[] = [];
  const total = BlockReplyData.totalUnits(blocks);
  for (const [bi, block] of blocks.entries()) {
    const size = BlockReplyData.blockUnits(block);
    const n = Math.max(0, Math.min(size, o.count - before));
    before += size;
    if (n === 0) {
      continue;
    }
    const key = `${o.key}-b${bi}`;
    const last = o.count < total && before >= o.count;
    if (block.kind === 'p') {
      const caret = o.caret === true && last ? [AgentKit.caret(h)] : [];
      out.push(
        h.text
          .key(key)
          .style({ ...s.p.view, ...s.p.text })
          .children(...runs(h, block.runs, n, o, key), ...caret),
      );
    } else if (block.kind === 'ol') {
      out.push(orderedList(h, block, n, last, o, key));
    } else {
      out.push(codeBlock(h, block, n, last, o, key));
    }
  }
  return out;
};
