import { Pressable } from '@effect/ui-native/kit';
import * as BlockAiSidePanelData from '@repo/design-system/ui/block-ai-side-panel-data';
import * as BlockAiSidePanelState from '@repo/design-system/ui/block-ai-side-panel-state';
import type {
  PanelModel,
  PanelTurn,
  panelView,
} from '@repo/design-system/ui/block-ai-side-panel-state';
import * as BlockPromptStudioData from '@repo/design-system/ui/block-prompt-studio-data';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockAiSidePanel } from '@repo/design-system/ui/native/styles/block-ai-side-panel';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp, Check, Sparkles, Undo2, X } from 'lucide';

type H = ThemedH<typeof BlockAiSidePanelState.PanelMessage.Type>;
type View = ReturnType<typeof panelView>;

const textOf = (s: { readonly view: object; readonly text: object }) => ({ ...s.view, ...s.text });

/** A word diff as inline text: removed words struck through in red, added words in green. */
const diffText = (h: H, before: string, after: string, key: string) =>
  BlockPromptStudioData.wordDiff(before, after).map((part, i) =>
    part.kind === 'same'
      ? part.text
      : h.text
          .key(`${key}-${i}`)
          .style(
            part.kind === 'del'
              ? {
                  backgroundColor: nativeColor(BlockAiSidePanelData.DIFF.delWash),
                  color: nativeColor(BlockAiSidePanelData.DIFF.delInk),
                  textDecorationLine: 'line-through',
                  textDecorationColor: nativeColor(BlockAiSidePanelData.DIFF.delLine),
                }
              : {
                  backgroundColor: nativeColor(BlockAiSidePanelData.DIFF.addWash),
                  color: nativeColor(BlockAiSidePanelData.DIFF.addInk),
                },
          )
          .children(part.text),
  );

const editBody = (h: H, t: PanelTurn) => {
  const s = blockAiSidePanel(h.reads.theme);
  return t.state === 'dismissed'
    ? h.text.style(textOf(s.editNote)).children('Edit dismissed.')
    : h.text
        .prop('accessibilityLabel', 'Proposed edit')
        .style(textOf(s.diff))
        .children(...diffText(h, t.before, t.after, `diff-${t.id}`));
};

const decision = (h: H, t: PanelTurn) => {
  const s = blockAiSidePanel(h.reads.theme);
  if (t.state === 'pending') {
    return h.view.style(s.decide.view).children(
      AgentKit.textButton(h, {
        label: `Apply the edit to paragraph ${t.edit + 1}`,
        text: 'Apply',
        variant: 'primary',
        icon: Check,
        iconColor: h.reads.theme.onAccent,
        onPress: BlockAiSidePanelState.PanelMessage.Applied({ id: t.id }),
      }).key(`apply-${t.id}`),
      AgentKit.textButton(h, {
        label: `Dismiss the edit to paragraph ${t.edit + 1}`,
        text: 'Dismiss',
        variant: 'outline',
        icon: X,
        onPress: BlockAiSidePanelState.PanelMessage.Dismissed({ id: t.id }),
      }).key(`dismiss-${t.id}`),
    );
  }
  if (t.state === 'applied') {
    return h.view
      .prop('accessibilityLiveRegion', 'polite')
      .style(s.applied.view)
      .children(
        h.view.style(s.appliedText.view).children(
          icon(h, {
            icon: Check,
            size: 14,
            color: nativeColor(BlockAiSidePanelData.DIFF.applied),
          }),
          h.text.style(textOf(s.applied)).children('Applied to the page.'),
        ),
        AgentKit.textButton(h, {
          label: `Undo the edit to paragraph ${t.edit + 1}`,
          text: 'Undo',
          variant: 'ghost',
          icon: Undo2,
          onPress: BlockAiSidePanelState.PanelMessage.Undone({ id: t.id }),
        }).key(`undo-${t.id}`),
      );
  }
  return null;
};

const editCard = (h: H, t: PanelTurn) => {
  const s = blockAiSidePanel(h.reads.theme);
  return h.view.key(`edit-${t.id}`).style(s.edit.view).children(editBody(h, t), decision(h, t));
};

