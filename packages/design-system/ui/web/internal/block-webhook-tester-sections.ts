import * as BlockWebhookTesterState from '@repo/design-system/ui/block-webhook-tester-state';
import type { BlockWebhookTesterModel } from '@repo/design-system/ui/block-webhook-tester-state';
import * as BlockWebhooksData from '@repo/design-system/ui/block-webhooks-data';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockWebhookTesterPanels as p } from '@repo/design-system/ui/styles/block-webhook-tester-panels';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockWebhookTesterWeb as web } from '@repo/design-system/ui/web/internal/block-webhook-tester.stylex';
import { tabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleCheck, CircleX, LoaderCircle, RotateCw } from 'lucide';

type H = Html.H<typeof BlockWebhookTesterState.BlockWebhookTesterMessage.Type>;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
  css(
    blockChrome.button,
    blockChromeWeb.buttonReset,
    blockChromeWeb.interactive,
    blockChromeWeb.nowrap,
    ...looks,
  );

export function renderTesterResult(h: H, model: BlockWebhookTesterModel) {
  const { busy, copyResultText, copyResultLabel } =
    BlockWebhookTesterState.blockWebhookTesterView(model);
  const { answer } = model;
  return h.div.class(css(p.resultSection)).children(
    tabs(h, {
      key: 'webhook-tester-tabs',
      variant: 'underline',
      value: model.tab,
      onValueChange: (value) =>
        BlockWebhookTesterState.BlockWebhookTesterMessage.PickedTab({ value }),
      tabs: ['body', 'headers', 'request'],
      view: (t) =>
        t.root().children(
          h.div.class(css(p.resultBar)).children(
            t
              .list({ className: css(web.tabsAuto) })
              .children(
                t.trigger('body').children('Body'),
                t.trigger('headers').children('Headers'),
                t.trigger('request').children('Request'),
              ),
            answer === null
              ? ''
              : h.div.class(css(p.resultMeta)).children(
                  h.span
                    .class(css(p.pill, answer.status < 300 ? p.pillSuccess : p.pillDanger))
                    .children(`${answer.status} ${answer.statusText}`),
                  h.span
                    .class(css(answer.verified ? p.verifiedOk : p.verifiedErr))
                    .children(answer.verified ? 'Signature verified' : 'Signature mismatch'),
                  copyButton(h, {
                    key: 'webhook-tester-copy-result',
                    value: copyResultText,
                    label: copyResultLabel,
                  }),
                ),
          ),
          answer === null
            ? h.div
                .class(css(p.emptyBox))
                .children(
                  h.p
                    .class(css(p.emptyText))
                    .children(
                      busy
                        ? 'Waiting for the endpoint to answer.'
                        : 'Send a test event to see what the endpoint answers.',
                    ),
                )
            : h.div.class(css(p.panelWrap)).children(
                t.content('body')?.children(
                  h.pre
                    .attr('tabindex', '0')
                    .attr('aria-label', 'Response body')
                    .class(css(p.panel, p.panelCode, web.scrollPanel, web.preText))
                    .children(answer.body),
                ),
                t.content('headers')?.children(
                  h.dl
                    .attr('tabindex', '0')
                    .attr('aria-label', 'Response headers')
                    .class(css(p.panel, web.scrollPanel, web.listReset))
                    .children(
                      answer.headers.map((x) =>
                        h.div
                          .key(x.k)
                          .class(css(p.headerPair))
                          .children(
                            h.dt.class(css(p.headerKey)).children(x.k),
                            h.dd.class(css(p.headerVal, web.breakAll)).children(x.v),
                          ),
                      ),
                    ),
                ),
                t.content('request')?.children(
                  h.pre
                    .attr('tabindex', '0')
                    .attr('aria-label', 'Request as sent')
                    .class(css(p.panel, p.panelCode, web.scrollPanel, web.preText))
                    .children(answer.request),
                ),
              ),
        ),
    }),
  );
}

export function renderTesterDeliveries(h: H, model: BlockWebhookTesterModel) {
  const { failed } = BlockWebhookTesterState.blockWebhookTesterView(model);
  return h.section
    .attr('aria-label', 'Recent deliveries')
    .class(css(p.deliveries))
    .children(
      h.div
        .class(css(p.deliveriesHead))
        .children(
          h.h3.class(css(p.deliveriesTitle)).children('Recent deliveries'),
          h.span
            .class(css(p.deliveryMeta))
            .children(failed === 0 ? 'All delivered' : `${failed} failed`),
        ),
      h.ul.class(css(p.deliveriesList, web.listReset)).children(
        model.deliveries.map((d) => {
          const ok = d.status < 300;
          return h.li
            .key(d.id)
            .class(css(p.deliveryRow, web.deliveryGrid))
            .children(
              h.span
                .class(css(p.pill, ok ? p.pillSuccess : p.pillDanger, blockChromeWeb.nowrap))
                .children(
                  icon(h, { icon: ok ? CircleCheck : CircleX, size: 12 }),
                  String(d.status),
                ),
              h.span.class(css(p.deliveryEvent, blockChromeWeb.truncate)).children(d.event),
              h.span
                .class(css(p.deliveryMeta, web.textRight, blockChromeWeb.tabular))
                .children(BlockWebhooksData.formatClock(d.at, true)),
              h.span
                .class(css(p.deliveryMeta, web.textRight, blockChromeWeb.tabular))
                .children(`${d.ms} ms`),
              ok
                ? h.span.children('')
                : h.button
                    .attr('type', 'button')
                    .disabled(d.retrying)
                    .attr(
                      'aria-label',
                      d.retrying
                        ? `Retrying ${d.event}`
                        : `Retry ${d.event} from ${BlockWebhooksData.formatClock(d.at, true)}`,
                    )
                    .class(
                      button(
                        blockChrome.h8,
                        blockChrome.semibold,
                        blockChrome.ghostOnFg,
                        blockChromeWeb.hoverFill,
                        web.justifyEnd,
                        d.retrying && blockChrome.disabled,
                        d.retrying && blockChromeWeb.disabled,
                      ),
                    )
                    .on(
                      'click',
                      BlockWebhookTesterState.BlockWebhookTesterMessage.Retried({ id: d.id }),
                    )
                    .children(
                      icon(h, {
                        icon: d.retrying ? LoaderCircle : RotateCw,
                        size: 14,
                        className: css(d.retrying && web.spin),
                      }),
                      d.retrying ? 'Retrying' : 'Retry',
                    ),
            );
        }),
      ),
    );
}
