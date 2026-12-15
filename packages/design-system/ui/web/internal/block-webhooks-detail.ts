import * as BlockWebhooksData from '@repo/design-system/ui/block-webhooks-data';
import type { Delivery, Endpoint } from '@repo/design-system/ui/block-webhooks-data';
import * as BlockWebhooksState from '@repo/design-system/ui/block-webhooks-state';
import type { BlockWebhooksModel } from '@repo/design-system/ui/block-webhooks-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockWebhooks as s } from '@repo/design-system/ui/styles/block-webhooks';
import { blockWebhooksDetail as dStyles } from '@repo/design-system/ui/styles/block-webhooks-detail';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockWebhooksWeb as web } from '@repo/design-system/ui/web/internal/block-webhooks.stylex';
import { tabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { Html } from 'effect/ui/html';
import { LoaderCircle, RotateCw } from 'lucide';

type H = Html.H<typeof BlockWebhooksState.BlockWebhooksMessage.Type>;
type PillTone = 'success' | 'warning' | 'danger' | 'neutral';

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

export const pillTone = (tone: PillTone) =>
  Match.value(tone).pipe(
    Match.when('success', () => s.pillSuccess),
    Match.when('warning', () => s.pillWarning),
    Match.when('danger', () => s.pillDanger),
    Match.when('neutral', () => s.pillNeutral),
    Match.exhaustive,
  );

const deliveryTone = (state: Delivery['state']): PillTone => {
  if (state === 'retrying') {
    return 'warning';
  }
  return state === 'failed' ? 'danger' : 'success';
};

const attemptNote = (d: Delivery | undefined): string => {
  if (d === undefined) {
    return '';
  }
  if (d.retriedAt === null) {
    return `Attempt ${d.attempt} of ${d.attempt}, posted at ${BlockWebhooksData.formatClock(d.at)}`;
  }
  return `Attempt ${d.attempt} of ${d.attempt}, retried at ${BlockWebhooksData.formatClock(d.retriedAt)}`;
};

function hourlyChart(h: H, e: Endpoint) {
  const t = BlockWebhooksData.totals(e);
  const peak = Math.max(1, ...e.delivered.map((n, i) => n + (e.failed[i] ?? 0)));
  return h.div.class(css(dStyles.chartBlock)).children(
    h.div
      .class(css(dStyles.legend))
      .children(
        h.span
          .class(css(dStyles.legendItem, dStyles.metaText))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(dStyles.dot))
              .style({ backgroundColor: BlockWebhooksData.BAR_DELIVERED }),
            `${t.delivered} delivered`,
          ),
        h.span
          .class(css(dStyles.legendItem, dStyles.metaText))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(dStyles.dot))
              .style({ backgroundColor: BlockWebhooksData.BAR_FAILED }),
            `${t.failed} failed`,
          ),
      ),
    h.div
      .attr('role', 'img')
      .attr('aria-label', `Posts per hour: ${t.delivered} delivered, ${t.failed} failed`)
      .class(css(dStyles.barsWrap))
      .children(
        e.delivered.map((n, hour) => {
          const bad = e.failed[hour] ?? 0;
          return h.div
            .key(`bar-${e.id}-${hour}`)
            .attr('title', `${String(hour).padStart(2, '0')}:00, ${n} delivered, ${bad} failed`)
            .class(css(dStyles.barCol))
            .children(
              bad > 0
                ? h.span
                    .class(css(dStyles.barDot))
                    .style({ backgroundColor: BlockWebhooksData.BAR_FAILED })
                : '',
              bad > 0
                ? h.span.class(css(dStyles.barSegment)).style({
                    height: `${Math.max(4, Math.round((bad / peak) * 128))}px`,
                    backgroundColor: BlockWebhooksData.BAR_FAILED,
                  })
                : '',
              h.span.class(css(dStyles.barSegment)).style({
                height: `${Math.round((n / peak) * 128)}px`,
                backgroundColor: BlockWebhooksData.BAR_DELIVERED,
              }),
            );
        }),
      ),
    h.div
      .attr('aria-hidden', 'true')
      .class(css(dStyles.axisRow, dStyles.metaText))
      .children(h.span.children('00:00'), h.span.children('12:00'), h.span.children('23:00')),
  );
}

