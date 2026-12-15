import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { app } from '@repo/design-system/fixtures/agent-apps';
import * as BlockAgentRoutinesData from '@repo/design-system/ui/block-agent-routines-data';
import type { Routine } from '@repo/design-system/ui/block-agent-routines-data';
import { defaultRoutinesBeatMs } from '@repo/design-system/ui/block-agent-routines-options';
import type { AgentRoutinesOptions } from '@repo/design-system/ui/block-agent-routines-options';
import * as BlockAgentRoutinesState from '@repo/design-system/ui/block-agent-routines-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { routineEditor } from '@repo/design-system/ui/native/internal/block-routines-editor';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentRoutines } from '@repo/design-system/ui/native/styles/block-agent-routines';
import { button } from '@repo/design-system/ui/native/styles/button';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronUp, CircleCheck, Play, Plus } from 'lucide';

type H = ThemedH<typeof BlockAgentRoutinesState.RoutinesMessage.Type>;

const status = (h: H, r: Routine) => {
  const s = blockAgentRoutines(h.reads.theme);
  if (r.step === 0) {
    return h.text
      .style({ ...s.status.text, ...s.statusIdle.view })
      .children(BlockAgentRoutinesData.idleText(r));
  }
  return h.text
    .style(s.status.text)
    .children(
      h.text.style(s.stepName.text).children(r.steps[r.step - 1] ?? ''),
      h.text
        .style(s.stepCount.text)
        .children(`  Step ${r.step} of ${BlockAgentRoutinesData.STEP_COUNT}`),
    );
};

const apps = (h: H, r: Routine) => {
  const s = blockAgentRoutines(h.reads.theme);
  return h.view
    .prop(
      'accessibilityLabel',
      `Reads from ${r.reads.map((a) => app(a).name).join(' and ')}, posts to ${app(r.posts).name}, ${r.dest}`,
    )
    .prop('accessible', true)
    .style({ ...s.apps.view, flexWrap: 'wrap' })
    .children(
      r.reads.map((a) => AgentKit.appTile(h, app(a), 5).key(`read-${r.id}-${a}`)),
      h.text.style(s.apps.text).children('to'),
      AgentKit.appTile(h, app(r.posts), 5).key(`post-${r.id}`),
      h.text.style(s.apps.text).children(r.dest),
    );
};

const history = (h: H, r: Routine) => {
  const s = blockAgentRoutines(h.reads.theme);
  if (r.history === '') {
    return h.text.style({ ...s.noRuns.text, ...s.noRuns.view }).children('No runs yet');
  }
  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'image')
    .prop('accessibilityLabel', BlockAgentRoutinesData.historyLabel(r.history))
    .style(s.history.view)
    .children(
      r.history.split('').map((c, i) =>
        h.view.key(`bar-${r.id}-${i}`).style({
          ...s.bar.view,
          backgroundColor:
            BlockAgentRoutinesData.BAR_COLORS[c] ?? BlockAgentRoutinesData.BAR_COLORS['g'],
        }),
      ),
    );
};

/** A press target on the outline button style, with a solid square before its label. */
const stopButton = (h: H, r: Routine) => {
  const { theme } = h.reads;
  const styles = button(theme);
  return Pressable(h, {
    onPress: BlockAgentRoutinesState.RoutinesMessage.Stop({ id: r.id }),
    props: { pressedStyle: { opacity: 0.95 } },
  })
    .key(`stop-${r.id}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', `Stop: ${r.name}`)
    .style({ ...styles.base.view, ...styles.outline.view, ...styles.regular.view })
    .children(
      AgentKit.stopGlyph(h, theme.fg, 10),
      h.text
        .style({ ...styles.base.text, ...styles.outline.text, ...styles.regular.text })
        .children('Stop'),
    );
};

const routineRow = (h: H, r: Routine, open: boolean, first: boolean) => {
  const { theme } = h.reads;
  const s = blockAgentRoutines(theme);
  return h.view
    .key(`routine-${r.id}`)
    .style({ ...s.item.view, ...(first && s.item.first) })
    .children(
      h.view.style(s.row.view).children(
        h.view.style(s.left.view).children(
          Pressable(h, {
            onPress: BlockAgentRoutinesState.RoutinesMessage.Open({ id: r.id }),
            props: { pressedStyle: { opacity: 0.8 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', r.name)
            .prop('accessibilityState', { expanded: open })
            .style(s.nameButton.view)
            .children(
              h.text.style(s.nameButton.text).children(r.name),
              icon(h, { icon: open ? ChevronUp : ChevronDown, size: 14, color: theme.fgMuted }),
            ),
          status(h, r),
          apps(h, r),
        ),
        h.view.style(s.right.view).children(
          h.view.style(s.actions.view).children(
            r.step > 0
              ? stopButton(h, r)
              : AgentKit.textButton(h, {
                  label: `Run now: ${r.name}`,
                  text: 'Run now',
                  variant: 'outline',
                  icon: Play,
                  onPress: BlockAgentRoutinesState.RoutinesMessage.RunNow({ id: r.id }),
                }).key(`run-${r.id}`),
            switchControl(h, {
              key: `routine-switch-${r.id}`,
              checked: r.on,
              onCheckedChange: (on) =>
                BlockAgentRoutinesState.RoutinesMessage.Toggle({ id: r.id, on }),
              attrs: { 'aria-label': `${r.name} on schedule` },
            }),
          ),
          h.view
            .style(s.last.view)
            .children(
              r.last === ''
                ? h.text.style(s.last.text).children('Never run')
                : [
                    icon(h, { icon: CircleCheck, size: 14, color: theme.successFg }),
                    h.text.style(s.last.text).children(`Last run ${r.last}`),
                  ],
            ),
          history(h, r),
        ),
      ),
      open && routineEditor(h, r),
    );
};

const Control = Native.component({
  ...BlockAgentRoutinesState.routinesSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentRoutinesState.routinesState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const { routines } = model;
    const active = routines.filter((r) => r.on).length;
    return h.view
      .prop('accessibilityLabel', 'Scheduled routines')
      .style(kit.surface.view)
      .children(
        h.view.style(kit.header.view).children(
          h.view
            .style(kit.headerText.view)
            .children(
              h.text.prop('accessibilityRole', 'header').style(kit.title.text).children('Routines'),
              h.text.style(kit.sub.text).children(`${active} of ${routines.length} on schedule`),
            ),
          AgentKit.textButton(h, {
            label: 'New routine',
            variant: 'outline',
            icon: Plus,
            onPress: BlockAgentRoutinesState.RoutinesMessage.Add(),
          }).key('new'),
        ),
        h.view
          .style(blockAgentRoutines(h.reads.theme).list.view)
          .children(routines.map((r, i) => routineRow(h, r, model.open === r.id, i === 0))),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, opacity: 0 })
          .children(model.note),
      );
  },
});

/**
 * Scheduled routines: turn scheduled agents on or off, change when they run,
 * and start a run by hand. "Now" is a fixed sample moment (Tue 10 Nov, 07:42),
 * so each next run is arithmetic on its schedule and reads the same every day.
 * A run by hand steps through four canned actions on Effect sleeps, not timers.
 */
export function agentRoutines<M>(h: ThemedH<M>, options: AgentRoutinesOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultRoutinesBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
