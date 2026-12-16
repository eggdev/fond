import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockActivityFeedOptions } from '@repo/design-system/ui/block-activity-feed-options';
import * as BlockActivityFeedState from '@repo/design-system/ui/block-activity-feed-state';
import type { FeedEvent } from '@repo/design-system/ui/block-activity-feed-state';
import type { Hue } from '@repo/design-system/ui/block-colors';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockPillTabs } from '@repo/design-system/ui/native/internal/block-pill-tabs';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockActivityFeed as blockActivityFeedStyles } from '@repo/design-system/ui/native/styles/block-activity-feed';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { ArrowUp, Check, ChevronDown, ChevronUp } from 'lucide';

const Control = Native.component({
  ...BlockActivityFeedState.blockActivityFeedSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockActivityFeedState.blockActivityFeedState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = blockActivityFeedStyles(theme);
    const chrome = blockChrome(theme);
    const { pending, unread, count, shown, days } =
      BlockActivityFeedState.blockActivityFeedView(model);

    const avatar = (name: string, hue: Hue, small = false) => {
      const tint = BlockActivityFeedState.personTint(hue);
      return h.view
        .prop('accessible', false)
        .style({
          ...s.avatar.view,
          ...(small && s.pillAvatar.view),
          backgroundColor: nativeColor(tint.background),
        })
        .children(
          h.text
            .style({
              ...s.avatar.text,
              ...(small && s.pillAvatar.text),
              color: nativeColor(tint.ink),
            })
            .children(BlockActivityFeedState.initialsOf(name)),
        );
    };

    const row = (e: FeedEvent) => {
      const badge = BlockActivityFeedState.kindBadge(e.kind);
      const open = model.open === e.id;
      return h.view
        .key(e.id)
        .style(s.item.view)
        .children(
          Pressable(h, {
            onPress: BlockActivityFeedState.BlockActivityFeedMessage.Toggled({ id: e.id }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop(
              'accessibilityLabel',
              `${e.who} ${e.verb} ${e.target}, ${BlockActivityFeedState.hhmm(e.at)}${e.unread ? ', unread' : ''}`,
            )
            .prop('accessibilityState', { expanded: open })
            .style(s.row.view)
            .children(
              h.view.style(s.avatarWrap.view).children(
                avatar(e.who, e.hue),
                h.view
                  .prop('accessible', false)
                  .style({
                    ...s.badge.view,
                    borderWidth: 2,
                    borderStyle: 'solid',
                    borderColor: theme.surface,
                    backgroundColor: nativeColor(badge.background),
                  })
                  .children(
                    icon(h, {
                      icon: BlockActivityFeedState.KIND_ICONS[e.kind],
                      size: 10,
                      color: nativeColor(badge.ink),
                    }),
                  ),
              ),
              h.view
                .style(s.copy.view)
                .children(
                  h.text
                    .style(s.line.text)
                    .children(
                      h.text.style(s.strong.text).children(e.who),
                      ` ${e.verb} `,
                      h.text.style(s.strong.text).children(e.target),
                    ),
                  h.text.prop('numberOfLines', 1).style(s.detail.text).children(e.detail),
                ),
              h.view.style(s.meta.view).children(
                h.text
                  .style({ ...s.time.text, fontVariant: ['tabular-nums'] })
                  .children(BlockActivityFeedState.hhmm(e.at)),
                h.view.prop('accessible', false).style({
                  ...s.dot.view,
                  backgroundColor: nativeColor(BlockActivityFeedState.UNREAD_DOT),
                  opacity: e.unread ? 1 : 0,
                }),
                icon(h, { icon: open ? ChevronUp : ChevronDown, size: 14, color: theme.fgMuted }),
              ),
            ),
          open &&
            h.view
              .key('body')
              .style(s.expanded.view)
              .children(
                h.view.style(s.quote.view).children(h.text.style(s.quote.text).children(e.body)),
              ),
        );
    };

    const markAllOff = unread === 0;
    return h.view
      .key('activity-feed')
      .style(chrome.card.view)
      .children(
        h.view.style(s.body.view).children(
          h.view.style(s.header.view).children(
            h.view.style(s.heading.view).children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Activity'),
              h.text
                .prop('accessibilityLiveRegion', 'polite')
                .style(s.status.text)
                .children(
                  ...(markAllOff
                    ? ['All read']
                    : [
                        rollingNumber(h, { key: 'activity-unread', text: String(unread) }),
                        ' unread',
                      ]),
                ),
            ),
            (markAllOff
              ? h.view
              : Pressable(h, {
                  onPress: BlockActivityFeedState.BlockActivityFeedMessage.MarkedAllRead(),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
            )
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Mark all read')
              .prop('accessibilityState', { disabled: markAllOff })
              .style({
                ...chrome.button.view,
                ...chrome.outline.view,
                ...chrome.h9.view,
                ...s.markAll.view,
                ...(markAllOff && chrome.disabled.view),
              })
              .children(
                icon(h, { icon: Check, size: 16, color: theme.fg }),
                h.text
                  .style({ ...chrome.button.text, ...chrome.outline.text, ...chrome.semibold.text })
                  .children('Mark all read'),
              ),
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
              count: h.text
                .style({ ...s.count.text, fontVariant: ['tabular-nums'] })
                .children(
                  rollingNumber(h, { key: `activity-count-${f.id}`, text: String(count(f.id)) }),
                ),
            })),
          }),
          pending.length > 0 &&
            h.view
              .key('new-pill')
              .style(s.pillRow.view)
              .children(
                Pressable(h, {
                  onPress: BlockActivityFeedState.BlockActivityFeedMessage.ShowedNew(),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop(
                    'accessibilityLabel',
                    `Show ${BlockActivityFeedState.plural(pending.length, 'new update')}`,
                  )
                  .style({
                    ...chrome.button.view,
                    ...chrome.outline.view,
                    ...chrome.h8.view,
                    ...chrome.pill.view,
                    ...s.pill.view,
                  })
                  .children(
                    h.view.style(s.pillAvatars.view).children(
                      pending.slice(0, 3).map((e, index) =>
                        h.view
                          .key(`pill-${e.id}`)
                          .style({
                            ...s.pillAvatarRing.view,
                            ...(index > 0 && s.pillAvatarOverlap.view),
                          })
                          .children(avatar(e.who, e.hue, true)),
                      ),
                    ),
                    h.text
                      .style({
                        ...chrome.button.text,
                        ...chrome.outline.text,
                        ...chrome.semibold.text,
                      })
                      .children(BlockActivityFeedState.plural(pending.length, 'new update')),
                    icon(h, { icon: ArrowUp, size: 16, color: theme.fg }),
                  ),
              ),
          shown.length === 0
            ? h.text.style(s.empty.text).children('Nothing here yet.')
            : h.scroll
                .prop('nestedScrollEnabled', true)
                .style(s.list.view)
                .children(
                  days.map((day) => {
                    const [name, date] = BlockActivityFeedState.dayHeading(day);
                    return h.view
                      .key(`day-${day}`)
                      .style(s.day.view)
                      .children(
                        h.text
                          .prop('accessibilityRole', 'header')
                          .style(s.dayHeading.text)
                          .children(name, h.text.style(s.dayDate.text).children(` ${date}`)),
                        h.view
                          .style(s.items.view)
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
 * tap to bring them in, so the list never shifts under your thumb.
 */
export function blockActivityFeed<M>(h: ThemedH<M>, options: BlockActivityFeedOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
