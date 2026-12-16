import { Pressable } from '@effect/ui-native/kit';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';
import type { UptimeData } from '@repo/design-system/ui/block-uptime-status-dataset';
import * as BlockUptimeStatusFormat from '@repo/design-system/ui/block-uptime-status-format';
import type { PlacedIncident } from '@repo/design-system/ui/block-uptime-status-format';
import * as BlockUptimeStatusState from '@repo/design-system/ui/block-uptime-status-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowLeft, CircleCheck, CircleX, TriangleAlert } from 'lucide';

const STATUS_ICONS = { good: CircleCheck, watch: TriangleAlert, risk: CircleX } as const;

export function nativeStatusMark<M>(h: ThemedH<M>, status: Status, size: number) {
  const t = h.reads.theme;
  const ink = { good: t.successFg, watch: t.warningFg, risk: t.errorFg };
  return icon(h, { icon: STATUS_ICONS[status], size, color: ink[status] });
}

type H = ThemedH<typeof BlockUptimeStatusState.BlockUptimeStatusMessage.Type>;

export function renderNativeIncidentsPane(
  h: H,
  d: UptimeData,
  args: {
    readonly listed: ReadonlyArray<PlacedIncident>;
    readonly opened: PlacedIncident | undefined;
    readonly selected: number;
  },
) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const { listed, opened, selected } = args;
  const bodyText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const mutedText = { ...bodyText, color: theme.fgMuted };
  const smallMuted = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };

  const listRow = (inc: PlacedIncident) =>
    Pressable(h, {
      onPress: BlockUptimeStatusState.BlockUptimeStatusMessage.OpenedIncident({ id: inc.id }),
      props: { pressedStyle: { opacity: 0.85 } },
    })
      .key(`inc-${inc.id}`)
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop(
        'accessibilityLabel',
        `${inc.title}, ${d.incidentDateText(inc)}, ${d.serviceByIndex(inc.service).name}, ${d.statusLabel[inc.status]}, ${d.minutes(inc.minutes)}`,
      )
      .style({
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
        paddingVertical: 10,
      })
      .children(
        h.view.style({ flex: 1, minWidth: 0 }).children(
          h.text
            .prop('numberOfLines', 1)
            .style({ ...bodyText, fontWeight: '500' })
            .children(inc.title),
          h.text
            .style(smallMuted)
            .children(`${d.incidentDateText(inc)}, ${d.serviceByIndex(inc.service).name}`),
        ),
        h.view
          .style({ alignItems: 'flex-end' })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
              .children(
                nativeStatusMark(h, inc.status, 14),
                h.text.style(bodyText).children(d.statusLabel[inc.status]),
              ),
            h.text.style(smallMuted).children(d.minutes(inc.minutes)),
          ),
      );

  const detailRow = (label: string, value: string) =>
    h.view
      .key(`detail-${label}`)
      .style({
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.text.style(mutedText).children(label),
        h.text.style({ ...bodyText, fontVariant: ['tabular-nums'] }).children(value),
      );

  return h.view
    .style({ padding: 20, gap: 10, borderTopWidth: 1, borderColor: theme.line })
    .children(
      opened === undefined
        ? h.view
            .key('list')
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(d.labels.incidents),
              listed.length === 0 &&
                h.text
                  .style(mutedText)
                  .children(BlockAnalytics.fill(d.labels.noIncidents, { days: String(d.days) })),
              ...listed.map(listRow),
            )
        : h.view
            .key('detail')
            .style({ gap: 10 })
            .children(
              Pressable(h, {
                onPress: BlockUptimeStatusState.BlockUptimeStatusMessage.ClosedIncident(),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', d.labels.allIncidents)
                .style({
                  ...chrome.button.view,
                  ...chrome.h8.view,
                  ...chrome.outline.view,
                  alignSelf: 'flex-start',
                })
                .children(
                  icon(h, { icon: ArrowLeft, size: 16, color: theme.fg }),
                  h.text
                    .style({ ...chrome.button.text, ...chrome.outline.text })
                    .children(d.labels.allIncidents),
                ),
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                .children(
                  nativeStatusMark(h, opened.status, 16),
                  h.text.style({ ...bodyText, fontWeight: '500' }).children(opened.title),
                ),
              h.text.style(mutedText).children(opened.effect),
              h.view
                .style({ borderTopWidth: 1, borderColor: theme.line })
                .children(
                  detailRow(d.labels.service, d.serviceByIndex(opened.service).name),
                  detailRow(d.labels.date, d.incidentDateText(opened)),
                  detailRow(d.labels.started, d.clockOf(opened.started)),
                  detailRow(
                    d.labels.resolved,
                    opened.ongoing === true
                      ? d.labels.ongoing
                      : d.clockOf(BlockUptimeStatusFormat.clockAdd(opened.started, opened.minutes)),
                  ),
                  detailRow(d.labels.length, d.minutes(opened.minutes)),
                  detailRow(d.labels.statusWord, d.statusLabel[opened.status]),
                ),
              opened.service !== selected &&
                Pressable(h, {
                  onPress: BlockUptimeStatusState.BlockUptimeStatusMessage.ShownInChart({
                    index: opened.service,
                  }),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop(
                    'accessibilityLabel',
                    BlockAnalytics.fill(d.labels.showInChart, {
                      service: d.serviceByIndex(opened.service).name,
                    }),
                  )
                  .style({
                    ...chrome.button.view,
                    ...chrome.h8.view,
                    ...chrome.ghost.view,
                    alignSelf: 'flex-start',
                  })
                  .children(
                    h.text.style({ ...bodyText, fontWeight: '500' }).children(
                      BlockAnalytics.fill(d.labels.showInChart, {
                        service: d.serviceByIndex(opened.service).name,
                      }),
                    ),
                  ),
            ),
    );
}
