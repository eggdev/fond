import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiInlineEditData from '@repo/design-system/ui/block-ai-inline-edit-data';
import type { BlockAiInlineEditOptions } from '@repo/design-system/ui/block-ai-inline-edit-options';
import * as BlockAiInlineEditState from '@repo/design-system/ui/block-ai-inline-edit-state';
import type {
  InlineEditModel,
  InlineEditView,
} from '@repo/design-system/ui/block-ai-inline-edit-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockAiInlineEditPanels from '@repo/design-system/ui/native/internal/block-ai-inline-edit-panels';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiInlineEdit as blockAiInlineEditStyles } from '@repo/design-system/ui/native/styles/block-ai-inline-edit';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Redo2, Sparkles, Undo2, X } from 'lucide';

type H = ThemedH<typeof BlockAiInlineEditState.InlineEditMessage.Type>;

/** Accept and reject for the rewrite of one sentence. */
const decide = (h: H, i: number) => {
  const s = blockAiInlineEditStyles(h.reads.theme);
  return h.view
    .key(`d-${i}`)
    .style(s.decide.view)
    .children(
      InternalAgentKit.iconButton(h, {
        variant: 'outline',
        px: 8,
        label: `Accept the change to sentence ${i + 1}`,
        onPress: BlockAiInlineEditState.InlineEditMessage.Accepted({ at: i }),
      })
        .key(`accept-${i}`)
        .children(uiIcon(h, { icon: Check, size: 14, color: h.reads.theme.fg })),
      InternalAgentKit.iconButton(h, {
        variant: 'outline',
        px: 8,
        label: `Reject the change to sentence ${i + 1}`,
        onPress: BlockAiInlineEditState.InlineEditMessage.Rejected({ at: i }),
      })
        .key(`reject-${i}`)
        .children(uiIcon(h, { icon: X, size: 14, color: h.reads.theme.fg })),
    );
};

/** The tint of a selected sentence and the line under the one that moves with the arrows. */
const marks = (selected: boolean, head: boolean) => ({
  ...(selected ? { backgroundColor: nativeColor(BlockAiInlineEditData.MARK.selected) } : {}),
  ...(head
    ? { borderBottomWidth: 2, borderBottomColor: nativeColor(BlockAiInlineEditData.MARK.head) }
    : {}),
});

/** The words of a rewrite as far as they have arrived, and its accept and reject once it is whole. */
const added = (h: H, i: number, words: ReadonlyArray<string>, n: number, streaming: boolean) => {
  const s = blockAiInlineEditStyles(h.reads.theme);
  const complete = n === words.length;
  return [
    h.view
      .key(`n-${i}`)
      .style({
        ...s.sentenceBlock.view,
        backgroundColor: nativeColor(BlockAiInlineEditData.MARK.added),
      })
      .children(
        h.text
          .style({ ...s.sentenceNew.text, color: nativeColor(BlockAiInlineEditData.MARK.addedInk) })
          .children(
            words.slice(0, n).join(''),
            streaming && !complete ? InternalAgentKit.caret(h) : '',
          ),
      ),
    complete ? decide(h, i) : null,
  ];
};

/**
 * One sentence, with the rewrite that is waiting on it. On a touch screen a
 * sentence is a block of its own: a tap selects it, and a tap on the sentence
 * next to the selection widens the selection to take it in.
 */
