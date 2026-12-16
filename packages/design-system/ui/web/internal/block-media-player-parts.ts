import type { MediaTrack } from '@repo/design-system/ui/block-media-player-data';
import { blockMediaPlayerWeb as web } from '@repo/design-system/ui/web/internal/block-media-player.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function coverShapes<M>(h: Html.H<M>, track: MediaTrack) {
  const { from, to } = track;
  if (track.art === 'sun') {
    return [
      h.circle.key('sun').attrs({ cx: '64', cy: '40', r: '20', fill: to }),
      h.path.key('hill-1').attrs({
        d: 'M0 72 Q25 60 50 70 T100 66 V100 H0z',
        fill: to,
        'fill-opacity': '0.45',
      }),
      h.path.key('hill-2').attrs({
        d: 'M0 84 Q30 74 60 82 T100 80 V100 H0z',
        fill: to,
        'fill-opacity': '0.75',
      }),
    ];
  }
  if (track.art === 'waves') {
    return [
      ...[0, 1, 2, 3].map((i) =>
        h.path.key(`wave-${i}`).attrs({
          d: `M0 ${38 + i * 14} Q12.5 ${30 + i * 14} 25 ${38 + i * 14} T50 ${38 + i * 14} T75 ${38 + i * 14} T100 ${38 + i * 14}`,
          fill: 'none',
          stroke: from,
          'stroke-width': String(4 - i * 0.6),
          'stroke-linecap': 'round',
          opacity: String(1 - i * 0.18),
        }),
      ),
      h.circle.key('moon').attrs({
        cx: '24',
        cy: '22',
        r: '7',
        fill: from,
        'fill-opacity': '0.8',
      }),
    ];
  }
  return [
    ...[34, 26, 18, 10].map((r, i) =>
      h.circle.key(`ring-${r}`).attrs({
        cx: '50',
        cy: '50',
        r: String(r),
        fill: 'none',
        stroke: to,
        'stroke-width': '3.5',
        opacity: String(0.4 + i * 0.2),
      }),
    ),
    h.circle.key('dot').attrs({ cx: '50', cy: '50', r: '4', fill: to }),
  ];
}

export function mediaCoverSvg<M>(h: Html.H<M>, track: MediaTrack) {
  const { from, to } = track;
  const gradient = `media-cover-${track.id}`;
  const shapes = coverShapes(h, track);

  return h.svg
    .attrs({
      viewBox: '0 0 100 100',
      preserveAspectRatio: 'xMidYMid slice',
      'aria-hidden': 'true',
      class: css(web.coverSvg),
    })
    .children(
      h.defs.children(
        h.linearGradient
          .attrs({ id: gradient, x1: '0', y1: '0', x2: '0.4', y2: '1' })
          .children(
            h.stop.attrs({ offset: '0', 'stop-color': from }),
            h.stop.attrs({ offset: '1', 'stop-color': to, 'stop-opacity': '0.55' }),
          ),
      ),
      h.rect.attrs({ width: '100', height: '100', fill: `url(#${gradient})` }),
      ...shapes,
    );
}

export function mediaKeyHint<M>(h: Html.H<M>, keys: ReadonlyArray<string>, label: string) {
  return h.li.class(css(web.hintItem)).children(
    keys.map((k) => h.kbd.key(k).class(css(web.keyCap)).children(k)),
    h.span.children(label),
  );
}
