import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { defaultApprovalQuestions } from '@repo/design-system/ui/approval-card-options';
import type { ApprovalCardOptions } from '@repo/design-system/ui/approval-card-options';
import * as ApprovalCardState from '@repo/design-system/ui/approval-card-state';
import { approvalCard as approvalCardStyles } from '@repo/design-system/ui/native/styles/approval-card';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...ApprovalCardState.approvalCardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ApprovalCardState.approvalCardState,
  view: (h, model) => {
    const { questions, className } = h.props;
    const { qi, answers, custom, sent } = model;
    const question = questions[qi];
    const last = qi === questions.length - 1;
    const selected = answers[String(qi)] ?? [];
    const answered = ApprovalCardState.hasAnswer(model, qi);
    const s = approvalCardStyles(h.reads.theme);
    const press = (
      message: typeof ApprovalCardState.ApprovalMessage.Type,
      label: string,
      disabled = false,
    ) =>
      Pressable(h, { onPress: message, props: { disabled } })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled });
    const glyph = (value: string, style: object) => h.text.style(style).children(value);
    const body =
      question === undefined
        ? null
        : h.view
            .key(`q-${qi}`)
            .style(s.body.view)
            .children(
              h.text.style(s.question.text).children(question.q),
              h.view.style(s.options.view).children(
                question.options.map((option, i) => {
                  const on = selected.includes(i);
                  return Pressable(h, {
                    onPress: ApprovalCardState.ApprovalMessage.Picked({ index: i }),
                  })
                    .key(String(i))
                    .prop('accessible', true)
                    .prop('accessibilityRole', question.type === 'radio' ? 'radio' : 'checkbox')
                    .prop('accessibilityLabel', option)
                    .prop('accessibilityState', { checked: on })
                    .style(s.option.view)
                    .children(
                      h.view
                        .style({
                          ...s.mark.view,
                          ...(question.type === 'radio' ? s.markRound.view : s.markSquare.view),
                          ...(on && s.markOn.view),
                        })
                        .children(
                          on &&
                            (question.type === 'radio'
                              ? h.view.style(s.markDot.view)
                              : glyph('\u2713', s.mark.text)),
                        ),
                      h.text
                        .style({ ...s.optionText.text, ...(on && s.optionTextOn.text) })
                        .children(option),
                    );
                }),
                h.view
                  .key('custom')
                  .style(s.customRow.view)
                  .children(
                    h.view.style(s.spacer.view),
                    h.input
                      .value(custom[String(qi)] ?? '')
                      .prop('placeholder', 'Type something')
                      .prop('placeholderTextColor', h.reads.theme.fgMuted)
                      .prop('accessibilityLabel', 'Custom answer')
                      .style({ ...s.customInput.view, ...s.customInput.text })
                      .on('input', ({ value }: { value: string }) =>
                        ApprovalCardState.ApprovalMessage.CustomTyped({ value }),
                      ),
                  ),
              ),
            );
    const sentView = h.view
      .key('sent')
      .prop('accessibilityLiveRegion', 'polite')
      .style(s.sent.view)
      .children(
        h.view.style(s.sentIcon.view).children(glyph('\u2713', s.sentIcon.text)),
        h.text.style(s.sentTitle.text).children('Answers sent'),
        press(ApprovalCardState.ApprovalMessage.Restarted(), 'Start over')
          .style(s.restart.view)
          .children(h.text.style(s.restart.text).children('Start over')),
      );
    const stepOff = (off: boolean) => ({ ...s.step.view, ...(off && s.disabled.view) });
    return h.view
      .prop('className', className)
      .style(s.root.view)
      .children(
        sent ? sentView : body,
        h.view.style(s.footer.view).children(
          h.view.style(s.pager.view).children(
            press(
              ApprovalCardState.ApprovalMessage.Stepped({ delta: -1 }),
              'Previous',
              qi === 0 || sent,
            )
              .style(stepOff(qi === 0 || sent))
              .children(glyph('\u2039', s.step.text)),
            h.view.style(s.dots.view).children(
              questions.map((_, i) =>
                press(
                  ApprovalCardState.ApprovalMessage.Went({ to: i }),
                  `Go to question ${i + 1}`,
                  sent,
                )
                  .key(String(i))
                  .style(s.dotHit.view)
                  .children(
                    h.view.style({
                      ...s.dot.view,
                      ...((sent || i < qi) && s.dotDone.view),
                      ...(i === qi && !sent && s.dotCurrent.view),
                    }),
                  ),
              ),
            ),
            press(ApprovalCardState.ApprovalMessage.Stepped({ delta: 1 }), 'Next', last || sent)
              .style(stepOff(last || sent))
              .children(glyph('\u203A', s.step.text)),
          ),
          !sent &&
            press(
              ApprovalCardState.ApprovalMessage.SendPressed(),
              last ? 'Send answers' : 'Next question',
              !answered,
            )
              .key('send')
              .style({ ...s.send.view, ...(!answered && s.sendOff.view) })
              .children(glyph('\u2191', { ...s.send.text, ...(!answered && s.sendOff.text) })),
        ),
      );
  },
});

/**
 * Human-in-the-loop questions the agent asks before it acts: one at a time, a
 * dot pager shows progress, a radio pick advances after a short pause, and the
 * arrow sends the answers on the last question.
 */
export function approvalCard<M>(h: ThemedH<M>, options: ApprovalCardOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      questions: options.questions ?? defaultApprovalQuestions,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Submitted: ({ answers }) => options.onSubmit?.(ApprovalCardState.toNumberedAnswers(answers)),
    },
  });
}
