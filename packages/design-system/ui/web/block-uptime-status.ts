import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';
import type { BlockUptimeStatusOptions } from '@repo/design-system/ui/block-uptime-status-options';
import * as BlockUptimeStatusState from '@repo/design-system/ui/block-uptime-status-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockUptimeStatusMount from '@repo/design-system/ui/web/internal/block-uptime-status-mount';
import * as BlockUptimeStatusParts from '@repo/design-system/ui/web/internal/block-uptime-status-parts';
import { blockUptimeStatusWeb as web } from '@repo/design-system/ui/web/internal/block-uptime-status.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const RADIO_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const STRIP_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' ']);
const BAR_STYLE = { good: web.barGood, watch: web.barWatch, risk: web.barRisk } as const;
const BAR_FILL = { good: web.barFillGood, watch: web.barFillWatch, risk: web.barFillRisk } as const;

const Control = Html.component(BlockUptimeStatusState.blockUptimeStatusSpec).make({
  ...BlockUptimeStatusState.blockUptimeStatusState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockUptimeStatusState.blockUptimeStatusView(p, model);
    const { d } = v;
    const { labels } = d;
    const titleId = h.id('uptime-status-title');
    const ok = p.status === 'ready' && p.services.length > 0;
    const {
      selected,
      service,
      series,
      domainLow,
      domainHigh,
      ticks,
      avgMs,
      barService,
      barDay,
      chartAt,
      chartValue,
      chartWord,
      listed,
      opened,
      uptimeOf,
      statusOf,
    } = v;

    const strip = (i: number) => {
      const active = barService === i && barDay >= 0;
      const cells = globalThis.Array.from({ length: d.days }, (_, day) => {
        const status = d.statusOn(i, day);
        const lit = !active || barDay === day;
        return h.span
          .key(`d${day}`)
          .attr('data-hit', `b:${i}:${day}`)
          .class(css(web.barCell))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.barMark, BAR_STYLE[status], BAR_FILL[status]))
              .style({ opacity: lit ? '1' : '0.25' }),
          );
      });
      const found = active ? d.incidentOn(i, barDay) : undefined;
      const tipStatus = d.statusOn(i, barDay);
      const leftPct = ((barDay + 0.5) / d.days) * 100;
      return h.div
        .key(`strip-${i}`)
        .attrs({
          role: 'application',
          tabindex: '0',
          'aria-roledescription': labels.stripRole,
          'aria-label': BlockAnalytics.fill(labels.stripHelp, {
            service: d.serviceByIndex(i).name,
            days: String(d.days),
          }),
        })
        .class(css(web.strip))
        .on('focus', BlockUptimeStatusState.BlockUptimeStatusMessage.StripFocused({ service: i }))
        .on('blur', BlockUptimeStatusState.BlockUptimeStatusMessage.StripBlurred())
        .on(
          'keydown',
          ({ key }) =>
            STRIP_KEYS.has(key)
              ? BlockUptimeStatusState.BlockUptimeStatusMessage.StripKey({ service: i, key })
              : undefined,
          { preventDefault: true },
        )
        .children(
          ...cells,
          active &&
            h.div
              .key('tip')
              .attr('role', 'presentation')
              .class(css(web.tip))
              .style({
                width: '208px',
                left: `${leftPct}%`,
                top: '-4px',
                transform: BlockUptimeStatusParts.tipTransform(leftPct),
              })
              .children(
                h.p.class(css(web.tipSmall)).children(d.longDay(d.dayDate(barDay))),
                h.p
                  .class(css(web.tipMain))
                  .children(
                    BlockUptimeStatusParts.statusMark(h, tipStatus, 14),
                    found === undefined
                      ? d.statusLabel[tipStatus]
                      : `${d.statusLabel[tipStatus]}, ${d.minutes(found.minutes)}`,
                  ),
                found !== undefined && h.p.class(css(web.tipSmall)).children(found.title),
              ),
        );
    };

    const row = (i: number) => {
      const s = d.serviceByIndex(i);
      const checked = selected === i;
      const status = statusOf(i);
      return h.div
        .key(`row-${i}`)
        .class(css(web.serviceRow, checked && web.serviceRowOn))
        .children(
          h.button
            .key('radio')
            .attrs({
              type: 'button',
              role: 'radio',
              'aria-checked': checked ? 'true' : 'false',
              tabindex: checked ? '0' : '-1',
            })
            .class(css(web.radioBtn))
            .onMount(BlockUptimeStatusMount.uptimeFocusOn({ seq: checked ? model.moved : 0 }))
            .on('click', BlockUptimeStatusState.BlockUptimeStatusMessage.Selected({ index: i }))
            .on(
              'keydown',
              ({ key }) =>
                RADIO_KEYS.has(key)
                  ? BlockUptimeStatusState.BlockUptimeStatusMessage.RadioKey({ key })
                  : undefined,
              { preventDefault: true },
            )
            .children(
              h.span
                .key('name')
                .class(css(web.radioNameCell))
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(css(web.radioCircle, checked && web.radioCircleOn))
                    .children(checked && h.span.class(css(web.radioDot))),
                  h.span.class(css(web.serviceName, blockChromeWeb.truncate)).children(s.name),
                ),
              h.span
                .key('status')
                .class(css(web.statusCell))
                .children(BlockUptimeStatusParts.statusMark(h, status, 14), d.statusLabel[status]),
              h.span
                .key('uptime')
                .class(css(web.uptimeVal))
                .children(
                  rollingNumber(h, { key: `uptime-${i}`, text: d.uptimeText(uptimeOf(i)) }),
                  h.span
                    .class(css(blockChromeWeb.srOnly))
                    .children(
                      ` ${BlockAnalytics.fill(labels.uptimeOver, { days: d.count(d.days) })}`,
                    ),
                ),
            ),
          strip(i),
        );
    };

    const swatch = (status: Status, label: string, height: string) =>
      h.span
        .key(`legend-${status}`)
        .class(css(web.swatch))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.swatchBar, BAR_FILL[status]))
            .style({ height }),
          h.span.children(label),
        );

    const activeBarIncident =
      barService >= 0 && barDay >= 0 ? d.incidentOn(barService, barDay) : undefined;
    const barAnnouncement =
      barService >= 0 && barDay >= 0
        ? `${d.serviceByIndex(barService).name}, ${d.longDay(d.dayDate(barDay))}: ${d.statusLabel[d.statusOn(barService, barDay)]}${activeBarIncident ? `, ${activeBarIncident.title}, ${BlockAnalytics.fill(labels.minutesLong, { minutes: String(activeBarIncident.minutes) })}` : ''}.`
        : '';

    const header = h.header.class(css(web.header, analytics.header)).children(
      h.div.class(css(web.headerLead, analytics.headerLead)).children(
        ok && BlockUptimeStatusParts.statusMark(h, v.headStatus, 20, web.headerMark),
        h.div.class(css(blockChrome.headerLead)).children(
          h.h2
            .attr('id', titleId)
            .class(css(web.title))
            .children(ok ? v.headline : labels.title),
          p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      ),
    );
    if (!ok) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
        .class(css(blockChrome.card), p.className)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockUptimeStatusState.BlockUptimeStatusMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: p.services.length === 0,
            labels,
            rows: 5,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        header,
        h.div
          .key('services')
          .class(css(web.servicesWrap))
          .children(
            h.div
              .key('rows')
              .attrs({ role: 'radiogroup', 'aria-label': labels.serviceChart })
              .onMount(BlockUptimeStatusMount.uptimeBarTrack({ on: '1' }))
              .children(p.services.map((_, i) => row(i))),
            h.div
              .key('axis')
              .class(css(web.axisRow))
              .children(
                h.div
                  .class(css(web.legend))
                  .children(
                    swatch('good', labels.good, 'calc(var(--spacing) * 4)'),
                    swatch('watch', labels.watch, 'calc(var(--spacing) * 2.5)'),
                    swatch('risk', labels.risk, 'calc(var(--spacing) * 1)'),
                  ),
                h.div
                  .class(css(web.dates))
                  .children(
                    h.span.children(d.monthDay(d.dayDate(0))),
                    h.span.children(labels.today),
                  ),
              ),
          ),
        h.div
          .key('lower')
          .class(css(web.lower))
          .children(
            BlockUptimeStatusParts.renderResponsePane(h, d, {
              service,
              series,
              domainLow,
              domainHigh,
              ticks,
              avgMs,
              chartAt,
              chartValue,
              chartWord,
            }),
            BlockUptimeStatusParts.renderIncidentsPane(h, d, {
              listed,
              opened,
              selected,
              lastOpen: model.lastOpen,
              returned: model.returned,
            }),
          ),
        h.p
          .key('bar-status')
          .attr('role', 'status')
          .class(css(blockChromeWeb.srOnly))
          .children(barAnnouncement),
      );
  },
});

/**
 * Service status page: each service's days as a status strip, the picked
 * service's response times, and incidents with a detail view. The caller
 * owns the services and incidents; a live outage is a change to them.
 */
export function blockUptimeStatus<M>(h: Html.H<M>, options: BlockUptimeStatusOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockUptimeStatusState.blockUptimeStatusProps(options),
    onEmit: BlockUptimeStatusState.blockUptimeStatusEmit(options),
  });
}
