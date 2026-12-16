import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockInboxTriageData from '@repo/design-system/ui/block-inbox-triage-data';
import type { InboxThread } from '@repo/design-system/ui/block-inbox-triage-data';
import type { BlockInboxTriageOptions } from '@repo/design-system/ui/block-inbox-triage-options';
import * as BlockInboxTriageState from '@repo/design-system/ui/block-inbox-triage-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Archive, Clock, Inbox } from 'lucide';

const Control = Native.component({
  ...BlockInboxTriageState.blockInboxTriageSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockInboxTriageState.blockInboxTriageState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { list, active, unread, count, emptyTitle, emptyText } =
      BlockInboxTriageState.blockInboxTriageView(model);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const row = (t: InboxThread) => {
      const on = t.id === active?.id;
      const open = model.open === t.id;
      const tone = BlockColors.hueColors[t.hue];
      return h.view.key(t.id).children(
        Pressable(h, {
          onPress: BlockInboxTriageState.BlockInboxTriageMessage.Toggled({ id: t.id }),
        })
          .prop('accessible', true)
          .prop('accessibilityLabel', `${t.who}: ${t.subject}`)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 8,
            backgroundColor: on || open ? theme.hover : 'transparent',
          })
          .children(
            h.view.style({
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: t.unread ? '#38bdf8' : 'transparent',
            }),
            h.view
              .style({
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: nativeColor(BlockColors.withAlpha(tone.fill, 0.2)),
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    fontWeight: '600',
                    color: nativeColor(tone.ink),
                  })
                  .children(BlockInboxTriageData.initialsOf(t.who)),
              ),
            h.view
              .style({ flex: 1, minWidth: 0 })
              .children(
                h.text.style({ ...bodyText, fontWeight: t.unread ? '600' : '400' }).children(t.who),
                h.text
                  .style({ ...bodyText, color: t.unread ? theme.fg : theme.fgMuted })
                  .children(t.subject),
              ),
            h.text.style(smallMuted).children(BlockInboxTriageData.stampOf(t.day, t.at)),
          ),
        open &&
          h.view
            .key('detail')
            .style({ paddingLeft: 64, paddingRight: 12, paddingBottom: 12, gap: 12 })
            .children(
              h.text.style(bodyText).children(t.body),
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
                model.folder !== 'archive' &&
                  button(h, {
                    variant: 'outline',
                    size: 'sm',
                    onPress: BlockInboxTriageState.BlockInboxTriageMessage.Archive({ id: t.id }),
                    label: 'Archive',
                  }).children(
                    h.view
                      .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                      .children(
                        icon(h, { icon: Archive, size: 16, color: theme.fg }),
                        h.text.style({ ...bodyText, fontWeight: '600' }).children('Archive'),
                      ),
                  ),
                model.folder !== 'snoozed' &&
                  button(h, {
                    variant: 'outline',
                    size: 'sm',
                    onPress: BlockInboxTriageState.BlockInboxTriageMessage.Snooze({ id: t.id }),
                    label: 'Snooze until Monday',
                  }).children(
                    h.view
                      .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                      .children(
                        icon(h, { icon: Clock, size: 16, color: theme.fg }),
                        h.text
                          .style({ ...bodyText, fontWeight: '600' })
                          .children('Snooze until Monday'),
                      ),
                  ),
              ),
            ),
      );
    };

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingHorizontal: 20,
          paddingTop: 20,
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'baseline', gap: 8 })
            .children(
              h.text.style(chrome.title.text).children('Harbour Street inbox'),
              h.view
                .style({ flexDirection: 'row', alignItems: 'baseline', gap: 4 })
                .children(
                  rollingNumber(h, { key: 'inbox-unread', text: String(unread) }).style(mutedText),
                  h.text.style(mutedText).children('unread'),
                ),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 10 }).children(
            h.text.style(mutedText).children('Unread only'),
            switchControl(h, {
              key: 'inbox-triage-unread',
              id: 'inbox-triage-unread',
              checked: model.unreadOnly,
              onCheckedChange: (on) =>
                BlockInboxTriageState.BlockInboxTriageMessage.UnreadOnly({ on }),
            }),
          ),
        ),
      h.view
        .style({
          flexDirection: 'row',
          gap: 4,
          marginTop: 12,
          paddingHorizontal: 20,
          borderWidth: 0,
          borderBottomWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          BlockInboxTriageData.INBOX_FOLDERS.map((f) => {
            const selected = model.folder === f.id;
            return Pressable(h, {
              onPress: BlockInboxTriageState.BlockInboxTriageMessage.Folder({ id: f.id, delta: 0 }),
            })
              .key(f.id)
              .prop('accessible', true)
              .prop('accessibilityLabel', f.label)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                height: 44,
                paddingHorizontal: 8,
                borderWidth: 0,
                borderBottomWidth: 2,
                borderStyle: 'solid',
                borderColor: selected ? '#38bdf8' : 'transparent',
              })
              .children(
                h.text
                  .style({
                    ...bodyText,
                    fontWeight: '500',
                    color: selected ? theme.fg : theme.fgMuted,
                  })
                  .children(f.label),
                rollingNumber(h, {
                  key: `inbox-count-${f.id}`,
                  text: String(count(f.id)),
                }).style(smallMuted),
              );
          }),
        ),
      h.view.style({ paddingHorizontal: 12, paddingVertical: 4, minHeight: 280 }).children(
        list.length === 0
          ? h.view
              .key('empty')
              .style({ alignItems: 'center', paddingVertical: 48, gap: 8 })
              .children(
                icon(h, { icon: Inbox, size: 24, color: theme.fgMuted }),
                h.text.style({ ...bodyText, fontWeight: '500' }).children(emptyTitle),
                h.text.style(mutedText).children(emptyText),
              )
          : h.view.key('list').children(list.map(row)),
      ),
      model.toastText !== '' &&
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            backgroundColor: theme.surfaceRaised,
          })
          .children(
            h.text.style({ ...bodyText, flex: 1 }).children(model.toastText),
            model.toastMove !== '' &&
              button(h, {
                size: 'sm',
                onPress: BlockInboxTriageState.BlockInboxTriageMessage.Undo({
                  id: model.toastMove,
                }),
                label: 'Undo',
              }),
          ),
    );
  },
});

/**
 * Clinic inbox triage: folder tabs, unread filter, expandable message detail,
 * archive/snooze with undo.
 */
export function blockInboxTriage<M>(h: ThemedH<M>, options: BlockInboxTriageOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
