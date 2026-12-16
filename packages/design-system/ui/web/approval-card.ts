import { defaultApprovalQuestions } from '@repo/design-system/ui/approval-card-options';
import type { ApprovalCardOptions } from '@repo/design-system/ui/approval-card-options';
import * as ApprovalCardState from '@repo/design-system/ui/approval-card-state';
import { approvalCard as approvalCardStyles } from '@repo/design-system/ui/styles/approval-card';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const Control = Html.component(ApprovalCardState.approvalCardSpec).make({
  ...ApprovalCardState.approvalCardState,
  view: (h, model) => {
    const { questions, className } = h.props;
    const { qi, answers, custom, sent } = model;
    const question = questions[qi];
    const last = qi === questions.length - 1;
    const selected = answers[String(qi)] ?? [];
    const answered = ApprovalCardState.hasAnswer(model, qi);
    const s = approvalCardStyles;
    const body =
      question === undefined
        ? null
        : h.div
            .key(`q-${qi}`)
            .class(css(s.body))
            .children(
              h.span.class(css(s.question)).children(question.q),
              h.div
                .class(css(s.options))
                .attr('role', question.type === 'radio' ? 'radiogroup' : 'group')
                .attr('aria-label', question.q)
                .children(
                  question.options.map((option, i) => {
                    const on = selected.includes(i);
                    return h.button
                      .key(String(i))
                      .attr('type', 'button')
                      .attr('role', question.type === 'radio' ? 'radio' : 'checkbox')
                      .attr('aria-checked', on ? 'true' : 'false')
                      .class(css(s.option))
                      .on('click', ApprovalCardState.ApprovalMessage.Picked({ index: i }))
                      .children(
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(
                            css(
                              s.mark,
                              question.type === 'radio' ? s.markRound : s.markSquare,
                              on && s.markOn,
                            ),
                          )
                          .children(
                            on &&
                              (question.type === 'radio' ? h.span.class(css(s.markDot)) : '\u2713'),
                          ),
                        h.span.class(css(s.optionText, on && s.optionTextOn)).children(option),
                      );
                  }),
                  h.label
                    .key('custom')
                    .class(css(s.customRow))
                    .children(
                      h.span.attr('aria-hidden', 'true').class(css(s.spacer)),
                      h.input
                        .value(custom[String(qi)] ?? '')
                        .attr('placeholder', 'Type something')
                        .attr('aria-label', 'Custom answer')
                        .class(css(s.customInput))
                        .on('input', ({ value }) =>
                          ApprovalCardState.ApprovalMessage.CustomTyped({ value }),
                        ),
                    ),
                ),
            );
    const sentView = h.div
      .key('sent')
      .attr('role', 'status')
      .class(css(s.sent))
      .children(
        h.span.attr('aria-hidden', 'true').class(css(s.sentIcon)).children('\u2713'),
        h.span.class(css(s.sentTitle)).children('Answers sent'),
        h.button
          .attr('type', 'button')
          .class(css(s.restart))
          .on('click', ApprovalCardState.ApprovalMessage.Restarted())
          .children('Start over'),
      );
    return h.div.class(css(s.root), className).children(
      sent ? sentView : body,
      h.div.class(css(s.footer)).children(
        h.span.class(css(s.pager)).children(
          h.button
            .attr('type', 'button')
            .attr('aria-label', 'Previous')
            .disabled(qi === 0 || sent)
            .class(css(s.step, (qi === 0 || sent) && s.disabled))
            .on('click', ApprovalCardState.ApprovalMessage.Stepped({ delta: -1 }))
            .children('\u2039'),
          h.span.class(css(s.dots)).children(
            questions.map((_, i) =>
              h.button
                .key(String(i))
                .attr('type', 'button')
                .attr('aria-label', `Go to question ${i + 1}`)
                .attr('aria-current', i === qi && !sent ? 'step' : undefined)
                .disabled(sent)
                .class(css(s.dotHit))
                .on('click', ApprovalCardState.ApprovalMessage.Went({ to: i }))
                .children(
                  h.span.class(
                    css(s.dot, (sent || i < qi) && s.dotDone, i === qi && !sent && s.dotCurrent),
                  ),
                ),
            ),
          ),
          h.button
            .attr('type', 'button')
            .attr('aria-label', 'Next')
            .disabled(last || sent)
            .class(css(s.step, (last || sent) && s.disabled))
            .on('click', ApprovalCardState.ApprovalMessage.Stepped({ delta: 1 }))
            .children('\u203A'),
        ),
        !sent &&
          h.button
            .key('send')
            .attr('type', 'button')
            .attr('aria-label', last ? 'Send answers' : 'Next question')
            .disabled(!answered)
            .class(css(s.send, !answered && s.sendOff))
            .on('click', ApprovalCardState.ApprovalMessage.SendPressed())
            .children('\u2191'),
      ),
    );
  },
});

/**
 * Human-in-the-loop questions the agent asks before it acts: one at a time, a
 * dot pager shows progress, a radio pick advances after a short pause, and the
 * arrow sends the answers on the last question.
 */
export function approvalCard<M>(h: Html.H<M>, options: ApprovalCardOptions<M> = {}) {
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
