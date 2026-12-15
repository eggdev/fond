import * as BlockProductDetailData from '@repo/design-system/ui/block-product-detail-data';
import * as BlockProductDetailState from '@repo/design-system/ui/block-product-detail-state';
import type { BlockProductDetailModel } from '@repo/design-system/ui/block-product-detail-state';
import { accordion } from '@repo/design-system/ui/web/accordion';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockProductDetailArt from '@repo/design-system/ui/web/internal/block-product-detail-art';
import { blockProductDetailWeb as web } from '@repo/design-system/ui/web/internal/block-product-detail.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleCheck, RefreshCw, Truck } from 'lucide';

export type DetailMessage = typeof BlockProductDetailState.BlockProductDetailMessage.Type;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export function galleryWeb(h: Html.H<DetailMessage>, model: BlockProductDetailModel) {
  const finish = BlockProductDetailData.detailFinishOf(model.finish);
  const pictureLabel =
    BlockProductDetailData.STOOL_VIEWS[model.slide] ?? BlockProductDetailData.STOOL_VIEWS[0];

  const carousel = h.div
    .key('carousel')
    .attr('role', 'region')
    .attr('aria-roledescription', 'carousel')
    .attr(
      'aria-label',
      `Pictures of ${BlockProductDetailData.DETAIL_TITLE}. Use the arrow keys to see the next picture.`,
    )
    .attr('tabindex', '0')
    .class(css(web.carousel, blockChromeWeb.interactive))
    .on('keydown', ({ key }: { readonly key: string }) => {
      let msg: DetailMessage | undefined;
      if (key === 'ArrowRight' || key === 'ArrowDown') {
        msg = BlockProductDetailState.BlockProductDetailMessage.Stepped({ by: 1 });
      } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
        msg = BlockProductDetailState.BlockProductDetailMessage.Stepped({ by: -1 });
      } else if (key === 'Home') {
        msg = BlockProductDetailState.BlockProductDetailMessage.MovedTo({ index: 0 });
      } else if (key === 'End') {
        msg = BlockProductDetailState.BlockProductDetailMessage.MovedTo({
          index: BlockProductDetailData.STOOL_VIEWS.length - 1,
        });
      }
      return msg;
    })
    .children(
      h.div
        .key('strip')
        .class(css(web.strip))
        .style({ transform: `translateX(${-model.slide * 100}%)` })
        .children(
          BlockProductDetailData.STOOL_VIEWS.map((_, index) =>
            h.div
              .key(`slide-${index}`)
              .attr('aria-hidden', index === model.slide ? 'false' : 'true')
              .class(css(web.slide))
              .children(BlockProductDetailArt.stoolArtWeb(h, { view: index, tone: finish.css })),
          ),
        ),
      h.span
        .key('count')
        .class(css(web.slideCount, blockChromeWeb.tabular))
        .children(`${model.slide + 1} of ${BlockProductDetailData.STOOL_VIEWS.length}`),
      h.p
        .key('live')
        .attr('aria-live', 'polite')
        .class(css(blockChromeWeb.srOnly))
        .children(
          `Picture ${model.slide + 1} of ${BlockProductDetailData.STOOL_VIEWS.length}: ${pictureLabel}, ${finish.name}.`,
        ),
    );

  const thumbs = h.div
    .key('thumbs')
    .attr('role', 'group')
    .attr('aria-label', 'Choose a picture')
    .class(css(web.thumbsGrid))
    .children(
      BlockProductDetailData.STOOL_VIEWS.map((label, index) => {
        const current = index === model.slide;
        return h.button
          .key(`thumb-${index}`)
          .attr('type', 'button')
          .attr('aria-label', label)
          .attr('aria-current', current ? 'true' : 'false')
          .class(css(web.thumbBtn, current && web.thumbBtnActive, blockChromeWeb.interactive))
          .on('click', BlockProductDetailState.BlockProductDetailMessage.MovedTo({ index }))
          .children(
            BlockProductDetailArt.stoolArtWeb(h, { view: index, tone: finish.css, slice: true }),
          );
      }),
    );

  return h.div.class(css(web.galleryCol)).children(carousel, thumbs);
}

