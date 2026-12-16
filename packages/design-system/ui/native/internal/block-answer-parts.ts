import { Pressable } from '@effect/ui-native/kit';
import * as BlockAiAnswerData from '@repo/design-system/ui/block-ai-answer-data';
import type { AnswerSource } from '@repo/design-system/ui/block-ai-answer-data';
import * as BlockAiAnswerState from '@repo/design-system/ui/block-ai-answer-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockAnswerBlocks from '@repo/design-system/ui/native/internal/block-answer-blocks';
import { popover } from '@repo/design-system/ui/native/popover';
import { blockAiAnswer } from '@repo/design-system/ui/native/styles/block-ai-answer';
import { blockAiAnswerParts } from '@repo/design-system/ui/native/styles/block-ai-answer-parts';
import { button } from '@repo/design-system/ui/native/styles/button';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, Plus, Share2, Sparkles } from 'lucide';

type H = ThemedH<typeof BlockAiAnswerState.AnswerMessage.Type>;

const card = (h: H, s: AnswerSource, lit: boolean) => {
  const pt = blockAiAnswerParts(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .key(`ai-answer-card-${s.n}`)
    .prop('accessible', true)
    .prop('accessibilityLabel', `Source ${s.n}: ${s.title}, ${s.where}`)
    .style({
      ...pt.card.view,
      ...(lit && pt.cardLit.view),
      ...(lit && { backgroundColor: BlockColors.withAlpha(theme.accent, 0.1) }),
    })
    .children(
      h.view
        .style(pt.cardWhere.view)
        .children(
          h.view.style({ ...pt.cardDot.view, backgroundColor: s.dot }),
          h.text.style(pt.cardWhere.text).children(`${s.n}. ${s.where}`),
        ),
      h.view
        .style(pt.cardText.view)
        .children(
          h.text.style(pt.cardTitle.text).children(s.title),
          h.text.style(pt.cardNote.text).children(s.note),
        ),
    );
};

/** The "n sources" toggle and the cards it opens. */
export const strip = (
  h: H,
  o: { readonly open: boolean; readonly lit: number; readonly pending: boolean },
) => {
  const pt = blockAiAnswerParts(h.reads.theme);
  const { theme } = h.reads;
  const label = o.pending ? 'Reading sources' : `${BlockAiAnswerData.SOURCES.length} sources`;
  const stack = h.view
    .prop('accessibilityElementsHidden', true)
    .style(pt.stack.view)
    .children(
      BlockAiAnswerData.SOURCES.map((s, i) =>
        h.view
          .key(`stack-${s.n}`)
          .style({
            ...pt.stackDisc.view,
            ...(i > 0 && pt.stackOverlap.view),
            backgroundColor: s.dot,
          })
          .children(h.text.style({ ...pt.stackDisc.text }).children(s.initial)),
      ),
    );
  return h.view
    .key('ai-answer-sources')
    .style(pt.strip.view)
    .children(
      Pressable(h, {
        onPress: BlockAiAnswerState.AnswerMessage.ToggledSources(),
        props: { pressedStyle: { opacity: 0.8 } },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { expanded: o.open })
        .style({ ...pt.stripToggle.view, ...(o.open && pt.stripOpen.view) })
        .children(
          stack,
          h.text.style({ ...pt.stripToggle.text, ...pt.stripLabel.text }).children(label),
          icon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
        ),
      o.open &&
        h.view
          .key('ai-answer-panel')
          .style(pt.cards.view)
          .children(BlockAiAnswerData.SOURCES.map((s) => card(h, s, o.lit === s.n))),
    );
};

/** New thread on the left, Share on the right. */
export const header = (h: H, copied: string) => {
  const st = blockAiAnswer(h.reads.theme);
  const pt = blockAiAnswerParts(h.reads.theme);
  const b = button(h.reads.theme);
  const { theme } = h.reads;
  return h.view.style(st.header.view).children(
    AgentKit.textButton(h, {
      label: 'New thread',
      variant: 'ghost',
      icon: Plus,
      iconColor: theme.fgMuted,
      onPress: BlockAiAnswerState.AnswerMessage.NewThread(),
    }).key('new-thread'),
    popover(h, {
      key: 'ai-answer-share',
      view: (p) =>
        h.view.children(
          p
            .trigger(
              h.view
                .prop('accessibilityLabel', 'Share')
                .style({ ...b.base.view, ...b.outline.view, ...b.sm.view }),
            )
            .children(
              icon(h, { icon: Share2, size: 14, color: theme.fg }),
              h.text
                .style({ ...b.base.text, ...b.outline.text, fontSize: 14, lineHeight: 20 })
                .children('Share'),
            ),
          p.content()?.children(
            h.view.style(pt.sharePanel.view).children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(pt.shareTitle.text)
                .children('Share this answer'),
              h.text
                .style({ ...pt.shareNote.view, ...pt.shareNote.text })
                .children('Anyone in Fernhill with the link can read it.'),
              h.view.style(pt.shareRow.view).children(
                h.input
                  .prop('editable', false)
                  .prop('accessibilityLabel', 'Link to this answer')
                  .style({ ...pt.link.view, ...pt.link.text })
                  .value(BlockAiAnswerData.LINK),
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
            ),
          ) ?? null,
        ),
    }),
  );
};

/** The Regenerate menu. */
export const regenerate = (h: H) =>
  dropdownMenu(h, {
    key: 'ai-answer-regenerate',
    trigger: { label: 'Regenerate', variant: 'ghost' },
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
export const empty = (h: H) => {
  const st = blockAiAnswer(h.reads.theme);
  const { theme } = h.reads;
  return h.view.style(st.empty.view).children(
    icon(h, { icon: Sparkles, size: 24, color: theme.successFg }),
    h.text.prop('accessibilityRole', 'header').style(st.emptyTitle.text).children('Ask a question'),
    h.text
      .style(st.emptySub.text)
      .children(
        'Answers cite the sources they were built from. They are sample text in this demo.',
      ),
    h.view.style(st.starters.view).children(
      BlockAiAnswerData.RELATED.map((r, i) =>
        Pressable(h, {
          onPress: BlockAiAnswerState.AnswerMessage.Asked({ topic: i + 1, question: r.question }),
          props: { pressedStyle: { opacity: 0.8 } },
        })
          .key(`start-${i}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', r.question)
          .style(st.starter.view)
          .children(h.text.style(st.starter.text).children(r.question)),
      ),
    ),
  );
};

/** The three related questions under a finished answer. */
export const related = (h: H) => {
  const st = blockAiAnswer(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .prop('accessibilityLabel', 'Related questions')
    .style(st.related.view)
    .children(
      h.text.prop('accessibilityRole', 'header').style(st.relatedTitle.text).children('Related'),
      h.view.style(st.relatedList.view).children(
        BlockAiAnswerData.RELATED.map((r, i) =>
          Pressable(h, {
            onPress: BlockAiAnswerState.AnswerMessage.Asked({ topic: i + 1, question: r.question }),
            props: { pressedStyle: { opacity: 0.8 } },
          })
            .key(`related-${i}`)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', r.question)
            .style(st.relatedItem.view)
            .children(
              h.text.style({ ...st.relatedItem.text, flexShrink: 1 }).children(r.question),
              icon(h, { icon: Plus, size: 14, color: theme.fgMuted }),
            ),
        ),
      ),
    );
};

/** The follow-up box: a field, with Send under it. */
export const field = (h: H, label: string, draft: string) => {
  const st = blockAiAnswer(h.reads.theme);
  const tf = textField(h.reads.theme);
  return h.input
    .prop('placeholderTextColor', tf.field.placeholderTextColor)
    .prop('multiline', true)
    .prop('accessibilityLabel', label)
    .prop('placeholder', label)
    .style({
      ...tf.field.view,
      ...tf.field.text,
      ...tf.multiline.view,
      ...st.field.view,
      ...st.field.text,
      alignSelf: 'stretch',
      textAlignVertical: 'top',
    })
    .value(draft)
    .on('input', ({ value }: { readonly value: string }) =>
      BlockAiAnswerState.AnswerMessage.Typed({ value }),
    );
};
