import { Pressable } from '@effect/ui-native/kit';
import * as BlockWebhooksData from '@repo/design-system/ui/block-webhooks-data';
import type { Delivery, Endpoint } from '@repo/design-system/ui/block-webhooks-data';
import * as BlockWebhooksState from '@repo/design-system/ui/block-webhooks-state';
import type { BlockWebhooksModel } from '@repo/design-system/ui/block-webhooks-state';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { blockWebhooks } from '@repo/design-system/ui/native/styles/block-webhooks';
import {
  blockWebhooksDetail,
  blockWebhooksDetailNative,
} from '@repo/design-system/ui/native/styles/block-webhooks-detail';
import { tabs } from '@repo/design-system/ui/native/tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';
import { LoaderCircle, RotateCw } from 'lucide';

type H = ThemedH<typeof BlockWebhooksState.BlockWebhooksMessage.Type>;
export type PillTone = 'success' | 'warning' | 'danger' | 'neutral';

export const pillLook = (theme: H['reads']['theme'], tone: PillTone) => {
  const s = blockWebhooks(theme);
  return Match.value(tone).pipe(
    Match.when('success', () => s.pillSuccess),
    Match.when('warning', () => s.pillWarning),
    Match.when('danger', () => s.pillDanger),
    Match.when('neutral', () => s.pillNeutral),
    Match.exhaustive,
  );
};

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
  const d = blockWebhooksDetail(h.reads.theme);
  const t = BlockWebhooksData.totals(e);
  const peak = Math.max(1, ...e.delivered.map((n, i) => n + (e.failed[i] ?? 0)));
  const deliveredHex = nativeColor(BlockWebhooksData.BAR_DELIVERED);
  const failedHex = nativeColor(BlockWebhooksData.BAR_FAILED);
  return h.view.style(d.chartBlock.view).children(
    h.view
      .style(d.legend.view)
      .children(
        h.view
          .style(d.legendItem.view)
          .children(
            h.view.style({ ...d.dot.view, backgroundColor: deliveredHex }),
            h.text.style(d.metaText.text).children(`${t.delivered} delivered`),
          ),
        h.view
          .style(d.legendItem.view)
          .children(
            h.view.style({ ...d.dot.view, backgroundColor: failedHex }),
            h.text.style(d.metaText.text).children(`${t.failed} failed`),
          ),
      ),
    h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'image')
      .prop('accessibilityLabel', `Posts per hour: ${t.delivered} delivered, ${t.failed} failed`)
      .style(d.barsWrap.view)
      .children(
        e.delivered.map((n, hour) => {
          const bad = e.failed[hour] ?? 0;
          return h.view
            .key(`bar-${e.id}-${hour}`)
            .style(d.barCol.view)
            .children(
              bad > 0 && h.view.style({ ...d.barDot.view, backgroundColor: failedHex }),
              bad > 0 &&
                h.view.style({
                  ...d.barSegment.view,
                  height: Math.max(4, Math.round((bad / peak) * 120)),
                  backgroundColor: failedHex,
                }),
              h.view.style({
                ...d.barSegment.view,
                height: Math.round((n / peak) * 120),
                backgroundColor: deliveredHex,
              }),
            );
        }),
      ),
    h.view
      .prop('accessible', false)
      .style(d.axisRow.view)
      .children(
        h.text.style(d.metaText.text).children('00:00'),
        h.text.style(d.metaText.text).children('12:00'),
        h.text.style(d.metaText.text).children('23:00'),
      ),
  );
}

