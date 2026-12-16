import type { BlockActivityFeedOptions } from '@repo/design-system/ui/block-activity-feed-options';
import * as BlockActivityFeedState from '@repo/design-system/ui/block-activity-feed-state';
import type { FeedEvent } from '@repo/design-system/ui/block-activity-feed-state';
import type { Hue } from '@repo/design-system/ui/block-colors';
import { blockActivityFeed as blockActivityFeedStyles } from '@repo/design-system/ui/styles/block-activity-feed';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockActivityFeedWeb as web } from '@repo/design-system/ui/web/internal/block-activity-feed.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockPillTabs } from '@repo/design-system/ui/web/internal/block-pill-tabs';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp, Check, ChevronDown } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockActivityFeedState.blockActivityFeedSpec).make({
  ...BlockActivityFeedState.blockActivityFeedState,
  view: (h, model) => {
    const {
      events: _events,
      pending,
      unread,
      count,
      shown,
      days,
    } = BlockActivityFeedState.blockActivityFeedView(model);

    const avatar = (name: string, hue: Hue, extra?: stylex.StyleXStyles) => {
      const tint = BlockActivityFeedState.personTint(hue);
      return h.span
        .attr('aria-hidden', 'true')
        .class(css(blockActivityFeedStyles.avatar, extra))
        .style({ backgroundColor: tint.background, color: tint.ink })
        .children(BlockActivityFeedState.initialsOf(name));
    };

    const row = (e: FeedEvent) => {
      const badge = BlockActivityFeedState.kindBadge(e.kind);
      const open = model.open === e.id;
      const bodyId = `activity-feed-body-${e.id}`;
      return h.li
        .key(e.id)
        .class(css(blockActivityFeedStyles.item))
        .children(
          h.button
            .attrs({
              type: 'button',
              'aria-expanded': open ? 'true' : 'false',
              'aria-controls': bodyId,
            })
            .class(css(blockActivityFeedStyles.row, web.row))
            .on('click', BlockActivityFeedState.BlockActivityFeedMessage.Toggled({ id: e.id }))
            .children(
              h.span.class(css(blockActivityFeedStyles.avatarWrap)).children(
                avatar(e.who, e.hue),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(blockActivityFeedStyles.badge, web.badgeRing))
                  .style({ backgroundColor: badge.background, color: badge.ink })
                  .children(icon(h, { icon: BlockActivityFeedState.KIND_ICONS[e.kind], size: 10 })),
              ),
              h.span
                .class(css(blockActivityFeedStyles.copy))
                .children(
                  h.span
                    .class(css(blockActivityFeedStyles.line))
                    .children(
                      h.span.class(css(blockActivityFeedStyles.strong)).children(e.who),
                      ` ${e.verb} `,
                      h.span.class(css(blockActivityFeedStyles.strong)).children(e.target),
                    ),
                  h.span
                    .class(css(blockActivityFeedStyles.detail, web.truncate))
                    .children(e.detail),
                ),
              h.span.class(css(blockActivityFeedStyles.meta)).children(
                h.span
                  .class(css(blockActivityFeedStyles.time, blockChromeWeb.tabular))
                  .children(BlockActivityFeedState.hhmm(e.at)),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    css(
                      blockActivityFeedStyles.dot,
                      web.dot,
                      e.unread ? web.dotShown : web.dotHidden,
                    ),
                  )
                  .style({ backgroundColor: BlockActivityFeedState.UNREAD_DOT }),
                e.unread ? h.span.class(css(blockChromeWeb.srOnly)).children('Unread') : '',
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.chevron, open && web.chevronOpen))
                  .children(icon(h, { icon: ChevronDown, size: 14 })),
              ),
            ),
          open
            ? h.div
                .key('body')
                .attr('id', bodyId)
                .class(css(blockActivityFeedStyles.expanded))
                .children(h.p.class(css(blockActivityFeedStyles.quote)).children(e.body))
            : '',
        );
    };

    return h.section
      .attr('aria-labelledby', 'activity-feed-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.div.class(css(blockActivityFeedStyles.body)).children(
          h.header.class(css(blockActivityFeedStyles.header)).children(
            h.div.class(css(blockActivityFeedStyles.heading)).children(
              h.h2
                .attr('id', 'activity-feed-title')
                .class(css(blockChrome.title))
                .children('Activity'),
              h.p
                .attr('role', 'status')
                .class(css(blockActivityFeedStyles.status))
                .children(
                  ...(unread === 0
                    ? ['All read']
                    : [
                        rollingNumber(h, { key: 'activity-unread', text: String(unread) }),
                        ' unread',
                      ]),
                ),
            ),
            h.button
              .attr('type', 'button')
              .disabled(unread === 0)
              .class(
                css(
                  blockChrome.button,
                  blockChrome.outline,
                  blockChrome.h9,
                  blockChrome.semibold,
                  blockActivityFeedStyles.markAll,
                  blockChromeWeb.interactive,
                  blockChromeWeb.nowrap,
                  unread === 0 && blockChrome.disabled,
                  unread === 0 && blockChromeWeb.disabled,
                ),
              )
              .on('click', BlockActivityFeedState.BlockActivityFeedMessage.MarkedAllRead())
              .children(icon(h, { icon: Check, size: 16 }), 'Mark all read'),
          ),
          blockPillTabs(h, {
            key: 'activity-feed-tabs',
            label: 'Filter by kind',
            value: model.filter,
            onChange: (value) =>
              BlockActivityFeedState.BlockActivityFeedMessage.Filtered({ value }),
            tabs: BlockActivityFeedState.FILTERS.map((f) => ({
              value: f.id,
              label: f.label,
              count: h.span
                .class(css(blockActivityFeedStyles.count, blockChromeWeb.tabular))
                .children(
                  rollingNumber(h, { key: `activity-count-${f.id}`, text: String(count(f.id)) }),
                ),
            })),
          }),
          pending.length > 0
            ? h.div
                .key('new-pill')
                .class(css(blockActivityFeedStyles.pillRow))
                .children(
                  h.button
                    .attr('type', 'button')
                    .class(
                      css(
                        blockChrome.button,
                        blockChrome.outline,
                        blockChrome.h8,
                        blockChrome.pill,
                        blockChrome.semibold,
                        blockActivityFeedStyles.pill,
                        blockChromeWeb.interactive,
                        blockChromeWeb.nowrap,
                      ),
                    )
                    .on('click', BlockActivityFeedState.BlockActivityFeedMessage.ShowedNew())
                    .children(
                      h.span.class(css(blockActivityFeedStyles.pillAvatars)).children(
                        pending.slice(0, 3).map((e, index) =>
                          h.span
                            .key(`pill-${e.id}`)
                            .class(
                              css(
                                blockActivityFeedStyles.pillAvatarRing,
                                index > 0 && blockActivityFeedStyles.pillAvatarOverlap,
                                web.pillRing,
                              ),
                            )
                            .children(avatar(e.who, e.hue, blockActivityFeedStyles.pillAvatar)),
                        ),
                      ),
                      BlockActivityFeedState.plural(pending.length, 'new update'),
                      icon(h, { icon: ArrowUp, size: 16 }),
                    ),
                )
            : '',
          h.p
            .attr('aria-live', 'polite')
            .class(css(blockChromeWeb.srOnly))
            .children(
              pending.length > 0
                ? `${BlockActivityFeedState.plural(pending.length, 'new update')} waiting.`
                : '',
            ),
          shown.length === 0
            ? h.p.class(css(blockActivityFeedStyles.empty)).children('Nothing here yet.')
            : h.div.class(css(blockActivityFeedStyles.list, web.list)).children(
                days.map((day) => {
                  const [name, date] = BlockActivityFeedState.dayHeading(day);
                  return h.div
                    .key(`day-${day}`)
                    .class(css(blockActivityFeedStyles.day))
                    .children(
                      h.h3
                        .class(css(blockActivityFeedStyles.dayHeading))
                        .children(
                          h.span.children(name),
                          h.span.class(css(blockActivityFeedStyles.dayDate)).children(date),
                        ),
                      h.ul
                        .class(css(blockActivityFeedStyles.items))
                        .children(shown.filter((e) => e.day === day).map(row)),
                    );
                }),
              ),
        ),
      );
  },
});

/**
 * Follow what the team did today: filter by kind, open an event and mark
 * everything read. New updates queue behind a pill ("3 new updates") that you
 * press to bring them in, so the list never shifts under the pointer.
 */
export function blockActivityFeed<M>(h: Html.H<M>, options: BlockActivityFeedOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
