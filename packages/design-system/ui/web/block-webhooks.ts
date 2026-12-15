import * as BlockWebhooksData from '@repo/design-system/ui/block-webhooks-data';
import type { Endpoint } from '@repo/design-system/ui/block-webhooks-data';
import type { BlockWebhooksOptions } from '@repo/design-system/ui/block-webhooks-options';
import * as BlockWebhooksState from '@repo/design-system/ui/block-webhooks-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockWebhooks as s } from '@repo/design-system/ui/styles/block-webhooks';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockWebhooksDetail from '@repo/design-system/ui/web/internal/block-webhooks-detail';
import { blockWebhooksWeb as web } from '@repo/design-system/ui/web/internal/block-webhooks.stylex';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CircleCheck, Plus, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockWebhooksState.blockWebhooksSpec).make({
  ...BlockWebhooksState.blockWebhooksState,
  view: (h, model) => {
    const { endpoint: ep, summary } = BlockWebhooksState.blockWebhooksView(model);
    const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChromeWeb.buttonReset,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const statusBadge = (rate: number | null, bad: number) => {
      if (rate === null) {
        return h.span
          .class(css(s.pill, BlockWebhooksDetail.pillTone('neutral'), blockChromeWeb.nowrap))
          .children('Waiting');
      }
      if (bad > 0) {
        return h.span
          .class(css(s.pill, BlockWebhooksDetail.pillTone('warning'), blockChromeWeb.nowrap))
          .children(icon(h, { icon: TriangleAlert, size: 12 }), `${bad} failing`);
      }
      return h.span
        .class(css(s.pill, BlockWebhooksDetail.pillTone('success'), blockChromeWeb.nowrap))
        .children(icon(h, { icon: CircleCheck, size: 12 }), 'Healthy');
    };

    const addForm = h.form
      .key('add-form')
      .attr('aria-label', 'Add an endpoint')
      .class(css(s.addForm))
      .on('submit', BlockWebhooksState.BlockWebhooksMessage.SubmittedAdd(), {
        preventDefault: true,
      })
      .children(
        h.div.class(css(s.nameCol)).children(
          h.label.attr('for', 'webhooks-add-name').class(css(s.fieldLabel)).children('Name'),
          input(h)
            .attr('id', 'webhooks-add-name')
            .attr('placeholder', 'Room display')
            .attr('autocomplete', 'off')
            .attr('aria-invalid', model.addError === '' ? undefined : 'true')
            .attr('aria-describedby', model.addError === '' ? undefined : 'webhooks-add-error')
            .value(model.addName)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockWebhooksState.BlockWebhooksMessage.TypedName({ value }),
            )
            .onMount(FocusOnMount({})),
        ),
        h.div.class(css(s.urlCol)).children(
          h.label
            .attr('for', 'webhooks-add-url')
            .class(css(s.fieldLabel))
            .children('Endpoint address'),
          input(h)
            .attr('id', 'webhooks-add-url')
            .attr('inputmode', 'url')
            .attr('autocomplete', 'off')
            .attr('aria-invalid', model.addError === '' ? undefined : 'true')
            .attr('aria-describedby', model.addError === '' ? undefined : 'webhooks-add-error')
            .value(model.addUrl)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockWebhooksState.BlockWebhooksMessage.TypedUrl({ value }),
            ),
          model.addError === ''
            ? ''
            : h.p
                .attr('id', 'webhooks-add-error')
                .attr('role', 'alert')
                .class(css(s.errorText))
                .children(model.addError),
        ),
        h.div.class(css(s.addActions)).children(
          h.button
            .attr('type', 'button')
            .class(
              button(
                blockChrome.h9,
                blockChrome.semibold,
                blockChrome.ghostOnFg,
                blockChromeWeb.hoverFill,
              ),
            )
            .on('click', BlockWebhooksState.BlockWebhooksMessage.ClosedAdd())
            .children('Cancel'),
          h.button
            .attr('type', 'submit')
            .class(button(blockChrome.h9, blockChrome.semibold, blockChrome.primary))
            .children('Add'),
        ),
      );

    const endpointRow = (e: Endpoint) => {
      const t = BlockWebhooksData.totals(e);
      const bad = BlockWebhooksData.failing(e);
      const on = e.id === ep?.id;
      return h.li.key(e.id).children(
        h.button
          .attr('type', 'button')
          .attr('aria-pressed', on ? 'true' : 'false')
          .class(
            css(
              s.endpointRow,
              web.rowButton,
              blockChromeWeb.buttonReset,
              blockChromeWeb.interactive,
              blockChromeWeb.hoverFill,
              on && s.endpointRowOn,
            ),
          )
          .on('click', BlockWebhooksState.BlockWebhooksMessage.SelectedEndpoint({ id: e.id }))
          .children(
            h.span
              .class(css(s.endpointInfo))
              .children(
                h.span.class(css(s.endpointName)).children(e.name),
                h.span.class(css(s.endpointUrl, blockChromeWeb.truncate)).children(e.url),
              ),
            h.span.class(css(s.endpointRight)).children(
              t.rate === null
                ? h.span.class(css(s.rateText, s.rateMuted)).children('No posts yet')
                : rollingNumber(h, {
                    key: `rate-${e.id}`,
                    text: `${t.rate.toFixed(1)}%`,
                    className: css(s.rateText),
                  }),
              statusBadge(t.rate, bad),
            ),
          ),
      );
    };

    return h.section
      .attr('aria-label', 'Webhooks')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.div.class(css(s.header)).children(
          h.div
            .class(css(s.headerText))
            .children(
              h.h2.class(css(blockChrome.title)).children('Webhooks'),
              h.p
                .class(css(s.desc))
                .children(
                  'Fernhill signs every post with the endpoint secret. A failed post is retried 3 times over the next hour, or you can retry it now.',
                ),
              h.p.class(css(s.summary)).attr('aria-live', 'polite').children(summary),
            ),
          h.button
            .attr('type', 'button')
            .disabled(model.adding)
            .class(
              button(
                blockChrome.h9,
                blockChrome.semibold,
                blockChrome.outline,
                blockChromeWeb.hoverFill,
                model.adding && blockChrome.disabled,
                model.adding && blockChromeWeb.disabled,
              ),
            )
            .on('click', BlockWebhooksState.BlockWebhooksMessage.OpenedAdd())
            .children(icon(h, { icon: Plus, size: 14 }), 'Add endpoint'),
        ),
        model.adding ? addForm : '',
        h.ul
          .attr('aria-label', 'Endpoints')
          .class(css(s.endpointList, web.listReset))
          .children(model.endpoints.map(endpointRow)),
        ep === undefined ? '' : BlockWebhooksDetail.renderEndpointDetail(h, model, ep),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.notice),
      );
  },
});

/**
 * Webhooks monitor: endpoint health, 24-hour delivery bar chart, delivery
 * history, HMAC-SHA-256 signed headers/payload inspection and manual retries.
 */
export function blockWebhooks<M>(h: Html.H<M>, options: BlockWebhooksOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
