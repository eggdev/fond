import * as BlockAgentApprovalsData from '@repo/design-system/ui/block-agent-approvals-data';
import type { Request } from '@repo/design-system/ui/block-agent-approvals-data';
import type { BlockAgentApprovalsOptions } from '@repo/design-system/ui/block-agent-approvals-options';
import * as BlockAgentApprovalsState from '@repo/design-system/ui/block-agent-approvals-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockAgentApprovals as styles } from '@repo/design-system/ui/styles/block-agent-approvals';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockAgentApprovalsWeb as web } from '@repo/design-system/ui/web/internal/block-agent-approvals.stylex';
import * as BlockApprovalsFocus from '@repo/design-system/ui/web/internal/block-approvals-focus';
import * as BlockApprovalsParts from '@repo/design-system/ui/web/internal/block-approvals-parts';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, CircleCheck, Pencil, Sparkles, SquareTerminal } from 'lucide';

const KBD_ON_ACCENT_WEB = {
  backgroundColor: BlockAgentApprovalsData.KBD_ON_ACCENT.background,
  borderColor: BlockAgentApprovalsData.KBD_ON_ACCENT.border,
  color: 'var(--on-accent)',
};

const Control = Html.component(BlockAgentApprovalsState.blockAgentApprovalsSpec).make({
  ...BlockAgentApprovalsState.blockAgentApprovalsState,
  view: (h, model) => {
    const { current, others, busy, editedValue } =
      BlockAgentApprovalsState.blockAgentApprovalsView(model);

    const detail = (r: Request) => {
      const risk = BlockAgentApprovalsData.RISK[r.risk];
      return h.section
        .key(`detail-${r.id}`)
        .attr('aria-label', `Request: ${r.title}`)
        .attr('data-focus', 'detail')
        .attr('tabindex', '-1')
        .class(BlockApprovalsParts.css(styles.detail, web.detail))
        .children(
          h.div.class(BlockApprovalsParts.css(styles.topRow)).children(
            h.p
              .class(BlockApprovalsParts.css(styles.who))
              .children(
                h.span.class(BlockApprovalsParts.css(styles.whoName)).children(r.agent),
                ` on ${r.model}, ${r.ago}`,
              ),
            h.span
              .class(BlockApprovalsParts.css(styles.pill, styles.pillText))
              .style({ backgroundColor: risk.pill, borderColor: risk.ring, color: risk.ink })
              .children(icon(h, { icon: risk.icon, size: 12 }), risk.label),
          ),
          h.h3.class(BlockApprovalsParts.css(styles.request, web.tight)).children(r.title),
          h.p.class(BlockApprovalsParts.css(styles.tool)).children(
            icon(h, {
              icon: SquareTerminal,
              size: 14,
              className: BlockApprovalsParts.css(styles.count),
            }),
            h.span.class(BlockApprovalsParts.css(blockChromeWeb.srOnly)).children('Tool: '),
            h.span.class(BlockApprovalsParts.css(styles.toolText)).children(r.tool),
          ),
          h.p.class(BlockApprovalsParts.css(styles.why)).children(
            icon(h, {
              icon: Sparkles,
              size: 14,
              className: BlockApprovalsParts.css(styles.sparkle),
            }),
            h.span
              .class(BlockApprovalsParts.css(styles.whyText))
              .children(
                h.span
                  .class(BlockApprovalsParts.css(blockChromeWeb.srOnly))
                  .children('Why the agent asks: '),
                r.why,
              ),
          ),
          h.dl
            .attr('aria-label', `Arguments for ${r.tool}`)
            .class(BlockApprovalsParts.css(styles.args))
            .children(
              r.args.map((a) => {
                const key = `${r.id}:${a.label}`;
                const value = editedValue(r, a.label, a.value);
                return h.div
                  .key(key)
                  .class(BlockApprovalsParts.css(styles.arg))
                  .children(
                    h.dt.class(BlockApprovalsParts.css(styles.argLabel)).children(a.label),
                    model.editing === key
                      ? h.dd.class(BlockApprovalsParts.css(styles.field)).children(
                          input(h, { size: 'sm', className: BlockApprovalsParts.css(styles.input) })
                            .key(`input-${key}`)
                            .attr('aria-label', `${a.label} for ${r.tool}`)
                            .attr('autocomplete', 'off')
                            .value(model.draft)
                            .onMount(BlockApprovalsFocus.focusSelf({}))
                            .on('input', ({ value: typed }: { readonly value: string }) =>
                              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Typed({
                                value: typed,
                              }),
                            )
                            .on(
                              'blur',
                              BlockAgentApprovalsState.BlockAgentApprovalsMessage.Commit(),
                            )
                            .on(
                              'keydown',
                              ({ key: k }: { readonly key: string }) => {
                                if (k === 'Enter') {
                                  return BlockAgentApprovalsState.BlockAgentApprovalsMessage.Commit();
                                }
                                return k === 'Escape'
                                  ? BlockAgentApprovalsState.BlockAgentApprovalsMessage.Cancel()
                                  : undefined;
                              },
                              { preventDefault: true },
                            ),
                        )
                      : h.dd.class(BlockApprovalsParts.css(styles.argValue)).children(
                          h.span
                            .class(
                              BlockApprovalsParts.css(
                                styles.argText,
                                web.truncate,
                                model.edits[key] !== undefined && styles.argEdited,
                              ),
                            )
                            .children(value),
                          a.editable
                            ? h.button
                                .attr('type', 'button')
                                .attr('aria-label', `Edit ${a.label.toLowerCase()}`)
                                .class(BlockApprovalsParts.css(web.press, styles.smallButton))
                                .on(
                                  'click',
                                  BlockAgentApprovalsState.BlockAgentApprovalsMessage.Edit({
                                    key,
                                    value,
                                  }),
                                )
                                .children(icon(h, { icon: Pencil, size: 14 }), 'Edit')
                            : '',
                        ),
                  );
              }),
            ),
          h.div.class(BlockApprovalsParts.css(styles.actions)).children(
            h.button
              .key('deny')
              .attr('type', 'button')
              .attr('aria-keyshortcuts', 'D')
              .class(
                BlockApprovalsParts.css(
                  blockChrome.button,
                  blockChrome.h9,
                  blockChrome.ghostOnFg,
                  blockChrome.semibold,
                  web.press,
                ),
              )
              .on(
                'click',
                BlockAgentApprovalsState.BlockAgentApprovalsMessage.Answer({ decision: 'denied' }),
              )
              .children('Deny', BlockApprovalsParts.kbd(h, 'D', true)),
            h.div.class(BlockApprovalsParts.css(styles.group)).children(
              dropdownMenu(h, {
                key: 'approvals-always',
                align: 'end',
                className: BlockApprovalsParts.css(styles.menu),
                trigger: h.button
                  .attr('type', 'button')
                  .class(
                    BlockApprovalsParts.css(
                      web.press,
                      blockChrome.button,
                      blockChrome.h9,
                      blockChrome.roundedLg,
                      blockChrome.outline,
                      blockChrome.semibold,
                      blockChromeWeb.nowrap,
                    ),
                  )
                  .children(
                    'Always allow',
                    icon(h, {
                      icon: ChevronDown,
                      size: 14,
                      className: BlockApprovalsParts.css(styles.count),
                    }),
                  ),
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
              h.button
                .key('approve')
                .attr('type', 'button')
                .attr('aria-keyshortcuts', 'A')
                .class(
                  BlockApprovalsParts.css(
                    web.press,
                    blockChrome.button,
                    blockChrome.h9,
                    blockChrome.primary,
                    blockChrome.semibold,
                    blockChromeWeb.nowrap,
                  ),
                )
                .on(
                  'click',
                  BlockAgentApprovalsState.BlockAgentApprovalsMessage.Answer({
                    decision: 'approved',
                  }),
                )
                .children(
                  icon(h, { icon: Check, size: 16 }),
                  'Approve',
                  BlockApprovalsParts.kbd(h, 'A', true, KBD_ON_ACCENT_WEB),
                ),
            ),
          ),
        );
    };

    const empty = h.section
      .key('empty')
      .attr('data-focus', 'detail')
      .attr('tabindex', '-1')
      .class(BlockApprovalsParts.css(styles.empty, web.empty))
      .children(
        icon(h, { icon: CircleCheck, size: 24, className: BlockApprovalsParts.css(styles.shield) }),
        h.p.class(BlockApprovalsParts.css(styles.emptyTitle)).children('Nothing is waiting'),
        h.p
          .class(BlockApprovalsParts.css(styles.emptyText))
          .children('Every request has an answer. Undo one below to see it again.'),
      );

    return h.section
      .attr('aria-label', 'Approval queue')
      .class(BlockApprovalsParts.css(blockChrome.card), h.props.className)
      .on(
        'keydown',
        ({
          key,
          editable,
          meta,
          ctrl,
          alt,
        }: {
          readonly key: string;
          readonly editable: boolean;
          readonly meta: boolean;
          readonly ctrl: boolean;
          readonly alt: boolean;
        }) =>
          BlockAgentApprovalsState.approvalsKeyMessage(
            key,
            current !== undefined,
            editable || meta || ctrl || alt,
          ),
        { preventDefault: false },
      )
      .children(
        h.div
          .class(BlockApprovalsParts.css(styles.header))
          .children(
            h.div
              .class(BlockApprovalsParts.css(styles.headerText))
              .children(
                h.h2.class(BlockApprovalsParts.css(styles.title, web.tight)).children('Approvals'),
                h.p
                  .class(BlockApprovalsParts.css(styles.sub))
                  .children(`${model.order.length} waiting for a decision`),
              ),
            BlockApprovalsParts.rulesToggle(h, model.rules.length, model.rulesOpen),
          ),
        model.rulesOpen ? BlockApprovalsParts.rulesList(h, model.rules) : '',
        h.div
          .onMount(BlockApprovalsFocus.focusFollows({ seq: model.seq }))
          .children(
            current === undefined ? empty : detail(current),
            others.length === 0 ? '' : BlockApprovalsParts.queueList(h, others),
            model.answered.length === 0 ? '' : BlockApprovalsParts.answeredList(h, model.answered),
          ),
        BlockApprovalsParts.footer(h, busy),
        h.p
          .attr('role', 'status')
          .class(BlockApprovalsParts.css(blockChromeWeb.srOnly))
          .children(model.note),
      );
  },
});

/**
 * An approval queue: read what an agent wants to do and why, edit its
 * arguments, then approve or deny each request. J and K move through the
 * queue, A approves and D denies. Undo takes an answer back, even while it is
 * still being sent, and the request returns to its place in the queue.
 */
export function blockAgentApprovals<M>(h: Html.H<M>, options: BlockAgentApprovalsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.beatMs === undefined ? {} : { beatMs: options.beatMs }),
    },
  });
}
