import * as BlockAiAnswerData from '@repo/design-system/ui/block-ai-answer-data';
import type { AnswerSource } from '@repo/design-system/ui/block-ai-answer-data';
import * as BlockAiAnswerState from '@repo/design-system/ui/block-ai-answer-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockAiAnswer as styles } from '@repo/design-system/ui/styles/block-ai-answer';
import { blockAiAnswerParts as partsStyles } from '@repo/design-system/ui/styles/block-ai-answer-parts';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiAnswerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-answer.stylex';
import * as BlockAnswerBlocks from '@repo/design-system/ui/web/internal/block-answer-blocks';
import { popover } from '@repo/design-system/ui/web/popover';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronDown, Plus, RotateCw, Share2, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAiAnswerState.AnswerMessage.Type>;

/** The "n sources" toggle and the cards it opens. */
export const strip = (
  h: H,
  o: { readonly open: boolean; readonly lit: number; readonly pending: boolean },
) => {
  const key = 'ai-answer-sources';
  const id = `${key}-cards`;
  const stack = h.span
    .attr('aria-hidden', 'true')
    .class(AgentKit.css(partsStyles.stack))
    .children(
      BlockAiAnswerData.SOURCES.map((s, i) =>
        h.span
          .key(`stack-${s.n}`)
          .class(
            AgentKit.css(partsStyles.stackDisc, web.stackRing, i > 0 && partsStyles.stackOverlap),
          )
          .style({ backgroundColor: s.dot })
          .children(s.initial),
      ),
    );
  const card = (s: AnswerSource) =>
    h.article
      .key(`${key}-card-${s.n}`)
      .attr('id', `${key}-source-${s.n}`)
      .class(
        AgentKit.css(
          partsStyles.card,
          web.card,
          o.lit === s.n && partsStyles.cardLit,
          o.lit === s.n && web.cardLit,
        ),
      )
      .children(
        h.span
          .class(AgentKit.css(partsStyles.cardWhere))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(AgentKit.css(partsStyles.cardDot))
              .style({ backgroundColor: s.dot }),
            `${s.n}. ${s.where}`,
          ),
        h.span
          .class(AgentKit.css(partsStyles.cardText))
          .children(
            h.span.class(AgentKit.css(partsStyles.cardTitle)).children(s.title),
            h.span.class(AgentKit.css(partsStyles.cardNote)).children(s.note),
          ),
      );
  return h.div
    .key(key)
    .class(AgentKit.css(partsStyles.strip))
    .children(
      h.button
        .key(`${key}-toggle`)
        .attr('type', 'button')
        .attr('aria-expanded', o.open ? 'true' : 'false')
        .attr('aria-controls', id)
        .class(
          AgentKit.css(partsStyles.stripToggle, web.stripToggle, o.open && partsStyles.stripOpen),
        )
        .on('click', BlockAiAnswerState.AnswerMessage.ToggledSources())
        .children(
          stack,
          h.span
            .class(AgentKit.css(partsStyles.stripLabel))
            .children(
              o.pending ? 'Reading sources' : `${BlockAiAnswerData.SOURCES.length} sources`,
            ),
          icon(h, {
            icon: ChevronDown,
            size: 14,
            color: 'var(--fg-muted)',
            className: AgentKit.css(web.turn, o.open && web.open),
          }),
        ),
      o.open
        ? h.div
            .key(`${key}-panel`)
            .attr('id', id)
            .class(AgentKit.css(partsStyles.cards))
            .children(BlockAiAnswerData.SOURCES.map(card))
        : '',
    );
};

/** New thread on the left, Share on the right. */
export const header = (h: H, copied: string) =>
  h.header.class(AgentKit.css(styles.header)).children(
    AgentKit.agentButton(h, {
      variant: 'ghost',
      height: 8,
      pad: 3,
      ink: true,
      extra: [styles.square, styles.newThread],
    })
      .on('click', BlockAiAnswerState.AnswerMessage.NewThread())
      .children(icon(h, { icon: Plus, size: 16, color: 'var(--fg-muted)' }), 'New thread'),
    popover(h, {
      key: 'ai-answer-share',
      align: 'end',
      view: (p) =>
        h.div.class(AgentKit.css(web.contents)).children(
          p
            .trigger(
              AgentKit.agentButton(h, {
                variant: 'outline',
                height: 8,
                pad: 3,
                ink: true,
                extra: [styles.square],
              }),
            )
            .children(icon(h, { icon: Share2, size: 14 }), 'Share'),
          p.content({ width: 360 })?.children(
            h.p.class(AgentKit.css(partsStyles.shareTitle)).children('Share this answer'),
            h.p
              .class(AgentKit.css(partsStyles.shareNote))
              .children('Anyone in Fernhill with the link can read it.'),
            h.div.class(AgentKit.css(partsStyles.shareRow)).children(
              h.input
                .attr('readonly', '')
                .attr('aria-label', 'Link to this answer')
                .attr('value', BlockAiAnswerData.LINK)
                .class(AgentKit.css(partsStyles.link, web.linkField)),
              BlockAnswerBlocks.copyPill(h, {
                key: 'ai-answer-copy-link',
                label: 'Copy link',
                copied: copied === 'link',
                onPress: BlockAiAnswerState.AnswerMessage.Copy({
                  id: 'link',
                  value: BlockAiAnswerData.LINK,
                }),
                variant: 'link',
              }),
            ),
          ) ?? '',
        ),
    }),
  );

