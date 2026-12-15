import * as Native from '@effect/ui-native/Native';
import * as BlockEvalSuiteData from '@repo/design-system/ui/block-eval-suite-data';
import type { BlockEvalSuiteOptions } from '@repo/design-system/ui/block-eval-suite-options';
import * as BlockEvalSuiteState from '@repo/design-system/ui/block-eval-suite-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockEvalSuiteSvg from '@repo/design-system/ui/native/internal/block-eval-suite-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Play, X } from 'lucide';

function emptyChangesText(started: boolean, running: boolean): string {
  if (!started) {
    return 'Run the suite to see which cases changed.';
  }
  if (running) {
    return 'No cases have changed yet.';
  }
  return 'No cases changed in this view.';
}

function squareColors(f: boolean, passed: boolean, bg: string, line: string, surface: string) {
  if (!f) {
    return { borderColor: line, backgroundColor: surface };
  }
  return passed
    ? { borderColor: 'transparent', backgroundColor: bg }
    : { borderColor: '#fdba74', backgroundColor: 'transparent' };
}

function catStatusText(doneCount: number, started: boolean, running: boolean, pct: number): string {
  if (doneCount === 0) {
    return started && running ? 'Waiting' : 'Not run';
  }
  return `${pct}%`;
}

const Control = Native.component({
  ...BlockEvalSuiteState.blockEvalSuiteSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockEvalSuiteState.blockEvalSuiteState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const {
      phase,
      running,
      started,
      cases,
      finished,
      seen,
      score,
      baseScore,
      delta,
      changes,
      worse,
      fixed,
      shown,
      visible,
      sparkValues,
    } = BlockEvalSuiteState.blockEvalSuiteView(model);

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

    const chip = (
      key: string,
      value: string,
      options: ReadonlyArray<string>,
      group: string,
      pick: (v: string) => typeof BlockEvalSuiteState.BlockEvalSuiteMessage.Type,
    ) =>
      running
        ? h.view
            .key(key)
            .style({
              height: 28,
              paddingHorizontal: 10,
              borderRadius: 6,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              justifyContent: 'center',
            })
            .children(h.text.style(bodyText).children(value))
        : dropdownMenu(h, {
            key,
            trigger: { label: value, variant: 'outline' },
            nodes: [
              MenuNodes.menuLabel({}, group),
              MenuNodes.menuRadioGroup(
                { value, onValueChange: (v) => pick(v) },
                ...options.map((o) => MenuNodes.menuRadioItem({ value: o }, o)),
              ),
            ],
          });

    const action = running
      ? button(h, {
          variant: 'outline',
          onPress: BlockEvalSuiteState.BlockEvalSuiteMessage.Stop(),
        })
          .key('action')
          .prop('accessibilityLabel', 'Stop')
          .children(AgentKit.stopGlyph(h, theme.fg, 10), 'Stop')
      : button(h, {
          variant: 'primary',
          onPress: BlockEvalSuiteState.BlockEvalSuiteMessage.Start(),
        })
          .key('action')
          .prop('accessibilityLabel', phase === 'idle' ? 'Run suite' : 'Run again')
          .children(
            icon(h, { icon: Play, size: 14, color: theme.onAccent }),
            phase === 'idle' ? 'Run suite' : 'Run again',
          );

    const header = h.view
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
        padding: 20,
      })
      .children(
        h.view.style({ flex: 1, minWidth: 200, gap: 4 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 16,
              lineHeight: 24,
              fontWeight: '600',
              color: theme.fg,
            })
            .children('Booking assistant'),
          h.text
            .style(mutedText)
            .children(`v14 against v13, ${BlockEvalSuiteData.EVAL_TOTAL} test cases`),
          h.view
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 6,
              marginTop: 4,
            })
            .children(
              chip(
                'eval-cand',
                model.cand,
                BlockEvalSuiteData.EVAL_CANDS,
                'Version under test',
                (v) => BlockEvalSuiteState.BlockEvalSuiteMessage.Cand({ value: v }),
              ),
              h.text.style(smallMuted).children('against'),
              chip('eval-base', model.base, BlockEvalSuiteData.EVAL_BASES, 'Compared with', (v) =>
                BlockEvalSuiteState.BlockEvalSuiteMessage.Base({ value: v }),
              ),
              h.text.style(smallMuted).children('graded by'),
              chip('eval-judge', model.judge, BlockEvalSuiteData.EVAL_JUDGES, 'Graded by', (v) =>
                BlockEvalSuiteState.BlockEvalSuiteMessage.Judge({ value: v }),
              ),
            ),
        ),
        action,
      );

    const stats = h.view
      .style({
        borderWidth: 0,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        padding: 20,
        gap: 16,
      })
      .children(
        h.view.style({ gap: 4 }).children(
          h.text.style(smallMuted).children('Score'),
          started && seen.length > 0
            ? rollingNumber(h, {
                key: 'score',
                text: `${score.toFixed(1)}%`,
              })
            : h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 24,
                  lineHeight: 32,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children('Not run yet'),
          h.text
            .style(smallMuted)
            .children(
              started && seen.length > 0
                ? `${model.base} scored ${baseScore.toFixed(1)}% ${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta).toFixed(1)} points`
                : `${model.base} scored ${baseScore.toFixed(1)}%`,
            ),
        ),
        h.view
          .style({ gap: 8 })
          .children(
            h.text.style(smallMuted).children('Last 6 runs'),
            BlockEvalSuiteSvg.evalSparkSvg(h, sparkValues),
            h.view
              .style({ flexDirection: 'row', justifyContent: 'space-between' })
              .children(
                h.text.style(smallMuted).children(model.ran ? 'v9' : 'v8'),
                h.text.style(smallMuted).children(model.ran ? 'v14' : 'v13'),
              ),
          ),
        h.view.style({ flexDirection: 'row', gap: 24 }).children(
          h.view.style({ gap: 2 }).children(
            h.text.style(smallMuted).children('Cost'),
            started
              ? rollingNumber(h, {
                  key: 'cost',
                  text: `$${((BlockEvalSuiteData.EVAL_COST * model.n) / BlockEvalSuiteData.EVAL_TOTAL).toFixed(2)}`,
                })
              : h.text
                  .style({ ...bodyText, fontWeight: '600' })
                  .children(`About $${BlockEvalSuiteData.EVAL_COST.toFixed(2)}`),
          ),
          h.view
            .style({ gap: 2 })
            .children(
              h.text.style(smallMuted).children('Time'),
              h.text
                .style({ ...bodyText, fontWeight: '600' })
                .children(
                  started
                    ? `${Math.round(model.n * BlockEvalSuiteData.EVAL_SECONDS_PER_CASE)}s`
                    : 'About 2m 14s',
                ),
            ),
        ),
      );

    const matrix = h.view.style({ padding: 20, gap: 8 }).children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center' })
            .children(
              rollingNumber(h, { key: 'seen', text: String(seen.length) }),
              h.text.style(smallMuted).children(` of ${BlockEvalSuiteData.EVAL_TOTAL} cases`),
            ),
          h.text.style(smallMuted).children('Passed / Failed'),
        ),
      ...BlockEvalSuiteData.EVAL_CATEGORIES.map((c, cat) => {
        const mine = cases.filter((x) => x.cat === cat);
        const done = mine.filter(finished);
        const ok = done.filter((x) => x.cand).length;
        const pct = done.length === 0 ? 0 : Math.round((ok / done.length) * 100);
        const tone = BlockEvalSuiteData.EVAL_TONE_COLOR[c.tone];
        return h.view
          .key(`cat-${cat}`)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 6,
            gap: 8,
          })
          .children(
            h.text.style({ ...bodyText, fontWeight: '500', width: 130 }).children(c.name),
            h.view.style({ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 3 }).children(
              mine.map((x) => {
                const f = finished(x);
                const { borderColor, backgroundColor } = squareColors(
                  f,
                  x.cand,
                  tone.bg,
                  theme.line,
                  theme.surface,
                );
                return h.view
                  .key(`sq-${x.id}`)
                  .style({
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    borderWidth: 1,
                    borderStyle: 'solid',
                    borderColor,
                    backgroundColor,
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(f && !x.cand && icon(h, { icon: X, size: 7, color: '#fdba74' }));
              }),
            ),
            h.text
              .style({ ...smallMuted, width: 64, textAlign: 'right' })
              .children(catStatusText(done.length, started, running, pct)),
          );
      }),
    );

    const changesBlock = h.view
      .style({
        borderWidth: 0,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        padding: 20,
        gap: 12,
      })
      .children(
        h.text.style({ ...bodyText, fontWeight: '500' }).children(`Changes against ${model.base}`),
        AgentKit.pillTabs(h, {
          key: 'eval-changes-tabs',
          label: 'Changes to show',
          value: model.tab,
          tabs: [
            { value: 'all', label: 'All', count: changes.length },
            { value: 'worse', label: 'Worse', count: worse },
            { value: 'fixed', label: 'Fixed', count: fixed },
          ],
          onChange: (v) => BlockEvalSuiteState.BlockEvalSuiteMessage.Tab({ value: v }),
        }),
        shown.length === 0
          ? h.text.style(mutedText).children(emptyChangesText(started, running))
          : h.view.style({ gap: 4 }).children(
              ...visible.map((x, i) =>
                BlockEvalSuiteSvg.evalChangeRow(
                  h,
                  x,
                  i,
                  model.open.includes(x.c.id),
                  model.cand,
                  model.base,
                ),
              ),
              shown.length > 4 &&
                button(h, {
                  variant: 'ghost',
                  label: model.more ? 'Show fewer' : `Show ${shown.length - 4} more`,
                  onPress: BlockEvalSuiteState.BlockEvalSuiteMessage.More(),
                }).key('more'),
            ),
      );

    return h.view
      .prop('accessibilityLabel', 'Evaluation run')
      .style(chrome.card.view)
      .onMount(BlockEvalSuiteState.evalSuiteClock({ running, ms: BlockEvalSuiteData.EVAL_BEAT_MS }))
      .children(header, stats, matrix, changesBlock);
  },
});

export function blockEvalSuite<M>(h: ThemedH<M>, options: BlockEvalSuiteOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
