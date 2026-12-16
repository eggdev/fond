import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockMrrWaterfallData from '@repo/design-system/ui/block-mrr-waterfall-data';
import type {
  BlockMrrWaterfallOptions,
  WaterfallKind,
} from '@repo/design-system/ui/block-mrr-waterfall-options';
import * as BlockMrrWaterfallState from '@repo/design-system/ui/block-mrr-waterfall-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp } from 'lucide';

const KINDS: ReadonlySet<string> = new Set(['new', 'upgrades', 'returned', 'downgrades', 'left']);
const isKind = (id: string): id is WaterfallKind => KINDS.has(id);

const Control = Native.component({
  ...BlockMrrWaterfallState.blockMrrWaterfallSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockMrrWaterfallState.blockMrrWaterfallState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const v = BlockMrrWaterfallState.blockMrrWaterfallView(props, model);
    const { labels, f, many } = v;
    const tone = { total: theme.fgMuted, gain: theme.successFg, loss: theme.warningFg };
    const {
      p,
      percent,
      steps,
      scale,
      show,
      showSigned,
      lo,
      step,
      at,
      kind,
      list,
      kept,
      keptPlus,
      gain,
      endingDeltaPct,
    } = v;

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

    const deltaUp = endingDeltaPct >= 0;
    const deltaColor = deltaUp ? theme.successFg : theme.warningFg;

    const stat = (
      id: string,
      label: string,
      value: string,
      extra?: Native.NoTextInput<
        typeof BlockMrrWaterfallState.BlockMrrWaterfallMessage.Type,
        never
      >,
      last = false,
    ) =>
      h.view
        .key(id)
        .style({
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderBottomWidth: last ? 0 : 1,
          borderColor: theme.line,
        })
        .children(
          h.text.style(mutedText).children(label),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 24,
              lineHeight: 32,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(rollingNumber(h, { key: `bridge-${id}`, text: value })),
          extra,
        );

    const header = h.view
      .style({
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 12,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.view
          .style({ gap: 2 })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(chrome.title.text)
              .children(props.title),
            props.subtitle !== '' && h.text.style(chrome.subtitle.text).children(props.subtitle),
          ),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
          props.periods.length > 1 &&
            blockRangePicker(h, {
              key: 'mrr-waterfall-period',
              label: labels.period,
              options: props.periods,
              value: v.range,
              onChange: (id) =>
                BlockMrrWaterfallState.BlockMrrWaterfallMessage.PickedPeriod({ id }),
            }),
          props.status === 'ready' &&
            p.start > 0 &&
            blockRangePicker(h, {
              key: 'mrr-waterfall-unit',
              label: labels.unit,
              options: [
                { value: 'money', label: labels.money },
                { value: 'percent', label: labels.percent },
              ],
              value: model.unit,
              onChange: (id) => BlockMrrWaterfallState.BlockMrrWaterfallMessage.PickedUnit({ id }),
            }),
        ),
      );
    if (props.status !== 'ready' || v.isEmpty) {
      return h.view
        .key('mrr-waterfall')
        .prop('accessibilityLabel', props.title)
        .prop('accessibilityState', { busy: props.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: props.status,
            errorMessage: props.errorMessage,
            retry: props.canRetry
              ? BlockMrrWaterfallState.BlockMrrWaterfallMessage.Retried()
              : undefined,
            empty: props.empty,
            isEmpty: v.isEmpty,
            labels,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('mrr-waterfall')
      .prop('accessibilityLabel', props.title)
      .style(chrome.card.view)
      .children(
        header,
        h.view.style({ borderBottomWidth: 1, borderColor: theme.line }).children(
          stat(
            'ending',
            labels.ending,
            f.money(p.end),
            v.hasStart &&
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 })
                .children(
                  icon(h, { icon: deltaUp ? ArrowUp : ArrowDown, size: 12, color: deltaColor }),
                  h.text
                    .style({
                      ...smallMuted,
                      fontWeight: '500',
                      color: deltaColor,
                      fontVariant: ['tabular-nums'],
                    })
                    .children(f.pct(Math.abs(endingDeltaPct))),
                ),
          ),
          stat('keptplus', labels.keptPlus, v.hasStart ? f.pct(keptPlus) : labels.notMeasured),
          stat('kept', labels.kept, v.hasStart ? f.pct(kept) : labels.notMeasured),
          stat('gain', labels.gainToLoss, `${gain.toFixed(1)}×`, undefined, true),
        ),
        h.view.style({ padding: 20, gap: 12 }).children(
          h.text.style(mutedText).children(v.headline),
          h.view.style({ gap: 6 }).children(
            ...steps.map((s) => {
              const interactive = s.tone !== 'total' && isKind(s.id);
              const selected = model.selected === s.id;
              const left = Math.max(0, Math.min(100, at(Math.min(s.from, s.to))));
              const right = Math.max(0, Math.min(100, at(Math.max(s.from, s.to))));
              const barLeftPct = s.tone === 'total' ? 0 : left;
              const barWidthPct = s.tone === 'total' ? right : Math.max(right - left, 1);
              const valueText = s.tone === 'total' ? show(scale(s.amount)) : showSigned(s.amount);

              const content = h.view
                .style({
                  height: 40,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingLeft: selected ? 6 : 8,
                  borderLeftWidth: selected ? 2 : 0,
                  borderColor: theme.fg,
                })
                .children(
                  h.text
                    .style({
                      ...bodyText,
                      width: 84,
                      fontWeight: selected ? '600' : '400',
                    })
                    .children(s.label),
                  h.view
                    .style({
                      flex: 1,
                      height: 22,
                      justifyContent: 'center',
                      position: 'relative',
                    })
                    .children(
                      h.view.style({
                        position: 'absolute',
                        left: `${barLeftPct}%`,
                        width: `${barWidthPct}%`,
                        height: 20,
                        borderRadius: 2,
                        backgroundColor: tone[s.tone],
                      }),
                    ),
                  h.text
                    .style({
                      ...bodyText,
                      width: 72,
                      textAlign: 'right',
                      fontVariant: ['tabular-nums'],
                    })
                    .children(valueText),
                );

              if (!interactive) {
                return h.view.key(s.id).children(content);
              }
              const stepKind = s.id;
              const accts = isKind(stepKind) ? p.accounts[stepKind] : [];
              return Pressable(h, {
                onPress: BlockMrrWaterfallState.BlockMrrWaterfallMessage.Selected({ kind: s.id }),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .key(s.id)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop(
                  'accessibilityLabel',
                  `${s.label}: ${many(accts.length, labels.accountOne, labels.accountMany)}, ${f.signedMoney(s.amount)}`,
                )
                .prop('accessibilityState', { selected })
                .children(content);
            }),
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingLeft: 92,
                paddingRight: 80,
                paddingTop: 4,
              })
              .children(
                h.text.style(smallMuted).children(percent ? f.pct(lo) : f.money(lo)),
                h.text
                  .style(smallMuted)
                  .children(percent ? f.pct(lo + 2 * step) : f.money(lo + 2 * step)),
              ),
          ),
          h.view
            .style({
              marginTop: 8,
              paddingTop: 12,
              borderTopWidth: 1,
              borderColor: theme.line,
              gap: 4,
            })
            .children(
              h.text.style({ ...bodyText, fontWeight: '600' }).children(kind.title),
              ...list.slice(0, BlockMrrWaterfallData.WATERFALL_MAX_ROWS).map((acct) =>
                h.view
                  .key(`${kind.kind}-${acct.name}`)
                  .style({
                    height: 36,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    borderBottomWidth: 1,
                    borderColor: theme.line,
                  })
                  .children(
                    h.text
                      .prop('numberOfLines', 1)
                      .style({ ...bodyText, fontWeight: '500', flex: 1 })
                      .children(acct.name),
                    h.text
                      .prop('numberOfLines', 1)
                      .style({ ...mutedText, width: 70 })
                      .children(acct.plan),
                    h.text
                      .style({ ...bodyText, fontVariant: ['tabular-nums'] })
                      .children(
                        percent
                          ? f.signedPct((acct.amount / p.start) * 100)
                          : f.signedMoney(acct.amount),
                      ),
                  ),
              ),
              list.length > BlockMrrWaterfallData.WATERFALL_MAX_ROWS &&
                h.text
                  .key('more')
                  .style({ ...smallMuted, paddingTop: 6 })
                  .children(
                    many(
                      list.length - BlockMrrWaterfallData.WATERFALL_MAX_ROWS,
                      labels.moreOne,
                      labels.moreMany,
                    ),
                  ),
            ),
        ),
      );
  },
});

/**
 * Revenue bridge: recurring revenue from the start of a period to its end, one
 * bar for each kind of move.
 */
export function blockMrrWaterfall<M>(h: ThemedH<M>, options: BlockMrrWaterfallOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMrrWaterfallState.blockMrrWaterfallProps(options),
    onEmit: BlockMrrWaterfallState.blockMrrWaterfallEmit(options),
  });
}