/** The Regenerate menu. */
export const regenerate = (h: H) =>
  dropdownMenu(h, {
    key: 'ai-answer-regenerate',
    align: 'start',
    className: AgentKit.css(web.menu),
    trigger: AgentKit.agentButton(h, {
      variant: 'ghost',
      height: 8,
      pad: 3,
      ink: true,
      extra: [styles.square, styles.regenerate],
    }).children(
      icon(h, { icon: RotateCw, size: 14 }),
      'Regenerate',
      icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
    ),
    nodes: [
      MenuNodes.menuItem(
        {
          value: 'full',
          onSelect: () => BlockAiAnswerState.AnswerMessage.Regenerated({ variant: 'full' }),
        },
        'Regenerate',
      ),
      MenuNodes.menuItem(
        {
          value: 'short',
          onSelect: () => BlockAiAnswerState.AnswerMessage.Regenerated({ variant: 'short' }),
        },
        'Shorter',
      ),
      MenuNodes.menuItem(
        {
          value: 'detail',
          onSelect: () => BlockAiAnswerState.AnswerMessage.Regenerated({ variant: 'detail' }),
        },
        'With more detail',
      ),
    ],
  });

/** What shows before the first question: a prompt and three questions to start from. */
export const empty = (h: H) =>
  h.div.class(AgentKit.css(styles.empty)).children(
    icon(h, { icon: Sparkles, size: 24, color: 'var(--success-fg)' }),
    h.h2.class(AgentKit.css(styles.emptyTitle, web.tight)).children('Ask a question'),
    h.p
      .class(AgentKit.css(styles.emptySub))
      .children(
        'Answers cite the sources they were built from. They are sample text in this demo.',
      ),
    h.div.class(AgentKit.css(styles.starters)).children(
      BlockAiAnswerData.RELATED.map((r, i) =>
        h.button
          .key(`start-${i}`)
          .attr('type', 'button')
          .class(AgentKit.css(styles.starter, web.starter))
          .on(
            'click',
            BlockAiAnswerState.AnswerMessage.Asked({ topic: i + 1, question: r.question }),
          )
          .children(r.question),
      ),
    ),
  );

/** The three related questions under a finished answer. */
export const related = (h: H) =>
  h.section
    .attr('aria-label', 'Related questions')
    .class(AgentKit.css(styles.related))
    .children(
      h.h3.class(AgentKit.css(styles.relatedTitle)).children('Related'),
      h.ul.class(AgentKit.css(styles.relatedList, web.list)).children(
        BlockAiAnswerData.RELATED.map((r, i) =>
          h.li.key(`related-${i}`).children(
            h.button
              .attr('type', 'button')
              .class(AgentKit.css(styles.relatedItem, web.related))
              .on(
                'click',
                BlockAiAnswerState.AnswerMessage.Asked({ topic: i + 1, question: r.question }),
              )
              .children(r.question, icon(h, { icon: Plus, size: 14, color: 'var(--fg-muted)' })),
          ),
        ),
      ),
    );

/** The follow-up box: a field, with Send under it. */
export const field = (h: H, label: string, draft: string, live: boolean) => {
  const send =
    draft.trim() === '' || live
      ? BlockAiAnswerState.AnswerMessage.Typed({ value: draft })
      : BlockAiAnswerState.AnswerMessage.Submitted();
  const keys = (e: {
    readonly key: string;
    readonly shift: boolean;
    readonly composing: boolean;
  }) => {
    if (e.key === 'Escape' && live) {
      return BlockAiAnswerState.AnswerMessage.Stopped();
    }
    // A bare Enter never adds a line: it sends, or leaves the draft as it is.
    return e.key === 'Enter' && !e.shift && !e.composing ? send : undefined;
  };
  return h.textarea
    .class(
      stylex.props(textField.field, textField['multiline'], styles.field, web.field).className ??
        '',
    )
    .attr('aria-label', label)
    .attr('placeholder', label)
    .attr('rows', '1')
    .value(draft)
    .on('input', ({ value }: { readonly value: string }) =>
      BlockAiAnswerState.AnswerMessage.Typed({ value }),
    )
    .on('keydown', keys, { preventDefault: true });
};