function inspector(h: H, model: BlockWebhooksModel, e: Endpoint) {
  const d = e.deliveries.find((x) => x.id === model.delivery) ?? e.deliveries[0];
  const v1 = d === undefined ? undefined : model.sigs[d.id];
  const hdrs =
    d === undefined ? { rows: [], fullText: '' } : BlockWebhooksData.deliveryHeaders(d, v1);
  let copyText = '';
  if (d !== undefined) {
    copyText = model.tab === 'headers' ? hdrs.fullText : BlockWebhooksData.payloadText(e, d);
  }
  const retrying = d?.state === 'retrying';

  return tabs(h, {
    key: 'webhooks-tabs',
    variant: 'underline',
    value: model.tab,
    onValueChange: (value) => BlockWebhooksState.BlockWebhooksMessage.SelectedTab({ value }),
    tabs: ['payload', 'headers'],
    view: (t) =>
      t.root({ className: css(dStyles.inspectorCol) }).children(
        h.div.class(css(dStyles.tabsBarRow)).children(
          t
            .list({ className: css(web.tabsAuto) })
            .children(
              t.trigger('payload').children('Payload'),
              t.trigger('headers').children('Headers'),
            ),
          h.div.class(css(dStyles.tabActions)).children(
            d !== undefined && d.state !== 'ok'
              ? h.button
                  .attr('type', 'button')
                  .disabled(retrying)
                  .attr(
                    'aria-label',
                    retrying
                      ? `Retrying ${d.event}`
                      : `Retry ${d.event} from ${BlockWebhooksData.formatClock(d.at)}`,
                  )
                  .class(
                    button(
                      blockChrome.h9,
                      blockChrome.semibold,
                      blockChrome.outline,
                      blockChromeWeb.hoverFill,
                      retrying && blockChrome.disabled,
                      retrying && blockChromeWeb.disabled,
                    ),
                  )
                  .on('click', BlockWebhooksState.BlockWebhooksMessage.Retried({ id: d.id }))
                  .children(
                    icon(h, {
                      icon: retrying ? LoaderCircle : RotateCw,
                      size: 14,
                      className: css(retrying && web.spin),
                    }),
                    retrying ? 'Retrying' : 'Retry',
                  )
              : '',
            d === undefined
              ? ''
              : copyButton(h, {
                  key: 'webhooks-copy-body',
                  value: copyText,
                  label: model.tab === 'headers' ? 'Copy headers' : 'Copy payload',
                }),
          ),
        ),
        h.p.class(css(dStyles.attemptNote)).children(attemptNote(d)),
        d === undefined
          ? h.div
              .class(css(dStyles.emptyBox))
              .children(
                h.p.class(css(dStyles.emptyText)).children('Posts to this endpoint show up here.'),
              )
          : [
              t.content('payload')?.children(
                h.pre
                  .attr('tabindex', '0')
                  .attr('aria-label', 'Payload')
                  .class(css(dStyles.codeBox, dStyles.codeText, web.scrollBox, web.preText))
                  .children(BlockWebhooksData.payloadText(e, d)),
              ),
              t.content('headers')?.children(
                h.dl
                  .attr('tabindex', '0')
                  .attr('aria-label', 'Headers')
                  .class(css(dStyles.codeBox, web.scrollBox, web.listReset))
                  .children(
                    hdrs.rows.map(([k, v]) =>
                      h.div
                        .key(k)
                        .class(css(dStyles.headerPair))
                        .children(
                          h.dt.class(css(dStyles.headerKey)).children(k),
                          h.dd.class(css(dStyles.headerVal, web.breakAll)).children(v),
                        ),
                    ),
                  ),
              ),
            ],
      ),
  });
}

export function renderEndpointDetail(h: H, model: BlockWebhooksModel, ep: Endpoint) {
  const historyRow = (d: Delivery) => {
    const on = d.id === model.delivery;
    return h.li.key(d.id).children(
      h.button
        .attr('type', 'button')
        .attr('aria-pressed', on ? 'true' : 'false')
        .class(
          css(
            dStyles.historyRow,
            web.rowButton,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
            on && dStyles.historyRowOn,
          ),
        )
        .on('click', BlockWebhooksState.BlockWebhooksMessage.SelectedDelivery({ id: d.id }))
        .children(
          h.span
            .class(
              css(s.pill, pillTone(deliveryTone(d.state)), s.pillStatus, blockChromeWeb.nowrap),
            )
            .children(d.state === 'retrying' ? 'Retrying' : BlockWebhooksData.statusLabel(d)),
          h.span.class(css(dStyles.eventName, blockChromeWeb.truncate)).children(d.event),
          h.span
            .class(css(dStyles.clockText, blockChromeWeb.tabular))
            .children(BlockWebhooksData.formatClock(d.at)),
          h.span
            .class(css(dStyles.latencyText, blockChromeWeb.tabular))
            .children(BlockWebhooksData.latencyLabel(d.ms)),
        ),
    );
  };

  return h.section
    .attr('aria-label', `${ep.name} deliveries`)
    .class(css(dStyles.detailSection))
    .children(
      h.div.class(css(dStyles.detailHead)).children(
        h.h3.class(css(dStyles.sectionHeading)).children(ep.name),
        h.div.class(css(dStyles.metaRow)).children(
          h.span.class(css(dStyles.metaText)).children(`Added by ${ep.addedBy} on ${ep.added}`),
          h.span.class(css(dStyles.secretGroup, dStyles.metaText)).children(
            'Secret',
            h.span
              .class(css(dStyles.secretValue))
              .children(BlockWebhooksData.maskSecret(ep.secret)),
            copyButton(h, {
              key: `webhooks-copy-secret-${ep.id}`,
              value: ep.secret,
              label: 'Copy signing secret',
            }),
          ),
          h.span.class(css(dStyles.metaText)).children(`API version ${ep.apiVersion}`),
        ),
      ),
      hourlyChart(h, ep),
      h.div
        .class(css(dStyles.split, web.splitGrid))
        .children(
          h.div
            .class(css(dStyles.historyCol))
            .children(
              h.h3.class(css(dStyles.sectionHeading)).children('Delivery history'),
              ep.deliveries.length === 0
                ? h.div
                    .class(css(dStyles.emptyBox))
                    .children(
                      h.p
                        .class(css(dStyles.emptyText))
                        .children('Nothing has been posted to this endpoint yet.'),
                    )
                : h.ul
                    .attr('aria-label', 'Delivery history')
                    .class(css(dStyles.historyList, web.listReset))
                    .children(ep.deliveries.map(historyRow)),
            ),
          inspector(h, model, ep),
        ),
    );
}
