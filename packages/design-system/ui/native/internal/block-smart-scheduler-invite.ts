import { Pressable } from '@effect/ui-native/kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockSmartSchedulerData from '@repo/design-system/ui/block-smart-scheduler-data';
import type { Guest, Parsed, Suggestion } from '@repo/design-system/ui/block-smart-scheduler-data';
import * as BlockSmartSchedulerState from '@repo/design-system/ui/block-smart-scheduler-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, Copy, Video } from 'lucide';

type H = ThemedH<typeof BlockSmartSchedulerState.BlockSmartSchedulerMessage.Type>;
const sp = NativeTokens.nativeMetrics.spacing;

export function nativePersonChip(h: H, theme: NativePalette, g: Guest) {
  const tone = BlockSmartSchedulerData.PERSON_COLOR[g.color] ?? BlockColors.hueColors.sky;
  return h.view
    .key(`chip-${g.id}`)
    .prop('accessible', false)
    .style({
      width: sp * 7,
      height: sp * 7,
      borderRadius: NativeTokens.nativeMetrics.radiusPill,
      borderWidth: 2,
      borderColor: nativeColor(tone.fill),
      backgroundColor: nativeColor(BlockColors.withAlpha(tone.fill, 0.2)),
      alignItems: 'center',
      justifyContent: 'center',
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 11,
          fontWeight: '600',
          color: theme.fg,
        })
        .children(g.initials),
    );
}

export function nativeInviteCard(
  h: H,
  theme: NativePalette,
  opts: {
    readonly s: Suggestion;
    readonly p: Parsed;
    readonly sent: boolean;
    readonly title: string;
    readonly copied: boolean;
  },
) {
  const chrome = blockChrome(theme);
  const link = `meet.fernhill.example/rota-${opts.s.day}${Math.round(opts.s.start / 15)}`;
  return h.view
    .prop('accessibilityLabel', 'Draft invite')
    .style({
      gap: sp * 3,
      borderRadius: sp * 3,
      borderWidth: 1,
      borderColor: theme.line,
      padding: sp * 4,
    })
    .children(
      h.view.style({ gap: sp }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 12,
            color: theme.fgMuted,
          })
          .children('Title'),
        input(h, { disabled: opts.sent })
          .prop('accessibilityLabel', 'Title')
          .prop('value', opts.title)
          .style({ backgroundColor: theme.bg })
          .on('input', ({ value }) =>
            BlockSmartSchedulerState.BlockSmartSchedulerMessage.Edited2({ value }),
          ),
      ),
      h.text
        .style({ fontFamily: NativeTokens.nativeMetrics.fontFamily, fontSize: 14, color: theme.fg })
        .children(BlockSmartSchedulerData.slotLabel(opts.s, opts.p.minutes)),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
        ...opts.p.guests.map((g) => nativePersonChip(h, theme, g)),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            color: theme.fgMuted,
          })
          .children(`${opts.p.guests.length} guests`),
      ),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
        icon(h, { icon: Video, size: 16, color: theme.fgMuted }),
        h.text
          .prop('numberOfLines', 1)
          .style({
            flex: 1,
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            color: theme.fg,
          })
          .children(link),
        Pressable(h, { onPress: BlockSmartSchedulerState.BlockSmartSchedulerMessage.Copied() })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', opts.copied ? 'Copied' : 'Copy link')
          .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.ghostOnFg.view })
          .children(
            icon(h, { icon: opts.copied ? CircleCheck : Copy, size: 16, color: theme.fg }),
            h.text.style(chrome.ghostOnFg.text).children(opts.copied ? 'Copied' : 'Copy link'),
          ),
      ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTopWidth: 1,
          borderColor: theme.line,
          paddingTop: sp * 3,
        })
        .children(
          opts.sent
            ? h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 1.5 }).children(
                icon(h, { icon: CircleCheck, size: 16, color: theme.successFg }),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fg,
                  })
                  .children(`Invite sent to ${opts.p.guests.length} people`),
              )
            : h.view,
          opts.sent
            ? Pressable(h, {
                onPress: BlockSmartSchedulerState.BlockSmartSchedulerMessage.Restarted(),
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Find another time')
                .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.secondary.view })
                .children(h.text.style(chrome.secondary.text).children('Find another time'))
            : h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
                Pressable(h, {
                  onPress: BlockSmartSchedulerState.BlockSmartSchedulerMessage.WentBack(),
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Back')
                  .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.ghostOnFg.view })
                  .children(h.text.style(chrome.ghostOnFg.text).children('Back')),
                Pressable(h, {
                  onPress: BlockSmartSchedulerState.BlockSmartSchedulerMessage.Sent(),
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Send invite')
                  .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.primary.view })
                  .children(h.text.style(chrome.primary.text).children('Send invite')),
              ),
        ),
    );
}
