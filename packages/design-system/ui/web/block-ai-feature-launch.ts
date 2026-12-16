import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiFeatureLaunchData from '@repo/design-system/ui/block-ai-feature-launch-data';
import type { BlockAiFeatureLaunchOptions } from '@repo/design-system/ui/block-ai-feature-launch-options';
import * as BlockAiFeatureLaunchState from '@repo/design-system/ui/block-ai-feature-launch-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import { blockAiFeatureLaunch as styles } from '@repo/design-system/ui/styles/block-ai-feature-launch';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiFeatureLaunchWeb as web } from '@repo/design-system/ui/web/internal/block-ai-feature-launch.stylex';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { Html } from 'effect/ui/html';
import { Check, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAiFeatureLaunchState.LaunchMessage.Type>;
type View = ReturnType<typeof BlockAiFeatureLaunchState.launchView>;

const cell = (h: H, kind: string, r: number, c: number, v: View) => {
  const free = kind === 'f';
  const base = [styles.cell, web.fade];
  if (!free) {
    return h.span
      .key(`cell-${r}-${c}`)
      .class(InternalAgentKit.css(...base))
      .style({
        backgroundColor:
          kind === 'b' ? BlockAiFeatureLaunchData.CELL.booked : BlockAiFeatureLaunchData.CELL.empty,
      });
  }
  return h.span
    .key(`cell-${r}-${c}`)
    .class(InternalAgentKit.css(...base, !v.filled && styles.cellFree))
    .style(
      v.filled
        ? {
            backgroundColor: BlockAiFeatureLaunchData.CELL.filled,
            color: BlockAiFeatureLaunchData.CELL.filledInk,
          }
        : {
            backgroundColor: BlockAiFeatureLaunchData.CELL.free,
            color: BlockAiFeatureLaunchData.CELL.freeInk,
            borderColor: BlockAiFeatureLaunchData.CELL.freeLine,
          },
    )
    .children(v.filled ? icon(h, { icon: Check, size: 14 }) : 'Free');
};

const schedule = (h: H, v: View) =>
  h.div
    .attr('aria-hidden', 'true')
    .class(InternalAgentKit.css(styles.schedule))
    .children(
      h.div
        .key('rooms')
        .class(InternalAgentKit.css(styles.row))
        .children(
          h.span.key('spacer').class(InternalAgentKit.css(styles.spacer)),
          BlockAiFeatureLaunchData.ROOMS.map((room) =>
            h.span.key(room).class(InternalAgentKit.css(styles.roomLabel)).children(room),
          ),
        ),
      BlockAiFeatureLaunchData.TIMES.map((time, r) =>
        h.div
          .key(`time-${time}`)
          .class(InternalAgentKit.css(styles.row))
          .children(
            h.span.class(InternalAgentKit.css(styles.rowLabel)).children(time),
            (BlockAiFeatureLaunchData.GRID[r] ?? '')
              .split('')
              .map((kind, c) => cell(h, kind, r, c, v)),
          ),
      ),
    );

const waitlist = (h: H, v: View) =>
  h.ul
    .key('waitlist')
    .attr('aria-hidden', 'true')
    .class(InternalAgentKit.css(styles.waitlist, web.plain, web.fade))
    .style({ opacity: v.asking ? '1' : '0' })
    .children(
      BlockAiFeatureLaunchData.WAITLIST.map((w, i) => {
        const yes = v.filled && i === 0;
        const answer = yes ? 'Yes!' : 'Me too';
        const hue = BlockColors.hueColors[w.hue];
        return h.li
          .key(`wait-${w.initial}`)
          .class(InternalAgentKit.css(styles.waiter, web.fade))
          .style({
            backgroundColor: yes
              ? BlockAiFeatureLaunchData.CELL.filled
              : BlockAiFeatureLaunchData.CELL.waiter,
            color: yes ? BlockAiFeatureLaunchData.CELL.filledInk : 'var(--fg-muted)',
            ...(v.filled && i > 0 ? { opacity: '0.6' } : {}),
          })
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(InternalAgentKit.css(styles.waiterAvatar))
              .style({ backgroundColor: BlockColors.withAlpha(hue.fill, 0.2), color: hue.ink })
              .children(w.initial),
            v.filled ? answer : h.span.class(InternalAgentKit.css(web.pulse)).children('...'),
          );
      }),
    );

const dots = (h: H, v: View) =>
  h.div.class(InternalAgentKit.css(styles.dots)).children(
    BlockAiFeatureLaunchData.STAGES.map((s, i) => ({ s, i }))
      .filter(({ i }) => v.seen(i))
      .map(({ s, i }) =>
        h.button
          .key(`dot-${i}`)
          .attr('type', 'button')
          .attr('aria-label', `Show step ${i + 1} of ${v.steps}: ${s.title}`)
          .attr('aria-current', i === v.stage ? 'step' : undefined)
          .class(InternalAgentKit.css(styles.dotButton, web.dotButton))
          .on('click', BlockAiFeatureLaunchState.LaunchMessage.Picked({ index: i }))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(InternalAgentKit.css(styles.dot, web.grow))
              .style({
                backgroundColor: AgentKit.toneColors.blue.solid,
                opacity: i === v.stage ? '1' : '0.5',
                width: i === v.stage ? `${6 + v.progress * 26}px` : '6px',
              }),
          ),
      ),
  );

