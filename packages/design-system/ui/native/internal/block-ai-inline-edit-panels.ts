import { Pressable } from '@effect/ui-native/kit';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiInlineEditData from '@repo/design-system/ui/block-ai-inline-edit-data';
import * as BlockAiInlineEditState from '@repo/design-system/ui/block-ai-inline-edit-state';
import type {
  InlineEditModel,
  InlineEditView,
} from '@repo/design-system/ui/block-ai-inline-edit-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockAiInlineEdit } from '@repo/design-system/ui/native/styles/block-ai-inline-edit';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Sparkles, X } from 'lucide';

type H = ThemedH<typeof BlockAiInlineEditState.InlineEditMessage.Type>;
type Style = Parameters<H['input']['style']>[0];

/** A text field on the design system's field style, drawn on the page color. */
export const field = (h: H, extra: Style) => {
  const tf = textField(h.reads.theme);
  return h.input
    .prop('placeholderTextColor', tf.field.placeholderTextColor)
    .style({ ...tf.field.view, ...tf.field.text, ...tf.regular.view, ...extra });
};

/** The prompt that opens under the selection: a field, and a list of rewrite styles. */
export const prompt = (h: H, model: InlineEditModel, v: InlineEditView) => {
  const s = blockAiInlineEdit(h.reads.theme);
  const { theme } = h.reads;
  const what = `Ask for a change to ${AgentKit.plural(v.hi - v.lo + 1, 'sentence')}`;
  return h.view
    .key('panel-prompt')
    .style(s.panel.view)
    .children(
      h.view.style(s.promptRow.view).children(
        icon(h, { icon: Sparkles, size: 16, color: theme.accent }),
        field(h, { ...s.promptField.view, ...s.promptField.text })
          .prop('accessibilityLabel', what)
          .prop('placeholder', what)
          .prop('autoFocus', true)
          .prop('returnKeyType', 'send')
          .value(model.instruction)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockAiInlineEditState.InlineEditMessage.Typed({ value }),
          )
          .on('submit', () => BlockAiInlineEditState.InlineEditMessage.Submitted()),
        InternalAgentKit.iconButton(h, {
          variant: 'ghost',
          px: 8,
          label: 'Close the prompt',
          onPress: BlockAiInlineEditState.InlineEditMessage.Closed(),
        })
          .key('close')
          .children(icon(h, { icon: X, size: 16, color: theme.fgMuted })),
      ),
      h.view.style(s.styles.view).children(
        BlockAiInlineEditData.STYLES.map((st, i) =>
          Pressable(h, {
            onPress: BlockAiInlineEditState.InlineEditMessage.Chose({ style: i }),
            props: { pressedStyle: { opacity: 0.7 } },
          })
            .key(`style-${i}`)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `${st.name}: ${st.hint}`)
            .style(s.styleButton.view)
            .children(
              h.text.style(s.styleButton.text).children(st.name),
              h.text.style(s.styleHint.text).children(st.hint),
            ),
        ),
      ),
    );
};

/** The bar under a paragraph: the review of a rewrite, or what was rewritten with Undo. */
export const bar = (h: H, model: InlineEditModel, v: InlineEditView) => {
  const s = blockAiInlineEdit(h.reads.theme);
  const { theme } = h.reads;
  const { review } = v;
  if (review !== null) {
    return h.view
      .key('panel-review')
      .style(s.bar.view)
      .children(
        h.text
          .style({ ...s.barText.view, ...s.barText.text })
          .children(
            v.streaming
              ? `Rewriting ${AgentKit.plural(review.indices.length, 'sentence')}`
              : 'Accept or reject each change, or all at once',
          ),
        h.view.style(s.barButtons.view).children(
          v.streaming
            ? InternalAgentKit.textButton(h, {
                label: 'Stop',
                variant: 'outline',
                onPress: BlockAiInlineEditState.InlineEditMessage.Stopped(),
              })
            : [
                InternalAgentKit.textButton(h, {
                  label: 'Discard',
                  variant: 'outline',
                  onPress: BlockAiInlineEditState.InlineEditMessage.Discarded(),
                }).key('discard'),
                InternalAgentKit.textButton(h, {
                  label: v.pending > 1 ? `Accept all ${v.pending} changes` : 'Accept the change',
                  text: 'Accept all',
                  variant: 'primary',
                  onPress: BlockAiInlineEditState.InlineEditMessage.AcceptedAll(),
                }).key('accept-all'),
              ],
        ),
      );
  }
  if (model.summary === '') {
    return null;
  }
  return h.view
    .key('panel-summary')
    .style(s.bar.view)
    .children(
      h.view
        .style(s.barText.view)
        .children(
          icon(h, { icon: Check, size: 16, color: nativeColor(BlockAiInlineEditData.MARK.done) }),
          h.text.style({ ...s.barText.text, ...s.barTextOn.text }).children(model.summary),
        ),
      h.view.style(s.barButtons.view).children(
        InternalAgentKit.textButton(h, {
          label: 'Undo the rewrite',
          text: 'Undo',
          variant: 'ghost',
          onPress: BlockAiInlineEditState.InlineEditMessage.Undone(),
        }).key('undo'),
        InternalAgentKit.iconButton(h, {
          variant: 'ghost',
          px: 8,
          label: 'Dismiss',
          onPress: BlockAiInlineEditState.InlineEditMessage.Dismissed(),
        })
          .key('dismiss')
          .children(icon(h, { icon: X, size: 16, color: theme.fgMuted })),
      ),
    );
};
