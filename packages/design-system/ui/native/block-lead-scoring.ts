import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import type { BlockLeadScoringOptions } from '@repo/design-system/ui/block-lead-scoring-options';
import * as BlockLeadScoringState from '@repo/design-system/ui/block-lead-scoring-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown, ChevronUp, RotateCw, Share2, Square } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;
const RING = 36;
const RADIUS = 15;

/** The arc of a score ring, clockwise from the top, in a 36 by 36 box. */
function ringArc(score: number) {
  const share = Math.min(0.9999, Math.max(0.02, score / 100));
  const angle = share * 2 * Math.PI;
  const x = 18 + RADIUS * Math.sin(angle);
  const y = 18 - RADIUS * Math.cos(angle);
  return `M 18 ${18 - RADIUS} A ${RADIUS} ${RADIUS} 0 ${share > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
}

const Control = Native.component({
  ...BlockLeadScoringState.blockLeadScoringSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockLeadScoringState.blockLeadScoringState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const v = BlockLeadScoringState.blockLeadScoringView(props, model);
    const { l } = v;
    const fillOf = (slot: DataSlot) => theme[`data${slot}Fill`];
    const ringStroke = { good: theme.successFill, mid: theme.accent, low: theme.warningFill };
    const label = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textLabel,
      lineHeight: NativeTokens.nativeMetrics.labelLineHeight,
      color: theme.fg,
    };
    const caption = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textCaption,
      lineHeight: NativeTokens.nativeMetrics.captionLineHeight,
      color: theme.fgMuted,
    };

    const sortTab = (by: 'score' | 'newest', text: string) => {
      const on = model.sort === by;
      return Pressable(h, {
        onPress: BlockLeadScoringState.BlockLeadScoringMessage.Sort({ by }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(`sort-${by}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', text)
        .prop('accessibilityState', { selected: on })
        .style({
          minHeight: NativeTokens.nativeMetrics.controlHeight,
          justifyContent: 'center',
          paddingHorizontal: sp * 4,
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
          backgroundColor: on ? theme.press : 'transparent',
        })
        .children(
          h.text
            .style({
              ...label,
              fontWeight: on ? '500' : '400',
              color: on ? theme.fg : theme.fgMuted,
            })
            .children(text),
        );
    };

    const ring = (id: string, score: number, band: 'good' | 'mid' | 'low', scoring: boolean) =>
      h.view
        .key(`ring-${id}`)
        .style({
          width: RING,
          height: RING,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: scoring ? 0.5 : 1,
        })
        .children(
          ChartSvg.chartSurface
            .style({ position: 'absolute', width: RING, height: RING })
            .prop('vbWidth', RING)
            .prop('vbHeight', RING)
            .prop('bbWidth', RING)
            .prop('bbHeight', RING)
            .children(
              ChartSvg.chartPath
                .prop('d', ringArc(score))
                .prop('fill', 'none')
                .prop('stroke', ringStroke[band])
                .prop('strokeWidth', 3)
                .prop('strokeLinecap', 'round'),
            ),
          h.text
            .style({ ...caption, fontWeight: '600', color: theme.fg })
            .children(rollingNumber(h, { key: `score-${id}`, text: String(score) })),
        );

    const detail = (lead: (typeof props.leads)[number], r: ReturnType<typeof v.lead>) =>
      h.view
        .key(`detail-${lead.id}`)
        .prop('accessibilityLabel', r.whyText)
        .style({ gap: sp * 4, paddingHorizontal: sp * 4, paddingBottom: sp * 5 })
        .children(
          lead.tags.length !== 0 &&
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
              lead.tags.map((t) =>
                h.text
                  .key(t)
                  .style({
                    ...caption,
                    color: theme.fg,
                    paddingHorizontal: sp * 3,
                    paddingVertical: sp,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    borderWidth: NativeTokens.nativeMetrics.hairline,
                    borderColor: theme.line,
                  })
                  .children(t),
              ),
            ),
          h.view.style({ gap: sp * 3 }).children(
            v.factors.map((f, j) => {
              const val = lead.scores[j] ?? 0;
              return h.view
                .key(f.label)
                .prop('accessible', true)
                .prop('accessibilityLabel', `${f.label}: ${val}`)
                .style({ gap: sp })
                .children(
                  h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
                    h.text.style(caption).children(f.label),
                    h.text
                      .style({
                        ...caption,
                        fontWeight: '600',
                        color: theme.fg,
                        fontVariant: ['tabular-nums'],
                      })
                      .children(String(val)),
                  ),
                  h.view
                    .style({
                      height: sp,
                      borderRadius: NativeTokens.nativeMetrics.radiusPill,
                      backgroundColor: theme.press,
                    })
                    .children(
                      h.view.style({
                        height: sp,
                        width: `${val}%`,
                        borderRadius: NativeTokens.nativeMetrics.radiusPill,
                        backgroundColor: fillOf(f.slot),
                      }),
                    ),
                );
            }),
          ),
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp * 3 })
            .children(
              button(h, {
                variant: 'secondary',
                icon: r.sent ? Check : Share2,
                label: r.send,
                accessibleName: r.sendName,
                loading: r.sending,
                loadingLabel: r.sendingText,
                disabled: r.sent,
                onPress: BlockLeadScoringState.BlockLeadScoringMessage.Send({ id: lead.id }),
              }).key(`send-${lead.id}`),
              r.sent &&
                props.sentNote !== '' &&
                h.text
                  .prop('accessibilityLiveRegion', 'polite')
                  .style(caption)
                  .children(props.sentNote),
            ),
        );

    const row = (lead: (typeof props.leads)[number], i: number) => {
      const r = v.lead(lead);
      const isOpen = model.open === lead.id;
      return h.view
        .key(`lead-${lead.id}`)
        .style({
          borderBottomWidth: i < v.order.length - 1 ? NativeTokens.nativeMetrics.hairline : 0,
          borderColor: theme.line,
        })
        .children(
          Pressable(h, {
            onPress: BlockLeadScoringState.BlockLeadScoringMessage.Toggled({ id: lead.id }),
            props: { pressedStyle: { backgroundColor: theme.press } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `${lead.name}, ${lead.role}. ${r.scoreText} ${r.age}`)
            .prop('accessibilityState', { expanded: isOpen, busy: lead.scoring })
            .style({
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: sp * 3,
              paddingHorizontal: sp * 4,
              paddingVertical: sp * 3,
            })
            .children(
              h.view
                .style({
                  width: sp * 8,
                  height: sp * 8,
                  marginTop: sp,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.press,
                })
                .children(
                  h.text
                    .style({ ...caption, fontWeight: '600', color: theme.fg })
                    .children(r.initials),
                ),
              h.view
                .style({ flex: 1, minWidth: 0 })
                .children(
                  h.text.style({ ...label, fontWeight: '600' }).children(lead.name),
                  h.text.style(caption).children(lead.role),
                  h.text.style({ ...label, color: theme.fgMuted }).children(lead.why),
                  h.text.style(caption).children(r.age),
                ),
              ring(lead.id, r.score, r.band, lead.scoring),
              icon(h, { icon: isOpen ? ChevronUp : ChevronDown, size: 16, color: theme.fgMuted }),
            ),
          isOpen && detail(lead, r),
        );
    };

    return h.view
      .prop('accessibilityLabel', props.title)
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            gap: sp * 3,
            paddingHorizontal: sp * 4,
            paddingVertical: sp * 4,
            borderBottomWidth: NativeTokens.nativeMetrics.hairline,
            borderColor: theme.line,
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children(props.title),
                props.status === 'ready' &&
                  h.text
                    .prop('accessibilityLiveRegion', 'polite')
                    .style(chrome.subtitle.text)
                    .children(v.summary),
              ),
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp * 2 })
              .children(
                h.view
                  .prop('accessibilityLabel', l.sort)
                  .style({ flexDirection: 'row', gap: sp })
                  .children(sortTab('score', l.byScore), sortTab('newest', l.byNewest)),
                button(h, {
                  variant: 'outline',
                  icon: props.rescoring ? Square : RotateCw,
                  label: props.rescoring ? l.stop : l.rescore,
                  accessibleName: props.rescoring ? l.stop : l.rescoreName,
                  disabled: props.status !== 'ready' || props.leads.length === 0,
                  onPress: props.rescoring
                    ? BlockLeadScoringState.BlockLeadScoringMessage.Stopped()
                    : BlockLeadScoringState.BlockLeadScoringMessage.Rescore(),
                }).key('rescore'),
              ),
          ),
        statusBody(h, {
          status: props.status,
          errorMessage: props.errorMessage,
          retry: props.canRetry
            ? BlockLeadScoringState.BlockLeadScoringMessage.Retried()
            : undefined,
          empty: props.empty,
          isEmpty: props.leads.length === 0,
          labels: l,
          rows: 5,
          ready: () => h.view.prop('accessibilityLabel', l.leads).children(v.order.map(row)),
        }),
      );
  },
});

/**
 * Inbound leads ranked by a score, each with the factors behind it and a send
 * to the sales tool. The caller scores the leads and answers rescore and send.
 */
export function blockLeadScoring<M>(h: ThemedH<M>, options: BlockLeadScoringOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockLeadScoringState.blockLeadScoringProps(options),
    onEmit: BlockLeadScoringState.blockLeadScoringEmit(options),
  });
}
