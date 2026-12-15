import { Pressable } from '@effect/ui-native/kit';
import * as BlockAgentApprovalsData from '@repo/design-system/ui/block-agent-approvals-data';
import type { Answer, Request } from '@repo/design-system/ui/block-agent-approvals-data';
import * as BlockAgentApprovalsState from '@repo/design-system/ui/block-agent-approvals-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { blockAgentApprovals } from '@repo/design-system/ui/native/styles/block-agent-approvals';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronUp, CircleCheck, CircleX, ShieldCheck, X } from 'lucide';

type H = ThemedH<typeof BlockAgentApprovalsState.BlockAgentApprovalsMessage.Type>;

export type Rule = { readonly id: number; readonly tool: string; readonly scope: string };

/** A press target with a role and a label: a tap sends `message`. */
export const touch = (
  h: H,
  message: typeof BlockAgentApprovalsState.BlockAgentApprovalsMessage.Type,
  label: string,
  role: 'button' | 'checkbox' = 'button',
) =>
  Pressable(h, { onPress: message, props: { pressedStyle: { opacity: 0.85 } } })
    .prop('accessible', true)
    .prop('accessibilityRole', role)
    .prop('accessibilityLabel', label);

/** The header's button: it shows and hides the rules that let a tool run without asking. */
export const rulesToggle = (h: H, count: number, open: boolean) => {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  return touch(
    h,
    BlockAgentApprovalsState.BlockAgentApprovalsMessage.Rules(),
    `Allow rules, ${count}`,
  )
    .key('rules-toggle')
    .prop('accessibilityState', { expanded: open })
    .style({
      ...chrome.button.view,
      ...chrome.h9.view,
      ...chrome.roundedLg.view,
      ...chrome.outline.view,
      alignSelf: 'flex-start',
    })
    .children(
      h.text
        .style({ ...chrome.button.text, ...chrome.outline.text, ...chrome.semibold.text })
        .children('Allow rules'),
      h.text.style({ ...chrome.button.text, color: theme.fgMuted }).children(String(count)),
      icon(h, { icon: open ? ChevronUp : ChevronDown, size: 14, color: theme.fgMuted }),
    );
};

export const rulesList = (h: H, rules: ReadonlyArray<Rule>) => {
  const { theme } = h.reads;
  const s = blockAgentApprovals(theme);
  return h.view
    .key('rules')
    .prop('accessibilityLabel', 'Allow rules')
    .style(s.rules.view)
    .children(
      rules.length === 0
        ? h.view
            .key('none')
            .style(s.ruleEmpty.view)
            .children(
              h.text.style(s.ruleEmpty.text).children('No rules yet. Every request asks first.'),
            )
        : rules.map((r, index) =>
            h.view
              .key(`rule-${r.id}`)
              .style({ ...s.rule.view, ...(index === rules.length - 1 && s.rule.last) })
              .children(
                icon(h, { icon: ShieldCheck, size: 16, color: theme.successFg }),
                h.text
                  .style(s.ruleText.text)
                  .children(
                    h.text.style(s.ruleTool.text).children(r.tool),
                    ` runs without asking for ${r.scope}`,
                  ),
                touch(
                  h,
                  BlockAgentApprovalsState.BlockAgentApprovalsMessage.RemoveRule({ id: r.id }),
                  `Remove the rule for ${r.tool}`,
                )
                  .style(s.iconButton.view)
                  .children(icon(h, { icon: X, size: 14, color: theme.fgMuted })),
              ),
          ),
    );
};

/** The requests that wait behind the one in front: tap one to bring it forward. */
export const queueList = (h: H, others: ReadonlyArray<Request>) => {
  const s = blockAgentApprovals(h.reads.theme);
  return h.view
    .key('queue')
    .prop('accessibilityLabel', 'Waiting requests')
    .style(s.queue.view)
    .children(
      others.map((r) =>
        touch(
          h,
          BlockAgentApprovalsState.BlockAgentApprovalsMessage.Select({ id: r.id }),
          `${r.title}, ${r.agent}, ${r.ago}, ${BlockAgentApprovalsData.RISK[r.risk].label}`,
        )
          .key(`queue-${r.id}`)
          .style(s.queueRow.view)
          .children(
            h.view.prop('accessible', false).style({
              ...s.queueDot.view,
              backgroundColor: nativeColor(BlockAgentApprovalsData.RISK[r.risk].dot),
            }),
            h.view
              .style(s.queueCopy.view)
              .children(
                h.text.prop('numberOfLines', 1).style(s.queueTitle.text).children(r.title),
                h.text.style(s.queueSub.text).children(`${r.agent}, ${r.ago}`),
              ),
            h.text
              .style({
                ...s.queueRisk.text,
                color: nativeColor(BlockAgentApprovalsData.RISK[r.risk].ink),
              })
              .children(BlockAgentApprovalsData.RISK[r.risk].label),
          ),
      ),
    );
};

/** The answers: one is settling or settled, and Undo takes it back. */
export const answeredList = (h: H, answered: ReadonlyArray<Answer>) => {
  const { theme } = h.reads;
  const s = blockAgentApprovals(theme);
  return h.view
    .key('answered')
    .style(s.answered.view)
    .children(
      h.text.style(s.answeredHead.text).children('Answered'),
      answered.map((a) => {
        const r = BlockAgentApprovalsData.requestById(a.id);
        const pending = a.left > 0;
        const ok = a.decision === 'approved';
        const ink = ok ? theme.successFg : nativeColor(BlockAgentApprovalsData.RISK.high.ink);
        return h.view
          .key(`answered-${a.id}`)
          .style(s.answer.view)
          .children(
            pending
              ? spinner(h, { size: 'sm', label: BlockAgentApprovalsData.answerWord(a) })
              : icon(h, { icon: ok ? CircleCheck : CircleX, size: 16, color: ink }),
            h.text.prop('numberOfLines', 1).style(s.answerTitle.text).children(r.title),
            h.text
              .style({ ...s.answerWord.text, color: pending ? theme.fgMuted : ink })
              .children(BlockAgentApprovalsData.answerWord(a)),
            touch(
              h,
              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Undo({ id: a.id }),
              `Undo: ${r.title}`,
            )
              .style(s.undo.view)
              .children(h.text.style(s.undo.text).children('Undo')),
          );
      }),
    );
};

/** The line at the foot: what was just answered, or that answers are on their way. Touch has no keys to list. */
export const footerLine = (busy: boolean, note: string) => (busy ? 'Sending answers' : note);

export const footer = (h: H, line: string) => {
  const s = blockAgentApprovals(h.reads.theme);
  return h.view
    .key('footer')
    .style(s.footer.view)
    .children(
      h.text.prop('accessibilityLiveRegion', 'polite').style(s.footerText.text).children(line),
    );
};
