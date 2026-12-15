import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockLayoutMorphData from '@repo/design-system/ui/block-layout-morph-data';
import type { BlockLayoutMorphOptions } from '@repo/design-system/ui/block-layout-morph-options';
import * as BlockLayoutMorphState from '@repo/design-system/ui/block-layout-morph-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockLayoutMorphArt from '@repo/design-system/ui/web/internal/block-layout-morph-art';
import { blockLayoutMorphWeb as web } from '@repo/design-system/ui/web/internal/block-layout-morph.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const GalleryMeasure = Mount.make('BlockLayoutMorphWidth', {}, (node) =>
  Effect.sync(() => {
    if (node instanceof HTMLElement && node.clientWidth > 0) {
      return BlockLayoutMorphState.BlockLayoutMorphMessage.Measured({
        width: Math.round(node.clientWidth),
      });
    }
    return Component.noop;
  }),
);

const Control = Html.component(BlockLayoutMorphState.blockLayoutMorphSpec).make({
  ...BlockLayoutMorphState.blockLayoutMorphState,
  view: (h, model) => {
    const layout = BlockLayoutMorphData.morphLayoutOf(model.layout, model.width, model.active);
    const list = model.layout === 'list';
    const isOpen = model.open >= 0;
    const galleryHeight = isOpen
      ? Math.max(layout.height, BlockLayoutMorphData.MORPH_DIALOG_HEIGHT)
      : layout.height;
    const clip =
      model.layout === 'stack' || model.layout === 'carousel' || model.layout === 'helix';
    const wrap = model.layout === 'stack' || model.layout === 'helix';
    const last = BlockLayoutMorphData.MORPH_ROOMS.length - 1;
    const move = (to: number) =>
      BlockLayoutMorphState.BlockLayoutMorphMessage.Moved({
        to: BlockLayoutMorphData.morphClamp(to, 0, last),
      });
    const step = (by: number) => {
      const next = model.active + by;
      return BlockLayoutMorphState.BlockLayoutMorphMessage.Moved({
        to: wrap
          ? (next + BlockLayoutMorphData.MORPH_ROOMS.length) %
            BlockLayoutMorphData.MORPH_ROOMS.length
          : BlockLayoutMorphData.morphClamp(next, 0, last),
      });
    };

    const radios = BlockLayoutMorphData.MORPH_LAYOUTS.map((l, i) => {
      const selected = model.layout === l.id;
      const to = (by: number) =>
        BlockLayoutMorphState.BlockLayoutMorphMessage.Picked({
          layout:
            BlockLayoutMorphData.MORPH_LAYOUTS[
              (i + by + BlockLayoutMorphData.MORPH_LAYOUTS.length) %
                BlockLayoutMorphData.MORPH_LAYOUTS.length
            ]?.id ?? 'grid',
        });
      return h.button
        .key(l.id)
        .attr('type', 'button')
        .attr('role', 'radio')
        .attr('aria-checked', selected ? 'true' : 'false')
        .attr('tabindex', selected ? '0' : '-1')
        .class(
          css(
            web.radioBtn,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            selected ? web.radioBtnActive : blockChromeWeb.hoverInk,
          ),
        )
        .on('click', BlockLayoutMorphState.BlockLayoutMorphMessage.Picked({ layout: l.id }))
        .on('keydown', ({ key }) => {
          let msg: typeof BlockLayoutMorphState.BlockLayoutMorphMessage.Type | undefined;
          if (key === 'ArrowRight' || key === 'ArrowDown') {
            msg = to(1);
          } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
            msg = to(-1);
          } else if (key === 'Home') {
            msg = BlockLayoutMorphState.BlockLayoutMorphMessage.Picked({
              layout: BlockLayoutMorphData.MORPH_LAYOUTS[0].id,
            });
          } else if (key === 'End') {
            msg = BlockLayoutMorphState.BlockLayoutMorphMessage.Picked({
              layout: BlockLayoutMorphData.MORPH_LAYOUTS.at(-1)?.id ?? 'helix',
            });
          }
          return msg;
        })
        .children(l.label);
    });

    const cards = BlockLayoutMorphData.MORPH_ROOMS.map((room, i) => {
      const pose = layout.poses[i];
      if (pose === undefined) {
        return null;
      }
      const active = model.active === i;
      const transform = `translate3d(${pose.x}px, ${pose.y}px, ${pose.z}px) scale(${pose.scale}) rotate(${pose.rotate}deg) rotateY(${pose.rotateY}deg)`;
      return h.li
        .key(`room-${i}`)
        .class(css(web.cardItem))
        .style({
          width: `${pose.w}px`,
          height: `${pose.h}px`,
          opacity: String(pose.opacity),
          zIndex: String(pose.layer),
          transform,
        })
        .children(
          h.button
            .attr('type', 'button')
            .attr('tabindex', active ? '0' : '-1')
            .attr('data-room', String(i))
            .attr(
              'aria-label',
              `${room.name}, ${room.building}, ${BlockLayoutMorphData.morphPriceLine(room)}`,
            )
            .attr('aria-haspopup', 'dialog')
            .class(
              css(
                web.cardBtn,
                blockChromeWeb.buttonReset,
                blockChromeWeb.interactive,
                list ? web.cardRoundedList : web.cardRounded,
                model.open === i && web.cardHidden,
              ),
            )
            .on('click', BlockLayoutMorphState.BlockLayoutMorphMessage.Opened({ index: i }))
            .on('keydown', ({ key }) => {
              let msg: typeof BlockLayoutMorphState.BlockLayoutMorphMessage.Type | undefined;
              if (key === 'ArrowLeft') {
                msg = BlockLayoutMorphState.BlockLayoutMorphMessage.Stepped({ by: -1 });
              } else if (key === 'ArrowRight') {
                msg = BlockLayoutMorphState.BlockLayoutMorphMessage.Stepped({ by: 1 });
              } else if (key === 'ArrowUp') {
                msg = step(-1);
              } else if (key === 'ArrowDown') {
                msg = step(1);
              } else if (key === 'Home') {
                msg = move(0);
              } else if (key === 'End') {
                msg = move(last);
              }
              return msg;
            })
            .children(BlockLayoutMorphArt.morphCardFace(h, room, list)),
        );
    });

    const openRoom = isOpen ? BlockLayoutMorphData.MORPH_ROOMS[model.open] : undefined;
    const requested = openRoom !== undefined && model.requested.includes(model.open);
    const dialog =
      openRoom === undefined
        ? null
        : h.div
            .key('dialog')
            .attr('role', 'dialog')
            .attr('aria-modal', 'true')
            .attr('aria-label', openRoom.name)
            .class(css(web.dialog))
            .style({ height: `${BlockLayoutMorphData.MORPH_DIALOG_HEIGHT}px` })
            .on('keydown', ({ key }) => {
              let msg: typeof BlockLayoutMorphState.BlockLayoutMorphMessage.Type | undefined;
              if (key === 'Escape') {
                msg = BlockLayoutMorphState.BlockLayoutMorphMessage.Closed();
              }
              return msg;
            })
            .children(
              h.div.class(css(web.dialogMedia)).children(
                openRoom.art === 'price'
                  ? h.span
                      .class(css(web.dialogPriceTile, blockChromeWeb.tabular))
                      .style({
                        backgroundColor: BlockColors.withAlpha(
                          BlockColors.hueColors[openRoom.hue].fill,
                          0.15,
                        ),
                        color: BlockColors.hueColors[openRoom.hue].ink,
                      })
                      .children(`$${openRoom.price}`)
                  : BlockLayoutMorphArt.morphPicture(h, openRoom),
              ),
              h.div.class(css(web.dialogInfo)).children(
                h.div.class(css(web.dialogHead)).children(
                  h.div.children(
                    h.h3.class(css(web.dialogTitle)).children(openRoom.name),
                    h.p.class(css(web.dialogSub)).children(openRoom.building),
                  ),
                  button(h, {
                    variant: 'ghost',
                    size: 'icon',
                    onPress: BlockLayoutMorphState.BlockLayoutMorphMessage.Closed(),
                  })
                    .attr('aria-label', 'Close')
                    .children(icon(h, { icon: X, size: 16 })),
                ),
                h.p.class(css(web.dialogBlurb)).children(openRoom.blurb),
                h.dl
                  .class(css(web.dialogDl))
                  .children(
                    h.dt.key('price-label').class(css(web.dialogDt)).children('Price'),
                    h.dd
                      .key('price')
                      .class(css(web.dialogDd))
                      .children(BlockLayoutMorphData.morphPriceLine(openRoom)),
                    h.dt.key('seats-label').class(css(web.dialogDt)).children('Seats'),
                    h.dd.key('seats').class(css(web.dialogDd)).children(String(openRoom.seats)),
                  ),
                button(h, {
                  variant: requested ? 'secondary' : 'primary',
                  onPress: BlockLayoutMorphState.BlockLayoutMorphMessage.Requested({
                    index: model.open,
                  }),
                  className: css(web.requestBtn),
                })
                  .attr('aria-pressed', requested ? 'true' : 'false')
                  .children(
                    ...(requested
                      ? [icon(h, { icon: Check, size: 16 }), 'Requested for tomorrow']
                      : ['Request this room']),
                  ),
                h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.status),
              ),
            );

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-labelledby', 'layout-morph-title')
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(web.titleWrap))
            .children(
              h.h2
                .attr('id', 'layout-morph-title')
                .class(css(web.title))
                .children('Rooms to book by the hour'),
              h.p
                .class(css(web.subtitle))
                .children(
                  'Twelve rooms across five Fernhill buildings. Pick a layout to see them another way.',
                ),
            ),
          h.div.class(css(web.radioScroll, blockChromeWeb.noScrollbar)).children(
            h.div
              .attr('role', 'radiogroup')
              .attr('aria-label', 'Layout')
              .class(css(web.radioGroup))
              .children(...radios),
          ),
        ),
        h.div.class(css(web.galleryWrap)).children(
          h.div
            .attr('data-gallery', '')
            .class(css(web.gallery, clip && web.galleryClip))
            .style({ height: `${galleryHeight}px`, perspective: '75rem' })
            .onMount(GalleryMeasure({}))
            .children(
              h.ul
                .attr('aria-label', `Rooms, ${model.layout} layout`)
                .class(css(web.listReset))
                .children(...cards),
              dialog,
            ),
          h.p
            .attr('aria-hidden', 'true')
            .class(css(web.hint))
            .children(
              'On a card, left and right change the layout, up and down move between rooms.',
            ),
        ),
      );
  },
});

export function blockLayoutMorph<M>(h: Html.H<M>, options: BlockLayoutMorphOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
