import * as BlockAgentRoutinesData from '@repo/design-system/ui/block-agent-routines-data';
import type { Routine } from '@repo/design-system/ui/block-agent-routines-data';
import * as BlockAgentRoutinesState from '@repo/design-system/ui/block-agent-routines-state';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { blockAgentRoutines } from '@repo/design-system/ui/native/styles/block-agent-routines';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type H = ThemedH<typeof BlockAgentRoutinesState.RoutinesMessage.Type>;
type Style = Parameters<H['input']['style']>[0];

const input = (h: H, label: string, extra: Style) => {
  const tf = textField(h.reads.theme);
  const s = blockAgentRoutines(h.reads.theme);
  return h.input
    .prop('accessibilityLabel', label)
    .prop('placeholderTextColor', tf.field.placeholderTextColor)
    .prop('autoCorrect', false)
    .style({ ...tf.field.view, ...tf.field.text, ...tf.regular.view, ...s.input.view, ...extra });
};

/** The editor under a routine: its name, how often it repeats, the day and the time. */
export const routineEditor = (h: H, r: Routine) => {
  const s = blockAgentRoutines(h.reads.theme);
  const sched = r.schedule;
  const hourly = sched.repeat === 'hourly';
  const label = (text: string) => h.text.style(s.fieldLabel.text).children(text);
  return h.view
    .key(`editor-${r.id}`)
    .prop('accessibilityLabel', `Edit ${r.name}`)
    .style(s.editor.view)
    .children(
      h.view.style(s.field.view).children(
        label('Name'),
        input(h, 'Name', s.nameInput.view)
          .prop('autoFocus', true)
          .prop('returnKeyType', 'done')
          .prop('submitBehavior', 'blurAndSubmit')
          .value(r.name)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockAgentRoutinesState.RoutinesMessage.Rename({ id: r.id, value }),
          )
          .on('submit', () => BlockAgentRoutinesState.RoutinesMessage.Open({ id: r.id })),
      ),
      h.view.style(s.field.view).children(
        label('Repeats'),
        AgentKit.pillTabs(h, {
          key: `routine-repeat-${r.id}`,
          label: 'Repeats',
          value: sched.repeat,
          tabs: BlockAgentRoutinesData.REPEATS.map((o) => ({ value: o.value, label: o.label })),
          onChange: (v) => BlockAgentRoutinesState.RoutinesMessage.Repeat({ id: r.id, value: v }),
          raised: true,
        }),
      ),
      sched.repeat === 'weekly' &&
        h.view.style(s.field.view).children(
          label('Day'),
          AgentKit.pillTabs(h, {
            key: `routine-day-${r.id}`,
            label: 'Day',
            value: String(sched.day),
            tabs: BlockAgentRoutinesData.DAYS.map((d, i) => ({ value: String(i), label: d })),
            onChange: (v) =>
              BlockAgentRoutinesState.RoutinesMessage.Day({ id: r.id, value: Number(v) }),
            raised: true,
          }),
        ),
      h.view.style(s.field.view).children(
        label(hourly ? 'Minute past the hour' : 'Time'),
        hourly
          ? input(h, 'Minute past the hour', s.minuteInput.view)
              .prop('keyboardType', 'number-pad')
              .value(String(BlockAgentRoutinesData.parseTime(sched.time)[1]))
              .on('input', ({ value }: { readonly value: string }) =>
                BlockAgentRoutinesState.RoutinesMessage.Time({
                  id: r.id,
                  value: BlockAgentRoutinesData.minuteTime(value),
                }),
              )
          : input(h, 'Time', s.timeInput.view)
              .prop('keyboardType', 'numbers-and-punctuation')
              .prop('placeholder', 'HH:MM')
              .value(sched.time)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockAgentRoutinesState.RoutinesMessage.Time({ id: r.id, value }),
              ),
      ),
      h.view.style(s.editorFoot.view).children(
        h.text.style(s.nextRun.text).children(BlockAgentRoutinesData.nextRunText(r)),
        AgentKit.textButton(h, {
          label: `Done editing ${r.name}`,
          text: 'Done',
          variant: 'primary',
          onPress: BlockAgentRoutinesState.RoutinesMessage.Open({ id: r.id }),
        }),
      ),
    );
};
