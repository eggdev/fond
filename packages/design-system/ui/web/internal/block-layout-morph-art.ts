import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockLayoutMorphData from '@repo/design-system/ui/block-layout-morph-data';
import type { MorphRoom } from '@repo/design-system/ui/block-layout-morph-data';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockLayoutMorphWeb as web } from '@repo/design-system/ui/web/internal/block-layout-morph.stylex';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export function morphPicture<M>(h: Html.H<M>, room: MorphRoom) {
  const { fill } = BlockColors.hueColors[room.hue];
  const bg = BlockColors.withAlpha(fill, 0.22);
  const mid = BlockColors.withAlpha(fill, 0.55);

  const shapes = Match.value(room.art).pipe(
    Match.when('bed', () => [
      h.rect.key('a').attrs({ x: '14', y: '48', width: '56', height: '10', rx: '3', fill }),
      h.rect.key('b').attrs({ x: '14', y: '42', width: '16', height: '8', rx: '3', fill: mid }),
      h.path.key('c').attrs({
        d: 'M20 58v12M64 58v12',
        stroke: fill,
        'stroke-width': '2.5',
        'stroke-linecap': 'round',
      }),
    ]),
    Match.when('studio', () => [
      h.rect.key('a').attrs({ x: '10', y: '66', width: '32', height: '7', rx: '3', fill }),
      h.rect.key('b').attrs({ x: '48', y: '66', width: '32', height: '7', rx: '3', fill: mid }),
      h.circle.key('c').attrs({ cx: '98', cy: '62', r: '10', fill }),
      h.rect.key('d').attrs({ x: '10', y: '14', width: '4', height: '46', rx: '1', fill: mid }),
    ]),
    Match.when('pair', () => [
      h.rect.key('a').attrs({ x: '16', y: '40', width: '18', height: '22', rx: '4', fill }),
      h.rect.key('b').attrs({ x: '52', y: '40', width: '18', height: '22', rx: '4', fill }),
      h.rect.key('c').attrs({ x: '36', y: '56', width: '14', height: '4', rx: '1', fill: mid }),
      h.path.key('d').attrs({ d: 'M38 60v10M48 60v10', stroke: fill, 'stroke-width': '1.5' }),
    ]),
    Match.orElse(() => [
      h.rect.key('a').attrs({ x: '10', y: '50', width: '62', height: '9', rx: '3', fill }),
      h.path.key('b').attrs({
        d: 'M16 59v11M66 59v11',
        stroke: fill,
        'stroke-width': '2.5',
        'stroke-linecap': 'round',
      }),
      h.rect.key('c').attrs({ x: '88', y: '56', width: '12', height: '14', rx: '2', fill: mid }),
      h.circle.key('d').attrs({ cx: '94', cy: '48', r: '9', fill }),
    ]),
  );

  return h.svg
    .attrs({
      viewBox: '0 0 120 90',
      preserveAspectRatio: 'xMidYMid slice',
      'aria-hidden': 'true',
      class: css(web.svgFull),
    })
    .children(
      h.rect.key('sky').attrs({ width: '120', height: '90', fill: bg }),
      h.rect
        .key('floor')
        .attrs({ x: '0', y: '62', width: '120', height: '28', fill: mid, opacity: '0.45' }),
      h.rect.key('window').attrs({
        x: '78',
        y: '12',
        width: '28',
        height: '26',
        rx: '2',
        fill: 'var(--surface)',
        opacity: '0.8',
      }),
      h.path.key('frame').attrs({
        d: 'M92 12v26M78 25h28',
        stroke: fill,
        'stroke-width': '1.2',
        opacity: '0.5',
      }),
      ...shapes,
    );
}

export function morphCardFace<M>(h: Html.H<M>, room: MorphRoom, list: boolean) {
  const hue = BlockColors.hueColors[room.hue];
  const tileBg = BlockColors.withAlpha(hue.fill, 0.15);

  if (list) {
    return h.span
      .class(css(web.listFace))
      .children(
        h.span
          .class(css(web.listThumb))
          .children(
            room.art === 'price'
              ? h.span.class(css(web.svgFull)).style({ backgroundColor: tileBg })
              : morphPicture(h, room),
          ),
        h.span
          .class(css(web.listMeta))
          .children(
            h.span.class(css(web.roomName, blockChromeWeb.truncate)).children(room.name),
            h.span.class(css(web.roomSub, blockChromeWeb.truncate)).children(room.building),
          ),
        h.span
          .class(css(web.listPrice, blockChromeWeb.tabular))
          .children(BlockLayoutMorphData.morphPriceLine(room)),
      );
  }

  return h.span
    .class(css(web.cardFace))
    .children(
      room.art === 'price'
        ? h.span
            .class(css(web.priceTile, blockChromeWeb.tabular))
            .style({ backgroundColor: tileBg, color: hue.ink })
            .children(`$${room.price}`)
        : h.span.class(css(web.cardArtWrap)).children(morphPicture(h, room)),
      h.span
        .class(css(web.cardFooter))
        .children(
          h.span.class(css(web.roomName, blockChromeWeb.truncate)).children(room.name),
          h.span
            .class(css(web.roomSub, blockChromeWeb.truncate))
            .children(
              room.art === 'price'
                ? `an hour, ${room.building}`
                : `${BlockLayoutMorphData.morphPriceLine(room)}, ${room.building}`,
            ),
        ),
    );
}
