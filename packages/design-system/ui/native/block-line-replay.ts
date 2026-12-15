import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockLineReplayData from '@repo/design-system/ui/block-line-replay-data';
import type { BlockLineReplayOptions } from '@repo/design-system/ui/block-line-replay-options';
import * as BlockLineReplayState from '@repo/design-system/ui/block-line-replay-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pause, Play } from 'lucide';

const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`;

const Control = Native.component({
  ...BlockLineReplayState.blockLineReplaySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockLineReplayState.blockLineReplayState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const blue = theme.data1Fill;
    const orange = theme.data6Fill;
    const p = h.props;
    const v = BlockLineReplayState.blockLineReplayView(p, model);
    const { labels: words, step, now, base, against, peak, peakVal, reached, current } = v;
    const { line, px, py, timeAt, int } = v;
    const area = step > 0 ? `${line} L ${px(step).toFixed(3)} 100 L 0 100 Z` : '';
    const x = px(step);
    const y = py(now);

    const statCell = (
      label: string,
      value: Native.NoTextInput<typeof BlockLineReplayState.BlockLineReplayMessage.Type, never>,
      sub?: string,
    ) =>
      h.view
        .style({
          flex: 1,
          minWidth: 0,
          paddingVertical: 10,
          paddingHorizontal: 10,
          gap: 2,
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 11,
              color: theme.fgMuted,
            })
            .children(label),
          h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: 4 }).children(
            value,
            sub !== undefined &&
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 11,
                  color: theme.fgMuted,
                })
                .children(sub),
          ),
        );

    const header = h.view
      .style({
        ...chrome.header.view,
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 6,
      })
      .children(
        h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
        p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
        h.view.style({ flexDirection: 'row', gap: 14, marginTop: 4 }).children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
            .children(
              h.view.style({ width: 12, height: 2, backgroundColor: blue }),
              h.text.style({ fontSize: 12, color: theme.fgMuted }).children(words.today),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
            h.view.style({
              width: 12,
              height: 0,
              borderTopWidth: 1,
              borderStyle: 'dashed',
              borderColor: theme.fgMuted,
            }),
            h.text.style({ fontSize: 12, color: theme.fgMuted }).children(words.typical),
          ),
        ),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? BlockLineReplayState.BlockLineReplayMessage.Retried() : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view.style(chrome.card.view).children(
      header,
      h.view
        .style({
          flexDirection: 'row',
          borderBottomWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          statCell(words.time, rollingNumber(h, { key: 'lr-time', text: timeAt(step) })),
          statCell(words.now, rollingNumber(h, { key: 'lr-now', text: int(now) })),
          statCell(words.against, rollingNumber(h, { key: 'lr-against', text: v.signed(against) })),
          statCell(
            words.peak,
            rollingNumber(h, { key: 'lr-peak', text: int(peakVal) }),
            BlockAnalytics.fill(words.peakAt, { time: timeAt(peak) }),
          ),
        ),
      h.view.style({ padding: 16, gap: 12 }).children(
        ChartSvg.chartSurface
          .style({ width: '100%', height: 180 })
          .prop('vbWidth', 100)
          .prop('vbHeight', 100)
          .prop('bbWidth', 320)
          .prop('bbHeight', 180)
          .children(
            ChartSvg.chartPath
              .prop('d', v.typicalPath)
              .prop('fill', 'none')
              .prop('stroke', theme.fgMuted)
              .prop('strokeWidth', 1.25),
            Boolean(area) &&
              ChartSvg.chartPath
                .prop('d', area)
                .prop('fill', blue)
                .prop('fillOpacity', 0.14)
                .prop('stroke', 'none'),
            ChartSvg.chartPath
              .prop('d', line)
              .prop('fill', 'none')
              .prop('stroke', blue)
              .prop('strokeWidth', 2),
            ChartSvg.chartPath
              .prop('d', `M ${x.toFixed(2)} 0 L ${x.toFixed(2)} 100`)
              .prop('fill', 'none')
              .prop('stroke', theme.fg)
              .prop('strokeOpacity', 0.35)
              .prop('strokeWidth', 0.8),
            ...p.moments.map((m, i) =>
              reached[i]
                ? ChartSvg.chartPath
                    .key(`dot-${i}`)
                    .prop('d', circlePath(px(m.at), py(p.today[m.at] ?? 0), 2.4))
                    .prop('fill', orange)
                : null,
            ),
            ChartSvg.chartPath
              .prop('d', circlePath(x, y, 2.5))
              .prop('fill', theme.surface)
              .prop('stroke', blue)
              .prop('strokeWidth', 1.5),
          ),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: theme.panelTint,
          })
          .children(
            h.text.style({ fontSize: 12, color: theme.fgMuted }).children(timeAt(step)),
            h.text.style({ fontSize: 12, color: theme.fg }).children(`${words.today}: ${int(now)}`),
            h.text
              .style({ fontSize: 12, color: theme.fgMuted })
              .children(`${words.typical}: ${int(base)}`),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
          Pressable(h, {
            onPress: BlockLineReplayState.BlockLineReplayMessage.Toggled(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .key('play-toggle')
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', model.playing ? words.pause : words.play)
            .style({ ...chrome.button.view, ...chrome.primary.view, width: 36, height: 36 })
            .children(
              icon(h, { icon: model.playing ? Pause : Play, size: 16, color: theme.onAccent }),
            ),
          h.view.style({ flex: 1 }).children(
            slider(h, {
              key: 'line-replay-scrub',
              value: [step],
              min: 0,
              max: v.last,
              step: 1,
              onValueChange: (to) =>
                BlockLineReplayState.BlockLineReplayMessage.Seeked({ to: to[0] ?? 0 }),
              attrs: { 'aria-label': BlockAnalytics.fill(words.scrub, { time: timeAt(step) }) },
            }),
          ),
          h.view.style(chrome.picker.view).children(
            BlockLineReplayData.REPLAY_SPEEDS.map((opt) => {
              const active = model.speed === opt.value;
              return Pressable(h, {
                onPress: BlockLineReplayState.BlockLineReplayMessage.Sped({ speed: opt.value }),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .key(`speed-${opt.value}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop(
                  'accessibilityLabel',
                  BlockAnalytics.fill(words.speedOption, { speed: opt.label }),
                )
                .prop('accessibilityState', { selected: active })
                .style({
                  ...chrome.pickerItem.view,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  ...(active ? chrome.pickerItemOn.view : {}),
                })
                .children(
                  h.text
                    .style({
                      ...chrome.pickerItem.text,
                      ...(active ? chrome.pickerLabelOn.text : {}),
                    })
                    .children(opt.label),
                );
            }),
          ),
        ),
        h.view
          .style({
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            paddingTop: 12,
            gap: 6,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(words.moments),
            ...p.moments.map((m, i) =>
              Pressable(h, {
                onPress: BlockLineReplayState.BlockLineReplayMessage.Jumped({ index: i }),
                props: { pressedStyle: { opacity: 0.75 } },
              })
                .key(`moment-${i}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `${timeAt(m.at)} ${m.title}`)
                .prop('accessibilityState', { selected: current === i })
                .style({
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 10,
                  paddingVertical: 6,
                })
                .children(
                  h.view
                    .style({
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: reached[i] ? 'transparent' : theme.line,
                      backgroundColor: reached[i] ? orange : 'transparent',
                    })
                    .children(
                      h.text
                        .style({
                          fontSize: 11,
                          fontWeight: '600',
                          color: reached[i] ? '#000' : theme.fgMuted,
                        })
                        .children(String(i + 1)),
                    ),
                  h.view.style({ flex: 1, gap: 2 }).children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        fontWeight: reached[i] ? '500' : '400',
                        color: theme.fg,
                      })
                      .children(`${timeAt(m.at)} ${m.title}`),
                    reached[i] &&
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 12,
                          color: theme.fgMuted,
                        })
                        .children(m.text),
                  ),
                ),
            ),
          ),
      ),
    );
  },
});

/**
 * A day's series against a typical day, replayed point by point. Playback
 * stops at each key moment; the scrubber and the moment list jump.
 */
export function blockLineReplay<M>(h: ThemedH<M>, options: BlockLineReplayOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockLineReplayState.blockLineReplayProps(options),
    onEmit: BlockLineReplayState.blockLineReplayEmit(options),
  });
}
