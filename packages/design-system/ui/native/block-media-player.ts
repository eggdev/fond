import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockMediaPlayerData from '@repo/design-system/ui/block-media-player-data';
import type { BlockMediaPlayerOptions } from '@repo/design-system/ui/block-media-player-options';
import * as BlockMediaPlayerState from '@repo/design-system/ui/block-media-player-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { mediaCoverNativeSvg } from '@repo/design-system/ui/native/internal/block-media-player-svg';
import { slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide';

const Control = Native.component({
  ...BlockMediaPlayerState.blockMediaPlayerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockMediaPlayerState.blockMediaPlayerState,
  view: (h: ThemedH<typeof BlockMediaPlayerState.BlockMediaPlayerMessage.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const track = BlockMediaPlayerData.mediaTrackAt(model.track);
    const second = Math.min(track.seconds, Math.floor(model.position));
    const shown = model.muted ? 0 : model.volume;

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

    return h.view.style(chrome.card.view).children(
      h.view
        .style(chrome.header.view)
        .children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children('Fernhill radio'),
              h.text.style(chrome.subtitle.text).children('Calm sound for the waiting room'),
            ),
        ),
      h.view.style({ padding: 20, gap: 16 }).children(
        h.view
          .style({
            width: 180,
            height: 180,
            alignSelf: 'center',
            borderRadius: 12,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.line,
          })
          .children(mediaCoverNativeSvg(track, 180)),
        h.view.style({ gap: 2 }).children(
          h.text
            .prop('numberOfLines', 1)
            .style({ ...bodyText, fontSize: 16, fontWeight: '600' })
            .children(track.title),
          h.text.prop('numberOfLines', 1).style(mutedText).children(track.album),
        ),
        h.view.style({ gap: 6 }).children(
          slider(h, {
            key: 'media-player-seek',
            value: [second],
            min: 0,
            max: track.seconds,
            step: 1,
            onValueChange: (v) =>
              BlockMediaPlayerState.BlockMediaPlayerMessage.Seeked({ to: v[0] ?? 0 }),
            attrs: {
              'aria-label': 'Seek',
              'aria-valuetext': `${BlockMediaPlayerData.spokenClock(second)} of ${BlockMediaPlayerData.spokenClock(track.seconds)}`,
            },
          }),
          h.view
            .style({ flexDirection: 'row', justifyContent: 'space-between' })
            .children(
              h.text
                .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                .children(BlockMediaPlayerData.fmtClock(second)),
              h.text
                .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                .children(BlockMediaPlayerData.fmtClock(track.seconds)),
            ),
        ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
          })
          .children(
            Pressable(h, {
              onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Skipped({ by: -1 }),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Previous track')
              .style({
                width: 36,
                height: 36,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(icon(h, { icon: SkipBack, size: 18, color: theme.fg })),
            Pressable(h, {
              onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Toggled(),
              props: { pressedStyle: { opacity: 0.9 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', model.playing ? 'Pause' : 'Play')
              .style({
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: theme.accent,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(
                icon(h, {
                  icon: model.playing ? Pause : Play,
                  size: 20,
                  color: theme.onAccent,
                }),
              ),
            Pressable(h, {
              onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Skipped({ by: 1 }),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Next track')
              .style({
                width: 36,
                height: 36,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(icon(h, { icon: SkipForward, size: 18, color: theme.fg })),
          ),
      ),
      h.view
        .style({
          borderTopWidth: 1,
          borderColor: theme.line,
          padding: 14,
          gap: 10,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 6,
            })
            .children(
              h.view.children(
                h.text.style({ ...bodyText, fontWeight: '500' }).children('Playlist'),
                h.text
                  .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                  .children(
                    `${BlockMediaPlayerData.MEDIA_TRACKS.length} tracks, ${BlockMediaPlayerData.fmtClock(BlockMediaPlayerData.MEDIA_TOTAL_SECONDS)}`,
                  ),
              ),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                Pressable(h, {
                  onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Muted(),
                  props: { pressedStyle: { opacity: 0.7 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', model.muted ? 'Unmute' : 'Mute')
                  .style({
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(
                    icon(h, {
                      icon: model.muted ? VolumeX : Volume2,
                      size: 16,
                      color: theme.fg,
                    }),
                  ),
                h.view.style({ width: 96 }).children(
                  slider(h, {
                    key: 'media-player-volume',
                    value: [shown],
                    min: 0,
                    max: 100,
                    step: 1,
                    onValueChange: (v) =>
                      BlockMediaPlayerState.BlockMediaPlayerMessage.Volumed({ value: v[0] ?? 0 }),
                    attrs: { 'aria-label': 'Volume' },
                  }),
                ),
              ),
            ),
          h.view.style({ gap: 2 }).children(
            BlockMediaPlayerData.MEDIA_TRACKS.map((t, i) => {
              const active = i === model.track;
              let trackGlyph = String(i + 1);
              if (active) {
                trackGlyph = model.playing ? '▶' : '❚❚';
              }
              return Pressable(h, {
                onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Picked({ index: i }),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .key(t.id)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', t.title)
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 8,
                  backgroundColor: active ? theme.press : 'transparent',
                })
                .children(
                  h.text
                    .style({
                      ...smallMuted,
                      width: 20,
                      textAlign: 'center',
                      color: active ? theme.accent : theme.fgMuted,
                      fontWeight: active ? '700' : '400',
                    })
                    .children(trackGlyph),
                  h.view.style({ flex: 1, minWidth: 0 }).children(
                    h.text
                      .prop('numberOfLines', 1)
                      .style({ ...bodyText, fontWeight: active ? '500' : '400' })
                      .children(t.title),
                    h.text.prop('numberOfLines', 1).style(smallMuted).children(t.album),
                  ),
                  h.text
                    .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                    .children(BlockMediaPlayerData.fmtClock(t.seconds)),
                );
            }),
          ),
        ),
    );
  },
});

export function blockMediaPlayer<M>(h: ThemedH<M>, options: BlockMediaPlayerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
