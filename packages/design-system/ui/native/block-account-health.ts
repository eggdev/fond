import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAccountHealthData from '@repo/design-system/ui/block-account-health-data';
import type {
  AccountSignal,
  BlockAccountHealthOptions,
} from '@repo/design-system/ui/block-account-health-options';
import * as BlockAccountHealthState from '@repo/design-system/ui/block-account-health-state';
import type { Status } from '@repo/design-system/ui/block-colors';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  accountStatusDot,
  blockAccountHealth as blockAccountHealthStyles,
  blockAccountHealthNative,
} from '@repo/design-system/ui/native/styles/block-account-health';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, Check, CircleAlert, Plus, RotateCw, Sparkles } from 'lucide';

const Control = Native.component({
  ...BlockAccountHealthState.blockAccountHealthSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAccountHealthState.blockAccountHealthState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockAccountHealthStyles(theme);
    const over = blockAccountHealthNative(theme);
    const chrome = blockChrome(theme);
    const s = {
      ...own,
      header: { ...own.header, view: { ...own.header.view, ...over.header.view } },
      score: { ...own.score, view: { ...own.score.view, ...over.score.view } },
      signal: { ...own.signal, view: { ...own.signal.view, ...over.signal.view } },
      notes: { ...own.notes, view: { ...own.notes.view, ...over.notes.view } },
      cellRule: { ...own.cellRule, view: { ...own.cellRule.view, ...over.cellRule.view } },
    };
    const p = h.props;
    const v = BlockAccountHealthState.blockAccountHealthView(p, model);
    const { labels: words, period, status, statusWord, elapsed } = v;
    const { summary, writing, taskAdded: added } = p;
    const dots = accountStatusDot(theme);
    const dot = (value: Status) =>
      h.view.prop('accessible', false).style({ ...s.dot.view, ...dots[value].view });

    const spark = (signal: AccountSignal) =>
      ChartSvg.chartSurface
        .style({ ...s.spark.view, height: BlockAccountHealthData.SPARK.height })
        .prop('vbWidth', BlockAccountHealthData.SPARK.width)
        .prop('vbHeight', BlockAccountHealthData.SPARK.height)
        .prop('bbWidth', BlockAccountHealthData.SPARK.width)
        .prop('bbHeight', BlockAccountHealthData.SPARK.height)
        .children(
          ChartSvg.chartPath
            .prop('d', BlockAccountHealthData.sparkPath(signal.trend))
            .prop('fill', 'none')
            .prop('stroke', theme.fgMuted)
            .prop('strokeWidth', 1.25),
        );

    const signalRow = (signal: AccountSignal) => {
      const delta = signal.change;
      const up = delta >= 0;
      return h.view
        .key(`signal-${signal.id}`)
        .prop('accessible', true)
        .prop(
          'accessibilityLabel',
          `${signal.label}, ${signal.value}, ${up ? words.up : words.down} ${v.changeText(delta)}, ${statusWord[signal.status]}`,
        )
        .style(s.signal.view)
        .children(
          h.view.style(s.signalTop.view).children(
            icon(h, { icon: signal.icon, size: 16, color: theme.fgMuted }),
            h.text
              .prop('numberOfLines', 1)
              .style({ ...s.signalName.text, flexGrow: 1 })
              .children(signal.label),
            h.view
              .style(s.statusCell.view)
              .children(
                dot(signal.status),
                h.text.style(s.statusText.text).children(statusWord[signal.status]),
              ),
          ),
          h.view
            .style(s.signalSub.view)
            .children(
              h.text
                .style({ ...s.signalValue.text, flexGrow: 1, textAlign: 'left' })
                .children(signal.value),
              spark(signal),
              h.view
                .style(s.delta.view)
                .children(
                  icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12, color: theme.fgMuted }),
                  h.text
                    .style(s.deltaText.text)
                    .children(
                      rollingNumber(h, { key: `delta-${signal.id}`, text: v.changeText(delta) }),
                    ),
                ),
            ),
        );
    };

    const button = (look: 'outline' | 'secondary' | 'primary', off: boolean) => ({
      view: {
        ...chrome.button.view,
        ...chrome.h9.view,
        ...s.action.view,
        ...chrome[look].view,
        ...(off && chrome.disabled.view),
      },
      text: { ...chrome.button.text, ...chrome[look].text },
    });
    const writeLook = button('outline', writing);
    const addedLook = button('secondary', true);
    const addLook = button('primary', p.addingTask);
    const iconColor = (look: { text: { color?: string | undefined } }) =>
      look.text.color ?? theme.fg;

    const header = h.view.style(s.header.view).children(
      h.view
        .style(s.titleBlock.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
          p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
        ),
      blockRangePicker(h, {
        key: 'account-health-period',
        label: words.period,
        options: p.periods,
        value: period,
        onChange: (value) =>
          BlockAccountHealthState.BlockAccountHealthMessage.ChangedPeriod({ value }),
      }),
    );
    if (p.status !== 'ready' || p.signals.length === 0) {
      return h.view
        .key('account-health')
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockAccountHealthState.BlockAccountHealthMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: p.signals.length === 0,
            labels: words,
            rows: 5,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('account-health')
      .style(chrome.card.view)
      .children(
        header,
        h.view.style(s.score.view).children(
          h.view
            .style(s.figure.view)
            .children(
              h.view
                .style(s.figureLine.view)
                .children(
                  h.text
                    .style({ ...s.scoreNumber.text, fontVariant: ['tabular-nums'] })
                    .children(v.score),
                  h.text.style(s.ofHundred.text).children(words.ofHundred),
                ),
              h.view
                .prop('accessible', true)
                .prop('accessibilityLabel', `${statusWord[status]}. ${v.scoreSentence}`)
                .style(s.statusLine.view)
                .children(
                  dot(status),
                  h.text.style(s.statusText.text).children(statusWord[status]),
                ),
            ),
          h.view.style(s.renewal.view).children(
            h.text.style(s.renewText.text).children(v.renews),
            h.view
              .prop('accessible', true)
              .prop('accessibilityRole', 'image')
              .prop('accessibilityLabel', v.termPassed)
              .style(s.track.view)
              .children(
                h.view.style({ ...s.fill.view, width: `${elapsed}%` }),
                h.view.style({ ...s.tick.view, left: `${elapsed}%` }),
              ),
          ),
        ),
        h.view
          .prop('accessibilityLabel', words.signals)
          .style(s.signals.view)
          .children(p.signals.map(signalRow)),
        h.view.style(s.notes.view).children(
          h.view.style({ ...s.cell.view, ...s.cellRule.view }).children(
            h.view.style(s.summaryRow.view).children(
              icon(h, { icon: Sparkles, size: 16, color: theme.fgMuted }),
              h.text
                .prop('accessibilityLiveRegion', 'polite')
                .style({ ...s.summary.text, ...(writing && s.summaryDim.view) })
                .children(summary),
            ),
            h.view.style(s.actions.view).children(
              p.canRewrite &&
                (writing
                  ? h.view
                  : Pressable(h, {
                      onPress: BlockAccountHealthState.BlockAccountHealthMessage.Rewrite(),
                      props: { pressedStyle: { opacity: 0.85 } },
                    })
                )
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', writing ? words.writingSummary : words.writeAgain)
                  .prop('accessibilityState', { disabled: writing, busy: writing })
                  .style(writeLook.view)
                  .children(
                    icon(h, { icon: RotateCw, size: 16, color: iconColor(writeLook) }),
                    h.text
                      .style(writeLook.text)
                      .children(writing ? words.writing : words.writeAgain),
                  ),
            ),
          ),
          h.view.style(s.cell.view).children(
            h.text.prop('accessibilityRole', 'header').style(s.nextStep.text).children(p.nextStep),
            h.view.style(s.actions.view).children(
              (added || p.canAddTask) &&
                (added
                  ? h.view
                      .key('added')
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', words.taskAdded)
                      .prop('accessibilityState', { disabled: true })
                      .style(addedLook.view)
                      .children(
                        icon(h, { icon: Check, size: 16, color: iconColor(addedLook) }),
                        h.text.style(addedLook.text).children(words.taskAdded),
                      )
                  : Pressable(h, {
                      onPress: p.addingTask
                        ? undefined
                        : BlockAccountHealthState.BlockAccountHealthMessage.AddedTask(),
                      props: { pressedStyle: { opacity: 0.85 } },
                    })
                      .key('add')
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', p.addingTask ? words.addingTask : words.addTask)
                      .prop('accessibilityState', { disabled: p.addingTask, busy: p.addingTask })
                      .style(addLook.view)
                      .children(
                        icon(h, { icon: Plus, size: 16, color: iconColor(addLook) }),
                        h.text
                          .style(addLook.text)
                          .children(p.addingTask ? words.addingTask : words.addTask),
                      )),
            ),
            p.taskError !== '' &&
              !added &&
              !p.addingTask &&
              h.view
                .prop('accessibilityLiveRegion', 'assertive')
                .style(s.taskError.view)
                .children(
                  icon(h, { icon: CircleAlert, size: 16, color: theme.errorFg }),
                  h.text.style({ ...s.taskError.text, flexShrink: 1 }).children(p.taskError),
                ),
          ),
        ),
      );
  },
});

/**
 * One account's health: a score, the renewal date and its signals with a
 * trend each over the period picked, a written summary and a next step.
 */
export function blockAccountHealth<M>(h: ThemedH<M>, options: BlockAccountHealthOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockAccountHealthState.blockAccountHealthProps(options),
    onEmit: BlockAccountHealthState.blockAccountHealthEmit(options),
  });
}
