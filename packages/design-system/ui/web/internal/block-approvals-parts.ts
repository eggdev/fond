import * as BlockAgentApprovalsData from '@repo/design-system/ui/block-agent-approvals-data';
import type { Answer, Request } from '@repo/design-system/ui/block-agent-approvals-data';
import * as BlockAgentApprovalsState from '@repo/design-system/ui/block-agent-approvals-state';
import { blockAgentApprovals as styles } from '@repo/design-system/ui/styles/block-agent-approvals';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockAgentApprovalsWeb as web } from '@repo/design-system/ui/web/internal/block-agent-approvals.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronDown, ChevronUp, CircleCheck, CircleX, LoaderCircle, ShieldCheck, X } from 'lucide';

type H = Html.H<typeof BlockAgentApprovalsState.BlockAgentApprovalsMessage.Type>;
type Style = stylex.StyleXStyles | false | null | undefined;

export const css = (...list: ReadonlyArray<Style>) => stylex.props(...list).className;

export type Rule = { readonly id: number; readonly tool: string; readonly scope: string };

/** A key chip: `D`, `A`, `J`. */
export const kbd = (
  h: H,
  key: string,
  inButton: boolean,
  style?: Readonly<globalThis.Record<string, string>>,
) =>
  h.kbd
    .class(css(blockChrome.kbd, inButton && styles.kbdWeight))
    .style(style ?? {})
    .children(key);

/** The header's button: it shows and hides the rules that let a tool run without asking. */
export const rulesToggle = (h: H, count: number, open: boolean) =>
  h.button
    .key('rules-toggle')
    .attr('type', 'button')
    .attr('aria-expanded', open ? 'true' : 'false')
    .class(
      css(
        web.press,
        blockChrome.button,
        blockChrome.h9,
        blockChrome.roundedLg,
        blockChrome.outline,
        blockChrome.semibold,
        blockChromeWeb.nowrap,
      ),
    )
    .on('click', BlockAgentApprovalsState.BlockAgentApprovalsMessage.Rules())
    .children(
      'Allow rules',
      h.span.class(css(styles.count, web.tabular)).children(String(count)),
      icon(h, {
        icon: open ? ChevronUp : ChevronDown,
        size: 14,
        className: css(styles.count),
      }),
    );

export const rulesList = (h: H, rules: ReadonlyArray<Rule>) =>
  h.ul
    .key('rules')
    .attr('aria-label', 'Allow rules')
    .class(css(styles.rules))
    .children(
      rules.length === 0
        ? h.li
            .key('none')
            .class(css(styles.ruleEmpty))
            .children('No rules yet. Every request asks first.')
        : rules.map((r) =>
            h.li
              .key(`rule-${r.id}`)
              .class(css(styles.rule))
              .children(
                icon(h, { icon: ShieldCheck, size: 16, className: css(styles.shield) }),
                h.span
                  .class(css(styles.ruleText))
                  .children(
                    h.span.class(css(styles.ruleTool)).children(r.tool),
                    ` runs without asking for ${r.scope}`,
                  ),
                h.button
                  .attr('type', 'button')
                  .attr('aria-label', `Remove the rule for ${r.tool}`)
                  .class(css(web.press, styles.iconButton))
                  .on(
                    'click',
                    BlockAgentApprovalsState.BlockAgentApprovalsMessage.RemoveRule({ id: r.id }),
                  )
                  .children(icon(h, { icon: X, size: 14 })),
              ),
          ),
    );

/** The requests that wait behind the one in front: press one to bring it forward. */
export const queueList = (h: H, others: ReadonlyArray<Request>) =>
  h.ul
    .key('queue')
    .attr('aria-label', 'Waiting requests')
    .class(css(styles.queue))
    .children(
      others.map((r) =>
        h.li.key(`queue-${r.id}`).children(
          h.button
            .attr('type', 'button')
            .class(css(web.row, styles.queueRow))
            .on('click', BlockAgentApprovalsState.BlockAgentApprovalsMessage.Select({ id: r.id }))
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(styles.queueDot))
                .style({ backgroundColor: BlockAgentApprovalsData.RISK[r.risk].dot }),
              h.span
                .class(css(styles.queueCopy))
                .children(
                  h.span.class(css(styles.queueTitle, web.truncate)).children(r.title),
                  h.span.class(css(styles.queueSub)).children(`${r.agent}, ${r.ago}`),
                ),
              h.span
                .class(css(styles.queueRisk))
                .style({ color: BlockAgentApprovalsData.RISK[r.risk].ink })
                .children(BlockAgentApprovalsData.RISK[r.risk].label),
            ),
        ),
      ),
    );

/** The answers: one is settling or settled, and Undo takes it back. */
export const answeredList = (h: H, answered: ReadonlyArray<Answer>) =>
  h.div
    .key('answered')
    .class(css(styles.answered))
    .children(
      h.p.class(css(styles.answeredHead)).children('Answered'),
      h.ul.class(css(styles.list)).children(
        answered.map((a) => {
          const r = BlockAgentApprovalsData.requestById(a.id);
          const pending = a.left > 0;
          const ok = a.decision === 'approved';
          return h.li
            .key(`answered-${a.id}`)
            .class(css(styles.answer))
            .children(
              pending
                ? icon(h, {
                    icon: LoaderCircle,
                    size: 16,
                    className: css(styles.spinner, web.spin),
                  })
                : icon(h, {
                    icon: ok ? CircleCheck : CircleX,
                    size: 16,
                    ...(ok
                      ? { className: css(styles.shield) }
                      : { color: BlockAgentApprovalsData.RISK.high.ink }),
                  }),
              h.span.class(css(styles.answerTitle, web.truncate)).children(r.title),
              h.span
                .class(css(styles.answerWord, pending ? styles.count : ok && styles.answerOk))
                .style(pending || ok ? {} : { color: BlockAgentApprovalsData.RISK.high.ink })
                .children(BlockAgentApprovalsData.answerWord(a)),
              h.button
                .attr('type', 'button')
                .attr('aria-label', `Undo: ${r.title}`)
                .class(css(web.press, styles.undo))
                .on('click', BlockAgentApprovalsState.BlockAgentApprovalsMessage.Undo({ id: a.id }))
                .children('Undo'),
            );
        }),
      ),
    );

/** The line of keys at the foot: what J, K, A and D do. */
export const footer = (h: H, busy: boolean) =>
  h.div
    .class(css(styles.footer))
    .children(
      h.span
        .class(css(styles.footerPair))
        .children(
          kbd(h, 'J', false),
          kbd(h, 'K', false),
          h.span.class(css(styles.footerText, styles.footerNote)).children('next and previous'),
        ),
      h.span
        .class(css(styles.footerGroup))
        .children(kbd(h, 'A', false), h.span.class(css(styles.footerText)).children('approve')),
      h.span
        .class(css(styles.footerGroup))
        .children(kbd(h, 'D', false), h.span.class(css(styles.footerText)).children('deny')),
      h.span
        .class(css(styles.footerText, styles.footerEnd))
        .children(busy ? 'Sending answers' : ''),
    );