function inspector(h: H, model: BlockWebhooksModel, e: Endpoint) {
  const { theme } = h.reads;
  const own = blockWebhooksDetail(theme);
  const over = blockWebhooksDetailNative(theme);
  const chrome = blockChrome(theme);
  const d = e.deliveries.find((x) => x.id === model.delivery) ?? e.deliveries[0];
  const v1 = d === undefined ? undefined : model.sigs[d.id];
  const hdrs =
    d === undefined ? { rows: [], fullText: '' } : BlockWebhooksData.deliveryHeaders(d, v1);
  let copyText = '';
  if (d !== undefined) {
    copyText = model.tab === 'headers' ? hdrs.fullText : BlockWebhooksData.payloadText(e, d);
  }
  const retrying = d?.state === 'retrying';
  const note = attemptNote(d);
  const retryView = {
    ...chrome.button.view,
    ...chrome.h9.view,
    ...chrome.outline.view,
    ...(retrying && chrome.disabled.view),
  };
  const retryText = { ...chrome.button.text, ...chrome.semibold.text, ...chrome.outline.text };

  return tabs(h, {
    key: 'webhooks-tabs',
    variant: 'underline',
    value: model.tab,
    onValueChange: (value) => BlockWebhooksState.BlockWebhooksMessage.SelectedTab({ value }),
    tabs: ['payload', 'headers'],
    view: (t) =>
      t.root().children(
        h.view.style(own.tabsBarRow.view).children(
          t
            .list()
            .children(
              t.trigger('payload').children('Payload'),
              t.trigger('headers').children('Headers'),
            ),
          h.view.style(own.tabActions.view).children(
            d !== undefined &&
              d.state !== 'ok' &&
              (retrying
                ? h.view
                : Pressable(h, {
                    onPress: BlockWebhooksState.BlockWebhooksMessage.Retried({ id: d.id }),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
              )
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop(
                  'accessibilityLabel',
                  retrying
                    ? `Retrying ${d.event}`
                    : `Retry ${d.event} from ${BlockWebhooksData.formatClock(d.at)}`,
                )
                .prop('accessibilityState', { disabled: retrying, busy: retrying })
                .style(retryView)
                .children(
                  icon(h, {
                    icon: retrying ? LoaderCircle : RotateCw,
                    size: 14,
                    color: theme.fg,
                  }),
                  h.text.style(retryText).children(retrying ? 'Retrying' : 'Retry'),
                ),
            d !== undefined &&
              copyButton(h, {
                key: 'webhooks-copy-body',
                value: copyText,
                label: model.tab === 'headers' ? 'Copy headers' : 'Copy payload',
              }),
          ),
        ),
        note !== '' && h.text.style(own.attemptNote.text).children(note),
        d === undefined
          ? h.view
              .style(own.emptyBox.view)
              .children(
                h.text.style(own.emptyText.text).children('Posts to this endpoint show up here.'),
              )
          : [
              t
                .content('payload')
                ?.children(
                  h.view
                    .style(own.codeBox.view)
                    .children(
                      h.text.style(own.codeText.text).children(BlockWebhooksData.payloadText(e, d)),
                    ),
                ),
              t.content('headers')?.children(
                h.view.style(own.codeBox.view).children(
                  hdrs.rows.map(([k, v]) =>
                    h.view
                      .key(k)
                      .style({ ...own.headerPair.view, ...over.headerPair.view })
                      .children(
                        h.text.style({ ...own.headerKey.text, ...over.headerKey.view }).children(k),
                        h.text.style(own.headerVal.text).children(v),
                      ),
                  ),
                ),
              ),
            ],
      ),
  });
}

export function renderEndpointDetail(h: H, model: BlockWebhooksModel, ep: Endpoint) {
  const { theme } = h.reads;
  const s = blockWebhooks(theme);
  const d = blockWebhooksDetail(theme);
  const over = blockWebhooksDetailNative(theme);

  const historyRow = (item: Delivery) => {
    const on = item.id === model.delivery;
    const look = pillLook(theme, deliveryTone(item.state));
    const badge = item.state === 'retrying' ? 'Retrying' : BlockWebhooksData.statusLabel(item);
    return Pressable(h, {
      onPress: BlockWebhooksState.BlockWebhooksMessage.SelectedDelivery({ id: item.id }),
      props: { pressedStyle: { opacity: 0.85 } },
    })
      .key(item.id)
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop(
        'accessibilityLabel',
        `${item.event}, ${badge}, ${BlockWebhooksData.formatClock(item.at)}, ${BlockWebhooksData.latencyLabel(item.ms)}`,
      )
      .prop('accessibilityState', { selected: on })
      .style({ ...d.historyRow.view, ...(on && d.historyRowOn.view) })
      .children(
        h.view
          .style({ ...s.pill.view, ...look.view, ...s.pillStatus.view })
          .children(h.text.style({ ...s.pill.text, ...look.text }).children(badge)),
        h.text.prop('numberOfLines', 1).style(d.eventName.text).children(item.event),
        h.text
          .style({ ...d.clockText.text, fontVariant: ['tabular-nums'] })
          .children(BlockWebhooksData.formatClock(item.at)),
      );
  };

  return h.view
    .prop('accessibilityLabel', `${ep.name} deliveries`)
    .style(d.detailSection.view)
    .children(
      h.view.style(d.detailHead.view).children(
        h.text.prop('accessibilityRole', 'header').style(d.sectionHeading.text).children(ep.name),
        h.view.style(d.metaRow.view).children(
          h.text.style(d.metaText.text).children(`Added by ${ep.addedBy} on ${ep.added}`),
          h.view.style(d.secretGroup.view).children(
            h.text.style(d.metaText.text).children('Secret'),
            h.text.style(d.secretValue.text).children(BlockWebhooksData.maskSecret(ep.secret)),
            copyButton(h, {
              key: `webhooks-copy-secret-${ep.id}`,
              value: ep.secret,
              label: 'Copy signing secret',
            }),
          ),
          h.text.style(d.metaText.text).children(`API version ${ep.apiVersion}`),
        ),
      ),
      hourlyChart(h, ep),
      h.view
        .style({ ...d.split.view, ...over.split.view })
        .children(
          h.view
            .style(d.historyCol.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(d.sectionHeading.text)
                .children('Delivery history'),
              ep.deliveries.length === 0
                ? h.view
                    .style(d.emptyBox.view)
                    .children(
                      h.text
                        .style(d.emptyText.text)
                        .children('Nothing has been posted to this endpoint yet.'),
                    )
                : h.view
                    .prop('accessibilityLabel', 'Delivery history')
                    .style(d.historyList.view)
                    .children(ep.deliveries.map(historyRow)),
            ),
          inspector(h, model, ep),
        ),
    );
}