const turnView = (h: H, t: PanelTurn, v: View, model: PanelModel) => {
  const s = blockAiSidePanel(h.reads.theme);
  const live = t === v.last && model.live;
  const count = v.shownWords(t);
  const done = !live && t.shown < 0;
  return h.view
    .key(`turn-${t.id}`)
    .style(s.turn.view)
    .children(
      h.view
        .style(s.said.view)
        .children(
          t.quote !== '' && h.text.style({ ...textOf(s.quote) }).children(`“${t.quote}”`),
          h.text.style(textOf(s.question)).children(t.question),
        ),
      live && v.thinking
        ? h.view
            .prop('accessibilityLiveRegion', 'polite')
            .style(s.thinking.view)
            .children(
              icon(h, { icon: Sparkles, size: 14, color: h.reads.theme.accent }),
              h.text.style(textOf(s.thinking)).children('Reading the page'),
            )
        : h.text
            .style(textOf(s.reply))
            .children(
              BlockAiSidePanelData.replyWords(t.reply).slice(0, count).join(''),
              ...(live ? [AgentKit.caret(h)] : []),
            ),
      done && t.edit >= 0 && editCard(h, t),
      !live && t.shown >= 0 && h.text.style(textOf(s.stopped)).children('Stopped.'),
    );
};

export const introView = (h: H) => {
  const s = blockAiSidePanel(h.reads.theme);
  return h.text
    .style(textOf(s.intro))
    .children('Fern reads only this page. Ask a question, or select a passage and ask about it.');
};

export const turnsView = (h: H, model: PanelModel, v: View) =>
  model.turns.map((t) => turnView(h, t, v, model));

const suggestion = (h: H, text: string, model: PanelModel) => {
  const s = blockAiSidePanel(h.reads.theme);
  const on = model.asked === text;
  return Pressable(h, {
    onPress: model.live ? undefined : BlockAiSidePanelState.PanelMessage.Suggested({ text }),
    props: { disabled: model.live },
  })
    .key(`suggest-${text}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', text)
    .prop('accessibilityState', { selected: on, disabled: model.live })
    .style({
      ...s.suggestion.view,
      backgroundColor: on ? h.reads.theme.press : `${h.reads.theme.press}66`,
      height: undefined,
      minHeight: 36,
      ...(model.live ? s.suggestionOff.view : {}),
    })
    .children(h.text.style(s.suggestion.text).children(text));
};

export const composer = (h: H, model: PanelModel) => {
  const s = blockAiSidePanel(h.reads.theme);
  const tf = textField(h.reads.theme);
  const empty = model.draft.trim() === '';
  return h.view.style(s.composer.view).children(
    h.view
      .prop('accessibilityRole', 'radiogroup')
      .prop('accessibilityLabel', 'Suggestions')
      .style(s.suggestions.view)
      .children(BlockAiSidePanelData.SUGGESTIONS.map((text) => suggestion(h, text, model))),
    model.context !== '' &&
      h.view.style(s.context.view).children(
        h.text
          .prop('numberOfLines', 1)
          .style({ ...s.contextText.view, ...s.context.text })
          .children(`About: “${model.context}”`),
        AgentKit.iconButton(h, {
          variant: 'ghost',
          px: 6,
          label: 'Clear the selected passage',
          onPress: BlockAiSidePanelState.PanelMessage.ClearContext(),
        }).children(icon(h, { icon: X, size: 12, color: h.reads.theme.fgMuted })),
      ),
    h.view.style(s.form.view).children(
      h.input
        .prop(
          'accessibilityLabel',
          model.context === '' ? 'Ask about this page' : 'Ask about the selected passage',
        )
        .prop(
          'placeholder',
          model.context === '' ? 'Ask about this page' : 'Ask about the selection',
        )
        .prop('placeholderTextColor', tf.field.placeholderTextColor)
        .prop('returnKeyType', 'send')
        .value(model.draft)
        .style({ ...tf.field.view, ...tf.field.text, ...s.field.view, ...s.field.text })
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAiSidePanelState.PanelMessage.Typed({ value }),
        )
        .on('submit', () => BlockAiSidePanelState.PanelMessage.Submitted()),
      AgentKit.iconButton(h, {
        variant: 'primary',
        px: 10,
        label: model.live ? 'Stop the reply' : 'Send',
        onPress: model.live
          ? BlockAiSidePanelState.PanelMessage.Stopped()
          : BlockAiSidePanelState.PanelMessage.Submitted(),
        disabled: !model.live && empty,
      })
        .key('send')
        .children(
          model.live
            ? AgentKit.stopGlyph(h, h.reads.theme.onAccent)
            : icon(h, { icon: ArrowUp, size: 16, color: h.reads.theme.onAccent }),
        ),
    ),
  );
};