export function pickersWeb(h: Html.H<DetailMessage>, model: BlockProductDetailModel) {
  const finish = BlockProductDetailData.detailFinishOf(model.finish);
  const size = BlockProductDetailData.detailSizeOf(model.size);

  const finishPicker = h.fieldset.class(css(web.fieldset)).children(
    h.legend
      .attr('id', 'product-detail-finish')
      .class(css(web.legend))
      .children(
        h.span.class(css(web.legendStrong)).children('Finish'),
        ' ',
        h.span.class(css(web.legendMuted)).children(finish.name),
      ),
    h.div
      .attr('role', 'radiogroup')
      .attr('aria-labelledby', 'product-detail-finish')
      .class(css(web.finishRow))
      .children(
        BlockProductDetailData.DETAIL_FINISHES.map((f) => {
          const on = model.finish === f.id;
          return h.button
            .key(f.id)
            .attr('type', 'button')
            .attr('role', 'radio')
            .attr('aria-checked', on ? 'true' : 'false')
            .attr('aria-label', f.name)
            .class(css(web.finishBtn, on && web.finishBtnOn, blockChromeWeb.interactive))
            .on(
              'click',
              BlockProductDetailState.BlockProductDetailMessage.PickedFinish({ finish: f.id }),
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.finishCircle))
                .style({ backgroundColor: f.css }),
            );
        }),
      ),
  );

  const sizePicker = h.fieldset.class(css(web.fieldset)).children(
    h.legend
      .attr('id', 'product-detail-size')
      .class(css(web.legend))
      .children(
        h.span.class(css(web.legendStrong)).children('Size'),
        ' ',
        h.span.class(css(web.legendMuted)).children(size.span),
      ),
    h.div
      .attr('role', 'radiogroup')
      .attr('aria-labelledby', 'product-detail-size')
      .class(css(web.sizeGrid))
      .children(
        BlockProductDetailData.DETAIL_SIZES.map((s) => {
          const on = model.size === s.id;
          return h.button
            .key(s.id)
            .attr('type', 'button')
            .attr('role', 'radio')
            .attr('aria-checked', on ? 'true' : 'false')
            .attr(
              'aria-label',
              `${s.name}, ${s.span}, ${BlockProductDetailData.detailUsd0(s.price)}`,
            )
            .class(css(web.sizeBtn, on && web.sizeBtnOn, blockChromeWeb.interactive))
            .on(
              'click',
              BlockProductDetailState.BlockProductDetailMessage.PickedSize({ size: s.id }),
            )
            .children(
              h.span.class(css(web.sizeName)).children(s.name),
              h.span
                .class(css(web.sizePrice, blockChromeWeb.tabular))
                .children(BlockProductDetailData.detailUsd0(s.price)),
            );
        }),
      ),
  );

  return { finishPicker, sizePicker };
}

export function promisesAndReviewsWeb<M>(h: Html.H<M>) {
  const promises = [
    { icon: Truck, strong: 'Free delivery', rest: 'Arrives Nov 16 to 18' },
    { icon: RefreshCw, strong: '30 day returns', rest: 'We collect it for free' },
    { icon: CircleCheck, strong: 'Five year warranty', rest: 'Covers the lift and base' },
  ] as const;

  const promisesEl = h.ul.class(css(web.promisesList)).children(
    promises.map((p) =>
      h.li
        .key(p.strong)
        .class(css(web.promiseItem))
        .children(
          icon(h, { icon: p.icon, size: 16 }),
          h.span.class(css(web.promiseStrong)).children(p.strong),
          h.span.class(css(web.promiseRest)).children(p.rest),
        ),
    ),
  );

  const maxCount = BlockProductDetailData.DETAIL_REVIEWS[0]?.count ?? 1;
  const reviewsEl = h.section
    .attr('aria-label', 'Reviews')
    .class(css(web.reviewsGrid))
    .children(
      h.div.class(css(web.ratingSummary)).children(
        h.span.class(css(web.ratingBig)).children(String(BlockProductDetailData.DETAIL_RATING)),
        BlockProductDetailArt.starsWeb(h, {
          key: 'product-detail-summary-stars',
          value: BlockProductDetailData.DETAIL_RATING,
        }),
        h.span
          .class(css(web.reviewCount))
          .children(`${BlockProductDetailData.DETAIL_REVIEW_TOTAL} reviews`),
      ),
      h.ul.class(css(web.barsList)).children(
        BlockProductDetailData.DETAIL_REVIEWS.map((r) =>
          h.li
            .key(`stars-${r.stars}`)
            .class(css(web.barRow))
            .children(
              h.span
                .class(css(web.legendMuted))
                .children(BlockProductDetailData.detailPlural(r.stars, 'star')),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.barTrack))
                .children(
                  h.span.class(css(web.barFill)).style({
                    backgroundColor: r.color,
                    width: `${(r.count / maxCount) * 100}%`,
                  }),
                ),
              h.span.class(css(web.barCount, blockChromeWeb.tabular)).children(String(r.count)),
            ),
        ),
      ),
    );

  const accordionEl = accordion(h, {
    key: 'product-detail-details',
    type: 'single',
    collapsible: true,
    defaultValue: 'care',
    view: (a) =>
      a.root().children(
        BlockProductDetailData.DETAIL_ACCORDION_ITEMS.map((d) =>
          a.item({
            value: d.value,
            view: (i) =>
              h.div.children(
                i.trigger().children(d.title),
                i.content().children(h.p.class(css(web.desc)).children(d.body)),
              ),
          }),
        ),
      ),
  });

  return { promisesEl, reviewsEl, accordionEl };
}
