import * as Native from '@effect/ui-native/Native';
import * as BlockAgentApprovalsData from '@repo/design-system/ui/block-agent-approvals-data';
import type { Request } from '@repo/design-system/ui/block-agent-approvals-data';
import type { BlockAgentApprovalsOptions } from '@repo/design-system/ui/block-agent-approvals-options';
import * as BlockAgentApprovalsState from '@repo/design-system/ui/block-agent-approvals-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as BlockApprovalsParts from '@repo/design-system/ui/native/internal/block-approvals-parts';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  blockAgentApprovals as blockAgentApprovalsStyles,
  blockAgentApprovalsNative,
} from '@repo/design-system/ui/native/styles/block-agent-approvals';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleCheck, Pencil, Sparkles, SquareTerminal } from 'lucide';

const Control = Native.component({
  ...BlockAgentApprovalsState.blockAgentApprovalsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentApprovalsState.blockAgentApprovalsState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockAgentApprovalsStyles(theme);
    const over = blockAgentApprovalsNative(theme);
    const s = {
      ...own,
      topRow: { ...own.topRow, view: { ...own.topRow.view, ...over.topRow.view } },
      argLabel: { ...own.argLabel, text: { ...own.argLabel.text, ...over.argLabel.text } },
      actions: { ...own.actions, view: { ...own.actions.view, ...over.actions.view } },
    };
    const chrome = blockChrome(theme);
    const field = textField(theme);
    const { current, others, busy, editedValue } =
      BlockAgentApprovalsState.blockAgentApprovalsView(model);
    const look = (kind: 'ghostOnFg' | 'outline' | 'primary', rounded = false) => ({
      view: {
        ...chrome.button.view,
        ...chrome.h9.view,
        ...(rounded && chrome.roundedLg.view),
        ...chrome[kind].view,
      },
      text: { ...chrome.button.text, ...chrome[kind].text, ...chrome.semibold.text },
    });

    const detail = (r: Request) => {
      const risk = BlockAgentApprovalsData.RISK[r.risk];
      const deny = look('ghostOnFg');
      const approve = look('primary');
      return h.view
        .key(`detail-${r.id}`)
        .prop('accessibilityLabel', `Request: ${r.title}`)
        .style(s.detail.view)
        .children(
          h.view.style(s.topRow.view).children(
            h.text
              .style(s.who.text)
              .children(h.text.style(s.whoName.text).children(r.agent), ` on ${r.model}, ${r.ago}`),
            h.view
              .prop('accessible', true)
              .prop('accessibilityLabel', risk.label)
              .style({
                ...s.pill.view,
                backgroundColor: nativeColor(risk.pill),
                borderColor: nativeColor(risk.ring),
              })
              .children(
                icon(h, { icon: risk.icon, size: 12, color: nativeColor(risk.ink) }),
                h.text
                  .style({ ...s.pillText.text, color: nativeColor(risk.ink) })
                  .children(risk.label),
              ),
          ),
          h.text.prop('accessibilityRole', 'header').style(s.request.text).children(r.title),
          h.view
            .style(s.tool.view)
            .children(
              icon(h, { icon: SquareTerminal, size: 14, color: theme.fgMuted }),
              h.text
                .prop('accessibilityLabel', `Tool: ${r.tool}`)
                .style(s.toolText.text)
                .children(r.tool),
            ),
          h.view
            .style(s.why.view)
            .children(
              icon(h, { icon: Sparkles, size: 14, color: theme.accent }),
              h.text
                .prop('accessibilityLabel', `Why the agent asks: ${r.why}`)
                .style(s.whyText.text)
                .children(r.why),
            ),
          h.view
            .prop('accessibilityLabel', `Arguments for ${r.tool}`)
            .style(s.args.view)
            .children(
              r.args.map((a) => {
                const key = `${r.id}:${a.label}`;
                const value = editedValue(r, a.label, a.value);
                return h.view
                  .key(key)
                  .style(s.arg.view)
                  .children(
                    h.text.style(s.argLabel.text).children(a.label),
                    model.editing === key
                      ? h.view.style(s.field.view).children(
                          h.input
                            .key(`input-${key}`)
                            .value(model.draft)
                            .prop('accessibilityLabel', `${a.label} for ${r.tool}`)
                            .prop('autoFocus', true)
                            .prop('autoCorrect', false)
                            .prop('placeholderTextColor', field.field.placeholderTextColor)
                            .style({
                              ...field.field.view,
                              ...field.field.text,
                              ...field.sm.view,
                              ...s.input.view,
                              ...s.input.text,
                            })
                            .on('input', ({ value: typed }: { readonly value: string }) =>
                              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Typed({
                                value: typed,
                              }),
                            )
                            .on(
                              'submit',
                              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Commit(),
                            )
                            .on(
                              'blur',
                              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Commit(),
                            ),
                        )
                      : h.view.style(s.argValue.view).children(
                          h.text
                            .prop('numberOfLines', 1)
                            .style({
                              ...s.argText.text,
                              ...(model.edits[key] !== undefined && s.argEdited.text),
                            })
                            .children(value),
                          a.editable &&
                            BlockApprovalsParts.touch(
                              h,
                              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Edit({
                                key,
                                value,
                              }),
                              `Edit ${a.label.toLowerCase()}`,
                            )
                              .style({
                                ...s.smallButton.view,
                                minWidth: 44,
                                justifyContent: 'center',
                              })
                              .children(
                                icon(h, { icon: Pencil, size: 14, color: theme.fgMuted }),
                                h.text.style(s.smallButton.text).children('Edit'),
                              ),
                        ),
                  );
              }),
            ),
          h.view.style(s.actions.view).children(
            BlockApprovalsParts.touch(
              h,
              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Answer({ decision: 'denied' }),
              'Deny',
            )
              .key('deny')
              .style(deny.view)
              .children(h.text.style(deny.text).children('Deny')),
            h.view.style(s.group.view).children(
              dropdownMenu(h, {
                key: 'approvals-always',
                trigger: { label: 'Always allow', variant: 'outline' },
                nodes: [
                  MenuNodes.menuLabel({}, `Approve and stop asking about ${r.tool}`),
                  MenuNodes.menuItem(
                    {
                      value: 'agent',
                      onSelect: () =>
                        BlockAgentApprovalsState.BlockAgentApprovalsMessage.Always({
                          scope: 'agent',
                        }),
                    },
                    `For ${r.agent}`,
                  ),
                  MenuNodes.menuItem(
                    {
                      value: 'all',
                      onSelect: () =>
                        BlockAgentApprovalsState.BlockAgentApprovalsMessage.Always({
                          scope: 'all',
                        }),
                    },
                    'For every agent',
                  ),
                ],
              }),
              BlockApprovalsParts.touch(
                h,
                BlockAgentApprovalsState.BlockAgentApprovalsMessage.Answer({
                  decision: 'approved',
                }),
                'Approve',
              )
                .key('approve')
                .style(approve.view)
                .children(
                  icon(h, { icon: Check, size: 16, color: theme.onAccent }),
                  h.text.style(approve.text).children('Approve'),
                ),
            ),
          ),
        );
    };

    const empty = h.view
      .key('empty')
      .style(s.empty.view)
      .children(
        icon(h, { icon: CircleCheck, size: 24, color: theme.successFg }),
        h.text
          .prop('accessibilityRole', 'header')
          .style(s.emptyTitle.text)
          .children('Nothing is waiting'),
        h.text
          .style(s.emptyText.text)
          .children('Every request has an answer. Undo one below to see it again.'),
      );

    const line = BlockApprovalsParts.footerLine(busy, model.note);
    return h.view
      .key('agent-approvals')
      .style(chrome.card.view)
      .children(
        h.view
          .style(s.header.view)
          .children(
            h.view
              .style(s.headerText.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(s.title.text)
                  .children('Approvals'),
                h.text.style(s.sub.text).children(`${model.order.length} waiting for a decision`),
              ),
            BlockApprovalsParts.rulesToggle(h, model.rules.length, model.rulesOpen),
          ),
        model.rulesOpen && BlockApprovalsParts.rulesList(h, model.rules),
        current === undefined ? empty : detail(current),
        others.length !== 0 && BlockApprovalsParts.queueList(h, others),
        model.answered.length !== 0 && BlockApprovalsParts.answeredList(h, model.answered),
        line !== '' && BlockApprovalsParts.footer(h, line),
      );
  },
});

/**
 * An approval queue: read what an agent wants to do and why, edit its
 * arguments, then approve or deny each request. Undo takes an answer back,
 * even while it is still being sent, and the request returns to its place in
 * the queue.
 */
export function blockAgentApprovals<M>(h: ThemedH<M>, options: BlockAgentApprovalsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.beatMs === undefined ? {} : { beatMs: options.beatMs }),
    },
  });
}
