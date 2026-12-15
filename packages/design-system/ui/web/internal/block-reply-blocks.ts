import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import type { Block, Run, Source } from '@repo/design-system/ui/block-reply-data';
import { blockReply as styles } from '@repo/design-system/ui/styles/block-reply';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockReplyParts from '@repo/design-system/ui/web/internal/block-reply-parts';
import { blockReplyWeb as web } from '@repo/design-system/ui/web/internal/block-reply.stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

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

const cite = <M>(h: Html.H<M>, n: number, o: RenderOptions<M>, key: string) => {
  const src = o.sources?.find((s) => s.n === n);
  const node = h.button
    .key(key)
    .attr('type', 'button')
    .attr('aria-label', src === undefined ? `Source ${n}` : `Source ${n}: ${src.title}`)
    .class(AgentKit.css(styles.cite, web.citeButton));
  return o.onCite === undefined
    ? node.children(String(n))
    : node.on('click', o.onCite(n)).children(String(n));
};

/** The runs of one paragraph or list item, as far as `n` units have arrived. */
const runs = <M>(
  h: Html.H<M>,
  list: ReadonlyArray<Run>,
  n: number,
  o: RenderOptions<M>,
  base: string,
) => {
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
        : h.code.key(`${base}-k${i}`).class(AgentKit.css(styles.code, web.code)).children(run.code),
    );
  }
  flush();
  return out;
};

type BlockOf<B extends Block['kind']> = Extract<Block, { readonly kind: B }>;

const orderedList = <M>(
  h: Html.H<M>,
  block: BlockOf<'ol'>,
  n: number,
  last: boolean,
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
          ...(lastItem ? [AgentKit.caret(h)] : []),
        ),
    );
  }
  return h.ol
    .key(key)
    .class(AgentKit.css(styles.ol, web.decimal))
    .children(...items);
};

const codeBlock = <M>(
  h: Html.H<M>,
  block: BlockOf<'code'>,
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
        o.onCopy !== undefined &&
          BlockReplyParts.copyAction(h, {
            key: `${key}-copy`,
            label: `Copy ${block.label.toLowerCase()}`,
            copied: o.copied === `${key}-copy`,
            onPress: o.onCopy(`${key}-copy`, block.lines.join('\n')),
            labelled: true,
          }),
      ),
      h.pre
        .class(AgentKit.css(styles.codePre, web.scrollX))
        .children(
          h.code.children(block.lines.slice(0, n).join('\n')),
          ...(o.caret === true && last ? [AgentKit.caret(h)] : []),
        ),
    );

/**
 * The blocks as far as `count` units have arrived: a paragraph or list shows
 * its first words and a code block its first lines.
 */
export const renderBlocks = <M>(
  h: Html.H<M>,
  blocks: ReadonlyArray<Block>,
  o: RenderOptions<M>,
) => {
  let before = 0;
  const out: View.Input<M>[] = [];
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
        h.p
          .key(key)
          .class(AgentKit.css(styles.p))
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