const sentence = (h: H, text: string, i: number, model: InlineEditModel, v: InlineEditView) => {
  const s = blockAiInlineEditStyles(h.reads.theme);
  const { review } = v;
  const k = review === null ? -1 : review.indices.indexOf(i);
  const selected = i >= v.lo && i <= v.hi;
  const next = v.lo >= 0 && (i === v.lo - 1 || i === v.hi + 1);
  const decision = review === null || k < 0 ? undefined : review.decided[k];
  const rewrite = review?.texts[k] ?? '';
  const pending = review !== null && k >= 0 && decision === '';
  const body = decision === 'a' ? rewrite : text;
  const words = AgentKit.tokenize(rewrite);
  const original = Pressable(h, {
    onPress:
      review === null
        ? BlockAiInlineEditState.InlineEditMessage.Select({ index: i, extend: next })
        : undefined,
    props: { disabled: review !== null },
  })
    .key(`s-${i}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', `Sentence ${i + 1}: ${body}`)
    .prop('accessibilityState', { selected })
    .style({
      ...s.sentenceBlock.view,
      ...marks(selected, i === model.head && review === null),
    })
    .children(
      h.text
        .style({
          ...s.paragraph.text,
          ...(pending ? s.sentenceStruck.text : {}),
          ...(pending
            ? { textDecorationColor: nativeColor(BlockAiInlineEditData.MARK.struck) }
            : {}),
        })
        .children(body),
    );
  if (!pending) {
    return [original];
  }
  return [original, ...added(h, i, words, v.written[k] ?? 0, v.streaming)];
};

const header = (h: H, model: InlineEditModel, v: InlineEditView) => {
  const s = blockAiInlineEditStyles(h.reads.theme);
  const { theme } = h.reads;
  const tool = (
    label: string,
    icon: typeof Undo2,
    on: boolean,
    message: typeof BlockAiInlineEditState.InlineEditMessage.Type,
  ) =>
    InternalAgentKit.iconButton(h, {
      variant: 'ghost',
      px: 8,
      label,
      disabled: !on,
      onPress: message,
    })
      .key(label)
      .children(uiIcon(h, { icon, size: 16, color: theme.fgMuted }));
  return h.view.style(s.header.view).children(
    h.view.style(s.who.view).children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style({
          ...s.avatar.view,
          backgroundColor: nativeColor(
            BlockColors.withAlpha(BlockAiInlineEditData.MARK.sky.fill, 0.2),
          ),
        })
        .children(
          h.text
            .style({ ...s.avatar.text, color: nativeColor(BlockAiInlineEditData.MARK.sky.ink) })
            .children('PN'),
        ),
      h.view.style({ flexShrink: 1 }).children(
        h.text
          .prop('accessibilityRole', 'header')
          .style({ ...s.docTitle.view, ...s.docTitle.text })
          .children('Late cancellation policy'),
        h.text
          .style({ ...s.docSub.view, ...s.docSub.text })
          .children(`Priya Nair, Harbour Street, ${model.edited ? 'edited' : 'saved'}`),
      ),
    ),
    h.view
      .style(s.tools.view)
      .children(
        tool(
          'Undo',
          Undo2,
          model.past.length > 0 && v.review === null,
          BlockAiInlineEditState.InlineEditMessage.Undone(),
        ),
        tool(
          'Redo',
          Redo2,
          model.future.length > 0 && v.review === null,
          BlockAiInlineEditState.InlineEditMessage.Redone(),
        ),
      ),
  );
};

const Control = Native.component({
  ...BlockAiInlineEditState.inlineEditSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAiInlineEditState.inlineEditState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAiInlineEditStyles(h.reads.theme);
    const v = BlockAiInlineEditState.inlineEditView(model);
    let at = 0;
    const paragraphs = model.paras.flatMap((p, pi) => {
      const first = at;
      const content = p.flatMap((text) => sentence(h, text, at++, model, v));
      const showsPanel = v.promptTarget >= first && v.promptTarget <= at - 1;
      const panel =
        model.panel === 'prompt'
          ? BlockAiInlineEditPanels.prompt(h, model, v)
          : BlockAiInlineEditPanels.bar(h, model, v);
      return [h.view.key(`p-${pi}`).children(content), showsPanel ? panel : null];
    });
    return h.view
      .prop('accessibilityLabel', 'Late cancellation policy')
      .style({ ...kit.surface.view })
      .children(
        header(h, model, v),
        h.view.style(s.body.view).children(
          h.view
            .prop('accessibilityLabel', 'Policy text. Tap a sentence to select it.')
            .style(s.doc.view)
            .children(paragraphs),
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({ position: 'absolute', width: 1, height: 1, opacity: 0 })
            .children(v.status),
          h.view.style(s.add.view).children(
            BlockAiInlineEditPanels.field(h, { ...s.addField.view, ...s.addField.text })
              .prop('accessibilityLabel', 'Add a sentence')
              .prop('placeholder', 'Start a new sentence, for example: Please call')
              .prop('returnKeyType', 'done')
              .value(model.draft)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockAiInlineEditState.InlineEditMessage.DraftTyped({ value }),
              )
              .on('submit', () => BlockAiInlineEditState.InlineEditMessage.Appended()),
          ),
          h.view.style(s.barButtons.view).children(
            InternalAgentKit.textButton(h, {
              label: 'Rewrite',
              icon: Sparkles,
              variant: 'outline',
              disabled: v.review !== null || v.hi < 0,
              onPress: BlockAiInlineEditState.InlineEditMessage.Opened(),
            }),
          ),
        ),
      );
  },
});

/**
 * Rewrite sentences in a document. Tap a sentence to select it (tap the one
 * next to the selection to widen it), then Rewrite, pick a style and accept or
 * reject each change as it is written. The rewrites are sample text.
 */
export function blockAiInlineEdit<M>(h: ThemedH<M>, options: BlockAiInlineEditOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
    },
  });
}
