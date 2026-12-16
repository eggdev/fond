import * as BlockMediaPlayerData from '@repo/design-system/ui/block-media-player-data';
import type { BlockMediaPlayerOptions } from '@repo/design-system/ui/block-media-player-options';
import * as BlockMediaPlayerState from '@repo/design-system/ui/block-media-player-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { mediaPlayerKeys } from '@repo/design-system/ui/web/internal/block-media-player-mount';
import * as BlockMediaPlayerParts from '@repo/design-system/ui/web/internal/block-media-player-parts';
import { blockMediaPlayerWeb as web } from '@repo/design-system/ui/web/internal/block-media-player.stylex';
import { slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockMediaPlayerState.blockMediaPlayerSpec).make({
  ...BlockMediaPlayerState.blockMediaPlayerState,
  view: (h, model) => {
    const track = BlockMediaPlayerData.mediaTrackAt(model.track);
    const second = Math.min(track.seconds, Math.floor(model.position));
    const shown = model.muted ? 0 : model.volume;

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-labelledby', 'media-player-title')
      .onMount(mediaPlayerKeys({ track: model.track }))
      .children(
        h.header
          .class(css(blockChrome.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2
                  .attr('id', 'media-player-title')
                  .class(css(blockChrome.title))
                  .children('Fernhill radio'),
                h.p.class(css(blockChrome.subtitle)).children('Calm sound for the waiting room'),
              ),
          ),
        h.div.class(css(web.bodyGrid)).children(
          h.div.class(css(web.playerPane)).children(
            h.div.class(css(web.coverBox)).children(BlockMediaPlayerParts.mediaCoverSvg(h, track)),
            h.div
              .class(css(web.trackTitleWrap))
              .children(
                h.h3.class(css(web.trackTitle, blockChromeWeb.truncate)).children(track.title),
                h.p.class(css(web.trackAlbum, blockChromeWeb.truncate)).children(track.album),
              ),
            h.p
              .attr('role', 'status')
              .class(css(blockChromeWeb.srOnly))
              .children(`${model.playing ? 'Playing' : 'Paused,'} ${track.title}`),
            h.div.class(css(web.seekWrap)).children(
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
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.clockRow))
                .children(
                  h.span.children(BlockMediaPlayerData.fmtClock(second)),
                  h.span.children(BlockMediaPlayerData.fmtClock(track.seconds)),
                ),
            ),
            h.div.class(css(web.transportRow)).children(
              button(h, {
                variant: 'ghost',
                size: 'icon',
                onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Skipped({ by: -1 }),
              })
                .attr('aria-label', 'Previous track')
                .children(icon(h, { icon: SkipBack, size: 18 })),
              button(h, {
                size: 'icon',
                onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Toggled(),
                className: css(web.playBtn),
              })
                .attr('aria-label', model.playing ? 'Pause' : 'Play')
                .children(icon(h, { icon: model.playing ? Pause : Play, size: 20 })),
              button(h, {
                variant: 'ghost',
                size: 'icon',
                onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Skipped({ by: 1 }),
              })
                .attr('aria-label', 'Next track')
                .children(icon(h, { icon: SkipForward, size: 18 })),
            ),
            h.ul
              .attr('aria-label', 'Keyboard shortcuts')
              .class(css(web.hintsList))
              .children(
                BlockMediaPlayerParts.mediaKeyHint(h, ['Space'], 'Play or pause'),
                BlockMediaPlayerParts.mediaKeyHint(h, ['J', 'L'], 'Back or ahead 10 s'),
                BlockMediaPlayerParts.mediaKeyHint(h, ['P', 'N'], 'Previous or next'),
              ),
          ),
          h.div.class(css(web.playlistPane)).children(
            h.div.class(css(web.playlistTop)).children(
              h.div.children(
                h.h3.class(css(web.playlistTitle)).children('Playlist'),
                h.p
                  .class(css(web.playlistMeta))
                  .children(
                    `${BlockMediaPlayerData.MEDIA_TRACKS.length} tracks, ${BlockMediaPlayerData.fmtClock(BlockMediaPlayerData.MEDIA_TOTAL_SECONDS)}`,
                  ),
              ),
              h.div
                .attr('data-volume', '')
                .class(css(web.volRow))
                .children(
                  button(h, {
                    variant: 'ghost',
                    size: 'icon-sm',
                    onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Muted(),
                  })
                    .attr('aria-label', model.muted ? 'Unmute' : 'Mute')
                    .attr('aria-pressed', model.muted ? 'true' : 'false')
                    .children(icon(h, { icon: model.muted ? VolumeX : Volume2, size: 16 })),
                  (() => {
                    const volCls = css(web.volSlider);
                    return slider(h, {
                      key: 'media-player-volume',
                      ...(volCls === undefined ? {} : { className: volCls }),
                      value: [shown],
                      min: 0,
                      max: 100,
                      step: 1,
                      onValueChange: (v) =>
                        BlockMediaPlayerState.BlockMediaPlayerMessage.Volumed({ value: v[0] ?? 0 }),
                      attrs: {
                        'aria-label': 'Volume',
                        'aria-valuetext': `${Math.round(shown)}%`,
                      },
                    });
                  })(),
                ),
            ),
            h.ol
              .attr('aria-label', 'Tracks')
              .class(css(web.trackList))
              .children(
                BlockMediaPlayerData.MEDIA_TRACKS.map((t, i) => {
                  const active = i === model.track;
                  const barHeights = model.playing ? ['80%', '50%', '95%'] : ['30%', '30%', '30%'];
                  let trackStatus = '';
                  if (active) {
                    trackStatus = model.playing ? ', playing' : ', paused';
                  }
                  return h.li
                    .key(t.id)
                    .class(css(web.trackItem))
                    .children(
                      active
                        ? h.span
                            .attr('aria-hidden', 'true')
                            .class(css(web.trackActiveBg))
                            .children(h.span.class(css(web.trackActiveBar)))
                        : '',
                      button(h, {
                        variant: 'ghost',
                        onPress: BlockMediaPlayerState.BlockMediaPlayerMessage.Picked({ index: i }),
                        className: css(web.trackBtn),
                      })
                        .attr('aria-current', active ? 'true' : undefined)
                        .attr(
                          'aria-label',
                          `${t.title}, ${t.album}, ${BlockMediaPlayerData.spokenClock(t.seconds)}${trackStatus}`,
                        )
                        .children(
                          h.span.class(css(web.trackGrid)).children(
                            h.span.class(css(web.trackIdx)).children(
                              active
                                ? h.span
                                    .attr('aria-hidden', 'true')
                                    .class(css(web.eqWrap))
                                    .children(
                                      barHeights.map((ht, b) =>
                                        h.span
                                          .key(`bar-${b}`)
                                          .class(css(web.eqBar))
                                          .style({ height: ht }),
                                      ),
                                    )
                                : String(i + 1),
                            ),
                            h.span
                              .class(css(web.trackInfo))
                              .children(
                                h.span
                                  .class(
                                    css(
                                      web.trackRowName,
                                      blockChromeWeb.truncate,
                                      active && web.trackRowNameActive,
                                    ),
                                  )
                                  .children(t.title),
                                h.span
                                  .class(css(web.trackRowAlbum, blockChromeWeb.truncate))
                                  .children(t.album),
                              ),
                            h.span
                              .class(css(web.trackDur))
                              .children(BlockMediaPlayerData.fmtClock(t.seconds)),
                          ),
                        ),
                    );
                }),
              ),
          ),
        ),
      );
  },
});

export function blockMediaPlayer<M>(h: Html.H<M>, options: BlockMediaPlayerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
