import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockSelectionToolbarData from '@repo/design-system/ui/block-selection-toolbar-data';
import type { WaitingRequest } from '@repo/design-system/ui/block-selection-toolbar-data';
import type { BlockSelectionToolbarOptions } from '@repo/design-system/ui/block-selection-toolbar-options';
import * as BlockSelectionToolbarState from '@repo/design-system/ui/block-selection-toolbar-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Archive, Check, Trash2, X } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockSelectionToolbarState.blockSelectionToolbarSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSelectionToolbarState.blockSelectionToolbarState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { rows, count, all, notice, noticeText } =
      BlockSelectionToolbarState.blockSelectionToolbarView(model);

    const row = (r: WaitingRequest) => {
      const on = model.selected.includes(r.id);
      const id = `waiting-${r.id}`;
      return Pressable(h, {
        onPress: BlockSelectionToolbarState.BlockSelectionToolbarMessage.Toggled({
          id: r.id,
          on: !on,
        }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(r.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'checkbox')
        .prop('accessibilityState', { checked: on })
        .prop(
          'accessibilityLabel',
          `${r.name}, ${r.detail}, ${r.days} ${r.days === 1 ? 'day' : 'days'}`,
        )
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 3,
          borderRadius: sp * 2,
          paddingHorizontal: sp * 3,
          paddingVertical: sp * 2.5,
          backgroundColor: on ? theme.press : 'transparent',
        })
        .children(
          NativeCheckbox.checkbox(h, {
            key: id,
            id,
            checked: on,
            onCheckedChange: (next) =>
              BlockSelectionToolbarState.BlockSelectionToolbarMessage.Toggled({
                id: r.id,
                on: next,
              }),
          }),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(r.name),
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3,
                color: theme.fgMuted,
              })
              .children(r.detail),
          ),
          r.urgent &&
            h.view
              .style({
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                paddingHorizontal: sp * 2,
                paddingVertical: sp * 0.5,
                backgroundColor: nativeColor(BlockSelectionToolbarData.URGENT_CHIP.bg),
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3,
                    fontWeight: '500',
                    color: nativeColor(BlockSelectionToolbarData.URGENT_CHIP.fg),
                  })
                  .children('Urgent'),
              ),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3,
              color: theme.fgMuted,
              fontVariant: ['tabular-nums'],
            })
            .children(`${r.days} ${r.days === 1 ? 'day' : 'days'}`),
        );
    };

    const action = (
      label: string,
      icon: typeof Check,
      msg: typeof BlockSelectionToolbarState.BlockSelectionToolbarMessage.Type,
    ) =>
      Pressable(h, {
        onPress: msg,
        props: { pressedStyle: { opacity: 0.8 } },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 1.5,
          height: sp * 8,
          paddingHorizontal: sp * 2.5,
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
        })
        .children(
          uiIcon(h, { icon, size: 16, color: theme.fg }),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(label),
        );

    let allState: boolean | 'indeterminate' = false;
    if (all) {
      allState = true;
    } else if (count > 0) {
      allState = 'indeterminate';
    }

    return h.view
      .key('selection-toolbar')
      .prop('accessibilityLabel', 'Waiting list')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            ...chrome.header.view,
            flexWrap: 'wrap',
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Waiting list'),
                h.text
                  .style(chrome.subtitle.text)
                  .children(
                    `${BlockSelectionToolbarData.requestCountText(rows.length)} for an earlier slot`,
                  ),
              ),
            notice !== null &&
              h.view
                .key('notice')
                .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      color: theme.fgMuted,
                    })
                    .children(noticeText),
                  notice.kind !== 'offered' &&
                    Pressable(h, {
                      onPress: BlockSelectionToolbarState.BlockSelectionToolbarMessage.Undone(),
                      props: { pressedStyle: { opacity: 0.85 } },
                    })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', 'Undo')
                      .style({
                        ...chrome.button.view,
                        ...chrome.h8.view,
                        ...chrome.outline.view,
                      })
                      .children(
                        h.text
                          .style({ ...chrome.button.text, ...chrome.outline.text })
                          .children('Undo'),
                      ),
                ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: sp * 3,
            minHeight: sp * 11,
            paddingHorizontal: sp * 5,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderBottomColor: theme.line,
          })
          .children(
            NativeCheckbox.checkbox(h, {
              key: 'waiting-all',
              id: 'waiting-all',
              checked: allState,
              disabled: rows.length === 0,
              attrs: { 'aria-label': 'Select all requests' },
              onCheckedChange: () =>
                BlockSelectionToolbarState.BlockSelectionToolbarMessage.ToggledAll({ on: !all }),
            }),
            Pressable(h, {
              onPress: BlockSelectionToolbarState.BlockSelectionToolbarMessage.ToggledAll({
                on: !all,
              }),
              props: { disabled: rows.length === 0 },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', count > 0 ? `${count} of ${rows.length}` : 'Select all')
              .style({ flex: 1, paddingVertical: sp * 3 })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: theme.fgMuted,
                  })
                  .children(count > 0 ? `${count} of ${rows.length}` : 'Select all'),
              ),
          ),
        rows.length === 0
          ? h.view
              .style({ paddingHorizontal: sp * 5, paddingVertical: sp * 10, alignItems: 'center' })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: theme.fgMuted,
                  })
                  .children('No requests waiting.'),
              )
          : h.view
              .prop('accessibilityLabel', 'Requests')
              .style({ padding: sp * 2, gap: sp * 0.5 })
              .children(rows.map(row)),
        count !== 0 &&
          h.view
            .key('bar')
            .prop('accessible', true)
            .prop('accessibilityLabel', 'Selected requests')
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: sp * 1,
              margin: sp * 3,
              padding: sp * 1.5,
              paddingLeft: sp * 4,
              borderRadius: NativeTokens.nativeMetrics.radiusPill,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              backgroundColor: theme.surfaceRaised,
            })
            .children(
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', marginRight: sp * 2 })
                .children(
                  rollingNumber(h, { key: 'selected-count', text: String(count) }),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(` ${count === 1 ? 'request' : 'requests'} selected`),
                ),
              action(
                'Offer slot',
                Check,
                BlockSelectionToolbarState.BlockSelectionToolbarMessage.Offered(),
              ),
              action(
                'Archive',
                Archive,
                BlockSelectionToolbarState.BlockSelectionToolbarMessage.Archived(),
              ),
              action(
                'Delete',
                Trash2,
                BlockSelectionToolbarState.BlockSelectionToolbarMessage.Deleted(),
              ),
              Pressable(h, {
                onPress: BlockSelectionToolbarState.BlockSelectionToolbarMessage.Cleared(),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Clear selection')
                .style({
                  width: sp * 8,
                  height: sp * 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                })
                .children(uiIcon(h, { icon: X, size: 16, color: theme.fgMuted })),
            ),
      );
  },
});

export function blockSelectionToolbar<M>(
  h: ThemedH<M>,
  options: BlockSelectionToolbarOptions = {},
) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
