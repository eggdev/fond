import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';
import * as BlockReleaseReadinessData from '@repo/design-system/ui/block-release-readiness-data';
import type { Check } from '@repo/design-system/ui/block-release-readiness-data';
import type { BlockReleaseReadinessOptions } from '@repo/design-system/ui/block-release-readiness-options';
import * as BlockReleaseReadinessState from '@repo/design-system/ui/block-release-readiness-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockReleaseReadinessWeb as web } from '@repo/design-system/ui/web/internal/block-release-readiness.stylex';
import { progress } from '@repo/design-system/ui/web/progress';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CircleCheck, Lock, Rocket } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function initialsBadge<M>(
  h: Html.H<M>,
  options: {
    readonly initials: string;
    readonly hue: Hue;
    readonly title: string;
    readonly stacked?: boolean;
  },
) {
  const tone = BlockColors.hueColors[options.hue];
  return h.span
    .attr('title', options.title)
    .attr('aria-label', options.title)
    .class(css(web.initials, options.stacked && web.initialsStacked))
    .style({ backgroundColor: BlockColors.withAlpha(tone.fill, 0.16), color: tone.ink })
    .children(options.initials);
}

const Control = Html.component(BlockReleaseReadinessState.blockReleaseReadinessSpec).make({
  ...BlockReleaseReadinessState.blockReleaseReadinessState,
  view: (h, model) => {
    const { total, doneCount, complete, locked, summary, rolloutPct, rolloutLabel, hintText } =
      BlockReleaseReadinessState.blockReleaseReadinessView(model);

    const row = (c: Check) => {
      const checked = model.done.includes(c.id);
      const id = `release-check-${c.id}`;
      return h.li.key(c.id).children(
        h.label
          .attr('for', id)
          .class(css(web.rowLabel, locked ? web.rowLocked : web.rowPointer))
          .children(
            h.span.class(css(web.checkboxWrap)).children(
              WebCheckbox.checkbox(h, {
                key: id,
                id,
                checked,
                disabled: locked,
                attrs: { 'aria-describedby': `${id}-detail` },
                onCheckedChange: (on) =>
                  BlockReleaseReadinessState.BlockReleaseReadinessMessage.Toggled({ id: c.id, on }),
              }),
            ),
            h.span
              .class(css(web.rowBody))
              .children(
                h.span.class(css(web.rowTitle, checked && web.rowTitleChecked)).children(c.title),
                h.span.attr('id', `${id}-detail`).class(css(web.rowDetail)).children(c.detail),
              ),
            initialsBadge(h, { initials: c.initials, hue: c.hue, title: c.owner }),
          ),
      );
    };

    const action = () => {
      if (model.phase === 'done') {
        return button(h, {
          variant: 'outline',
          onPress: BlockReleaseReadinessState.BlockReleaseReadinessMessage.Reset(),
        }).children('Plan the next release');
      }
      if (model.phase === 'rolling') {
        return button(h, { loading: true }).attr('type', 'button').children('Rolling out');
      }
      return button(h, {
        disabled: !complete,
        onPress: BlockReleaseReadinessState.BlockReleaseReadinessMessage.Started(),
      })
        .attr('type', 'button')
        .attr('aria-describedby', complete ? undefined : 'release-readiness-hint')
        .children(icon(h, { icon: complete ? Rocket : Lock, size: 16 }), 'Start release');
    };

    return h.section
      .class(css(blockChrome.card, web.card), h.props.className)
      .attr('aria-label', 'Release checklist')
      .children(
        h.div.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2.class(css(web.title)).children('Fernhill 4.2'),
              h.p.class(css(web.subtitle)).children('Clinic workspace, ships Thursday, Nov 12'),
            ),
          h.span
            .attr('role', 'img')
            .attr('aria-label', BlockReleaseReadinessData.TEAM.map((t) => t.name).join(', '))
            .class(css(web.teamStack))
            .children(
              BlockReleaseReadinessData.TEAM.map((t, idx) =>
                initialsBadge(h, {
                  initials: t.initials,
                  hue: t.hue,
                  title: t.name,
                  stacked: idx > 0,
                }).key(t.initials),
              ),
            ),
        ),
        h.div.class(css(web.progressSection)).children(
          h.div
            .class(css(web.progressHeader))
            .children(
              h.span.class(css(web.progressTitle)).attr('aria-live', 'polite').children(summary),
              h.span.class(css(web.progressCount)).children(`${doneCount} of ${total}`),
            ),
          progress(h, {
            value: (doneCount / total) * 100,
            label: 'Checks done',
            className: css(web.progressBar) ?? '',
          }),
        ),
        h.ul
          .attr('aria-label', 'Release checks')
          .class(css(web.list))
          .children(BlockReleaseReadinessData.CHECKS.map(row)),
        h.div.class(css(web.footer)).children(
          h.label
            .attr('for', 'release-notify')
            .class(css(web.notifyRow))
            .children(
              h.span
                .class(css(web.notifyCopy))
                .children(
                  h.span.class(css(web.notifyTitle)).children('Tell the clinic managers channel'),
                  h.span
                    .class(css(web.notifySub))
                    .children('Posts when the rollout starts and when it ends'),
                ),
              switchControl(h, {
                key: 'release-notify',
                id: 'release-notify',
                checked: model.notify,
                disabled: model.phase === 'rolling',
                onCheckedChange: (on) =>
                  BlockReleaseReadinessState.BlockReleaseReadinessMessage.SetNotify({ on }),
              }),
            ),
          model.phase !== 'idle' &&
            h.div.class(css(web.rolloutWrap)).children(
              h.div.class(css(web.rolloutHeader)).children(
                h.span
                  .class(css(web.rolloutStatus, model.phase === 'done' && web.rolloutStatusDone))
                  .attr('role', 'status')
                  .children(
                    model.phase === 'done' &&
                      icon(h, {
                        icon: CircleCheck,
                        size: 16,
                        className: css(web.doneIcon),
                      }),
                    rolloutLabel,
                  ),
                h.span
                  .class(css(web.progressCount))
                  .children(`${model.waves} of ${BlockReleaseReadinessData.WAVES.length} waves`),
              ),
              progress(h, {
                value: rolloutPct,
                label: 'Rollout',
                className: css(web.progressBar) ?? '',
              }),
            ),
          h.div.class(css(web.actionsRow)).children(
            h.p
              .attr('id', 'release-readiness-hint')
              .class(css(web.hint))
              .children(
                model.phase === 'idle' &&
                  !complete &&
                  icon(h, { icon: Lock, size: 14, className: css(web.lockIcon) }),
                hintText,
              ),
            action(),
          ),
        ),
      );
  },
});

export function blockReleaseReadiness<M>(h: Html.H<M>, options: BlockReleaseReadinessOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