const Control = Html.component(BlockAiFeatureLaunchState.launchSpec).make({
  ...BlockAiFeatureLaunchState.launchState,
  view: (h, model) => {
    const v = BlockAiFeatureLaunchState.launchView(model);
    return h.section
      .attr('aria-label', 'Feature launch card')
      .class(InternalAgentKit.css(styles.card), h.props.className)
      .on('pointerenter', BlockAiFeatureLaunchState.LaunchMessage.Holding({ on: true }))
      .on('pointerleave', BlockAiFeatureLaunchState.LaunchMessage.Holding({ on: false }))
      .on('focusin', BlockAiFeatureLaunchState.LaunchMessage.Holding({ on: true }))
      .on('focusout', BlockAiFeatureLaunchState.LaunchMessage.Holding({ on: false }))
      .children(
        h.div.class(InternalAgentKit.css(styles.stage)).children(schedule(h, v), waitlist(h, v)),
        h.div
          .class(InternalAgentKit.css(styles.tour))
          .children(
            dots(h, v),
            h.span
              .class(InternalAgentKit.css(styles.count, web.tabular))
              .children(`${v.stage + 1} of ${v.steps}`),
          ),
        h.div
          .class(InternalAgentKit.css(styles.step))
          .attr('aria-live', 'off')
          .children(
            h.p
              .class(InternalAgentKit.css(styles.stepTitle))
              .children(
                icon(h, { icon: Sparkles, size: 14, color: 'var(--accent)' }),
                BlockAiFeatureLaunchData.STAGES[v.stage]?.title ?? '',
              ),
            h.p
              .class(InternalAgentKit.css(styles.stepText))
              .children(BlockAiFeatureLaunchData.STAGES[v.stage]?.text ?? ''),
          ),
        h.h2
          .class(InternalAgentKit.css(styles.title))
          .children('Fill cancelled slots without a phone call'),
        h.p
          .class(InternalAgentKit.css(styles.lead))
          .children(
            'Gap filler offers every freed slot to your waitlist, then books the first yes.',
          ),
        h.ul.class(InternalAgentKit.css(styles.benefits, web.plain)).children(
          BlockAiFeatureLaunchData.BENEFITS.map((b) =>
            h.li
              .key(b.text)
              .class(InternalAgentKit.css(styles.benefit))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(InternalAgentKit.css(styles.benefitTile))
                  .style({ backgroundColor: b.wash, color: b.ink })
                  .children(icon(h, { icon: b.icon, size: 14 })),
                b.text,
              ),
          ),
        ),
        h.div.class(InternalAgentKit.css(styles.switchRow)).children(
          h.div
            .class(InternalAgentKit.css(styles.switchLabel))
            .children(
              h.label
                .attr('for', 'launch-switch')
                .class(InternalAgentKit.css(styles.switchTitle))
                .children('Turn on for my workspace'),
              h.span
                .attr('id', 'launch-hint')
                .class(InternalAgentKit.css(styles.switchHint))
                .children('Only admins see this switch'),
            ),
          switchControl(h, {
            key: 'launch',
            id: 'launch-switch',
            checked: model.enabled,
            onCheckedChange: (on) => BlockAiFeatureLaunchState.LaunchMessage.Switched({ on }),
            attrs: { 'aria-describedby': 'launch-hint' },
          }),
        ),
        h.div
          .class(InternalAgentKit.css(styles.actions))
          .children(
            model.note === ''
              ? h.p.key('note').attr('role', 'status').class(InternalAgentKit.srOnly)
              : h.p
                  .key('note')
                  .attr('role', 'status')
                  .class(InternalAgentKit.css(styles.note))
                  .children(model.note),
            InternalAgentKit.agentButton(h, { variant: 'outline', height: 9, pad: 4, ink: true })
              .key('learn')
              .on('click', BlockAiFeatureLaunchState.LaunchMessage.Learned())
              .children('Learn more'),
            InternalAgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 4 })
              .key('try')
              .on('click', BlockAiFeatureLaunchState.LaunchMessage.Tried())
              .children('Try it now'),
          ),
      );
  },
});

/**
 * A launch card for a new assistant feature: a looping tour of a schedule that
 * fills a freed slot, three benefits, a switch to turn the feature on and a
 * button to try it. The tour advances on a beat that pauses while the pointer
 * or focus is on the card, and when a step dot is picked it starts from there.
 * Nothing is sent anywhere: "Try it now" and "Learn more" only say what they
 * would do.
 */
export function blockAiFeatureLaunch<M>(h: Html.H<M>, options: BlockAiFeatureLaunchOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.beatMs === undefined ? {} : { beatMs: options.beatMs }),
      reducedMotion,
    },
  });
}
