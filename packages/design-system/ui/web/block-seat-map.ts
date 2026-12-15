import * as BlockSeatMapData from '@repo/design-system/ui/block-seat-map-data';
import type { TierId } from '@repo/design-system/ui/block-seat-map-data';
import type { BlockSeatMapOptions } from '@repo/design-system/ui/block-seat-map-options';
import * as BlockSeatMapState from '@repo/design-system/ui/block-seat-map-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as BlockSeatMapSvg from '@repo/design-system/ui/web/internal/block-seat-map-svg';
import { blockSeatMapWeb as web } from '@repo/design-system/ui/web/internal/block-seat-map.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Calendar, Clock, Maximize, Minus, Plus, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const Control = Html.component(BlockSeatMapState.blockSeatMapSpec).make({
  ...BlockSeatMapState.blockSeatMapState,
  view: (h, model) => {
    const picked = new Set(model.picks);
    const taken = new Set(model.taken);
    const left = (tier: TierId) =>
      BlockSeatMapData.SEATS.filter(
        (s) => s.tier === tier && s.base === 'open' && !picked.has(s.id) && !taken.has(s.id),
      ).length;

    const zoomButton = (
      label: string,
      icon: Parameters<typeof uiIcon>[1]['icon'],
      message: typeof BlockSeatMapState.BlockSeatMapMessage.Type,
      disabled = false,
    ) =>
      button(h, { variant: 'outline', size: 'icon-sm', disabled, onPress: message })
        .key(label)
        .attr('aria-label', label)
        .children(uiIcon(h, { icon, size: 16 }));

    const mapBox = h.div
      .class(css(web.mapBox))
      .onMount(BlockSeatMapSvg.MapPointer({ focus: model.focus, tick: model.tick }))
      .children(
        BlockSeatMapSvg.renderWebSeatMapSvg(h, model),
        h.div
          .attr('role', 'group')
          .attr('aria-label', 'Zoom')
          .class(css(web.zoomGroup))
          .children(
            zoomButton(
              'Zoom in',
              Plus,
              BlockSeatMapState.BlockSeatMapMessage.Zoomed({ factor: BlockSeatMapData.ZOOM_STEP }),
              model.zoom >= BlockSeatMapData.MAX_ZOOM - 0.001,
            ),
            zoomButton(
              'Zoom out',
              Minus,
              BlockSeatMapState.BlockSeatMapMessage.Zoomed({
                factor: 1 / BlockSeatMapData.ZOOM_STEP,
              }),
              model.zoom <= 1.001,
            ),
            zoomButton(
              'Show the whole hall',
              Maximize,
              BlockSeatMapState.BlockSeatMapMessage.ResetView(),
            ),
          ),
      );

    const legend = h.ul
      .attr('aria-label', 'Seat key')
      .class(css(web.legend))
      .children(
        h.li
          .key('yours')
          .class(css(web.legendItem))
          .children(
            h.svg
              .attrs({ 'aria-hidden': 'true', viewBox: '0 0 16 16', class: css(web.legendSvg) })
              .children(
                h.circle.attrs({ cx: '8', cy: '8', r: '7', class: css(web.seatChosen) }),
                h.path.attrs({
                  d: 'M4.8 8.2l2.2 2.2 4.2-4.6',
                  fill: 'none',
                  stroke: 'var(--bg)',
                  'stroke-width': '1.8',
                  'stroke-linecap': 'round',
                }),
              ),
            'Your seat',
          ),
        h.li
          .key('hold')
          .class(css(web.legendItem))
          .children(
            h.svg
              .attrs({ 'aria-hidden': 'true', viewBox: '0 0 16 16', class: css(web.legendSvg) })
              .children(
                h.circle.attrs({
                  cx: '8',
                  cy: '8',
                  r: '6',
                  'stroke-width': '2',
                  class: css(web.seatHold),
                }),
              ),
            'On hold',
          ),
        h.li
          .key('sold')
          .class(css(web.legendItem))
          .children(
            h.svg
              .attrs({ 'aria-hidden': 'true', viewBox: '0 0 16 16', class: css(web.legendSvg) })
              .children(h.circle.attrs({ cx: '8', cy: '8', r: '4.5', class: css(web.seatSold) })),
            'Sold',
          ),
        h.li
          .key('wheelchair')
          .class(css(web.legendItem))
          .children(
            h.svg
              .attrs({ 'aria-hidden': 'true', viewBox: '0 0 16 16', class: css(web.legendSvg) })
              .children(
                h.rect
                  .attrs({ x: '1.5', y: '1.5', width: '13', height: '13', rx: '3.5' })
                  .style({ fill: BlockSeatMapData.tierOf('middle').color }),
              ),
            'Wheelchair space',
          ),
      );

    const lines = model.picks.flatMap((id, i) => {
      const s = BlockSeatMapData.SEAT_BY_ID.get(id);
      if (s === undefined) {
        return [];
      }
      const tier = BlockSeatMapData.tierOf(s.tier);
      return [
        h.li
          .key(id)
          .class(css(web.pickRow, i > 0 && web.pickRowRule))
          .children(
            h.span
              .class(css(web.pickName))
              .children(
                BlockSeatMapData.seatName(s),
                h.span.class(css(web.pickTier)).children(`, ${tier.name}`),
              ),
            h.span.class(css(web.pickRight)).children(
              h.span.children(BlockSeatMapData.usd(tier.price)),
              button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                className: css(web.removeBtn),
                onPress: BlockSeatMapState.BlockSeatMapMessage.RemovedSeat({ id }),
              })
                .attr('aria-label', `Remove ${BlockSeatMapData.seatName(s).toLowerCase()}`)
                .children(uiIcon(h, { icon: X, size: 14 })),
            ),
          ),
      ];
    });

    let rawSubtotal = 0;
    for (const id of model.picks) {
      const s = BlockSeatMapData.SEAT_BY_ID.get(id);
      if (s !== undefined) {
        rawSubtotal += BlockSeatMapData.tierOf(s.tier).price;
      }
    }
    const subtotal = BlockSeatMapData.cents(rawSubtotal);
    const fee = BlockSeatMapData.cents(model.picks.length * BlockSeatMapData.FEE);
    const remaining = model.remainingMs;

    const panel = h.div.class(css(web.panel)).children(
      h.div.class(css(web.panelCol)).children(
        h.div.class(css(web.panelHead)).children(
          h.h3
            .class(css(web.panelTitle))
            .children(
              'Your seats ',
              h.span
                .class(css(web.panelCount))
                .children(`${model.picks.length} of ${BlockSeatMapData.MAX_SEATS}`),
            ),
          remaining === 0
            ? ''
            : h.span
                .key('hold-timer')
                .attr('role', 'timer')
                .class(css(web.holdTimer))
                .children(
                  uiIcon(h, { icon: Clock, size: 16 }),
                  `Held for ${BlockSeatMapData.formatMinutes(remaining)}`,
                ),
        ),
        model.picks.length === 0
          ? h.p
              .class(css(web.emptyCopy))
              .children(
                'Choose up to six seats on the map. We hold them for ten minutes while you book.',
              )
          : h.ul.attr('aria-label', 'Chosen seats').class(css(web.pickList)).children(lines),
        h.dl.class(css(web.totals)).children(
          h.div
            .key('fee')
            .class(css(web.feeRow))
            .children(
              h.dt
                .class(css(web.feeLabel))
                .children(`Booking fee, ${BlockSeatMapData.usd(BlockSeatMapData.FEE)} a seat`),
              h.dd
                .class(css(web.ddReset))
                .children(
                  rollingNumber(h, { key: 'seat-map-fee', text: BlockSeatMapData.usd(fee) }),
                ),
            ),
          h.div
            .key('total')
            .class(css(web.totalRow))
            .children(
              h.dt.class(css(web.totalLabel)).children('Total'),
              h.dd.class(css(web.ddReset)).children(
                rollingNumber(h, {
                  key: 'seat-map-total',
                  text: BlockSeatMapData.usd(BlockSeatMapData.cents(subtotal + fee)),
                  className: css(web.totalAmount),
                }),
              ),
            ),
        ),
        h.p.attr('role', 'status').class(css(web.statusText)).children(model.status),
        button(h, {
          className: css(web.bookBtn),
          disabled: model.picks.length === 0,
          onPress: BlockSeatMapState.BlockSeatMapMessage.Booked(),
        }).children(
          model.picks.length === 0
            ? 'Choose a seat to book'
            : `Book ${BlockSeatMapData.plural(model.picks.length, 'seat')}`,
        ),
      ),
    );

    return h.section
      .attr('aria-labelledby', 'seat-map-title')
      .class(css(blockChrome.card, web.cardContainer), h.props.className)
      .children(
        h.header.class(css(web.headerRow)).children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.calendarBadge))
            .children(uiIcon(h, { icon: Calendar, size: 20 })),
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'seat-map-title')
                .class(css(blockChrome.title))
                .children('Steady hands: a suturing workshop'),
              h.p
                .class(css(blockChrome.subtitle))
                .children('Sat Nov 21, 10:00 am, Calder Lecture Theatre, Whitby'),
            ),
        ),
        h.div
          .attr('role', 'group')
          .attr('aria-label', 'Price tiers')
          .class(css(web.tiersBar))
          .children(
            BlockSeatMapData.TIERS.map((t) =>
              button(h, {
                variant: model.tier === t.id ? 'secondary' : 'outline',
                size: 'sm',
                className: css(web.tierButton),
                onPress: BlockSeatMapState.BlockSeatMapMessage.PickedTier({ tier: t.id }),
              })
                .key(t.id)
                .attr('aria-pressed', model.tier === t.id ? 'true' : 'false')
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(css(web.tierDot))
                    .style({ backgroundColor: t.color }),
                  t.name,
                  h.span.class(css(web.tierPrice)).children(BlockSeatMapData.usd0(t.price)),
                  h.span.class(css(web.tierLeft)).children(`${left(t.id)} left`),
                ),
            ),
          ),
        h.div
          .class(css(web.layoutGrid))
          .children(h.div.class(css(web.mapCol)).children(mapBox, legend), panel),
      );
  },
});

export function blockSeatMap<M>(h: Html.H<M>, options: BlockSeatMapOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
