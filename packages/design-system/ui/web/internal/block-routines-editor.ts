import * as BlockAgentRoutinesData from '@repo/design-system/ui/block-agent-routines-data';
import type { Routine } from '@repo/design-system/ui/block-agent-routines-data';
import * as BlockAgentRoutinesState from '@repo/design-system/ui/block-agent-routines-state';
import { blockAgentRoutines as styles } from '@repo/design-system/ui/styles/block-agent-routines';
import { textField } from '@repo/design-system/ui/styles/text-field';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof BlockAgentRoutinesState.RoutinesMessage.Type>;

const input = (h: H, ...extra: ReadonlyArray<stylex.StyleXStyles>) =>
  h.input.class(stylex.props(textField.field, styles.input, ...extra).className ?? '');

/** Enter and Escape both close the editor. */
const done = (id: number) => (e: { readonly key: string }) =>
  e.key === 'Enter' || e.key === 'Escape'
    ? BlockAgentRoutinesState.RoutinesMessage.Open({ id })
    : undefined;

const typed = ({ value }: { readonly value: string }) => value;

/** The editor under a routine: its name, how often it repeats, the day and the time. */
export const routineEditor = (h: H, r: Routine) => {
  const s = r.schedule;
  const close = done(r.id);
  const label = (text: string, forId: string) =>
    h.label.attr('for', forId).class(AgentKit.css(styles.fieldLabel)).children(text);
  return h.div
    .key(`editor-${r.id}`)
    .class(AgentKit.css(styles.editor))
    .children(
      h.div.class(AgentKit.css(styles.field)).children(
        label('Name', `routine-name-${r.id}`),
        input(h, styles.nameInput)
          .attr('id', `routine-name-${r.id}`)
          .attr('autocomplete', 'off')
          .value(r.name)
          .onMount(FocusOnMount({}))
          .on('input', (e: { readonly value: string }) =>
            BlockAgentRoutinesState.RoutinesMessage.Rename({ id: r.id, value: typed(e) }),
          )
          .on('keydown', close, { preventDefault: true }),
      ),
      h.div.class(AgentKit.css(styles.field)).children(
        h.p.class(AgentKit.css(styles.fieldLabel)).children('Repeats'),
        AgentKit.pillTabs(h, {
          key: `routine-repeat-${r.id}`,
          label: 'Repeats',
          value: s.repeat,
          tabs: BlockAgentRoutinesData.REPEATS.map((o) => ({ value: o.value, label: o.label })),
          onChange: (v) => BlockAgentRoutinesState.RoutinesMessage.Repeat({ id: r.id, value: v }),
          bar: styles.radios,
          raised: true,
        }),
      ),
      s.repeat === 'weekly' &&
        h.div.class(AgentKit.css(styles.field)).children(
          h.p.class(AgentKit.css(styles.fieldLabel)).children('Day'),
          AgentKit.pillTabs(h, {
            key: `routine-day-${r.id}`,
            label: 'Day',
            value: String(s.day),
            tabs: BlockAgentRoutinesData.DAYS.map((d, i) => ({ value: String(i), label: d })),
            onChange: (v) =>
              BlockAgentRoutinesState.RoutinesMessage.Day({ id: r.id, value: Number(v) }),
            bar: styles.radios,
            raised: true,
          }),
        ),
      h.div.class(AgentKit.css(styles.field)).children(
        label(s.repeat === 'hourly' ? 'Minute past the hour' : 'Time', `routine-time-${r.id}`),
        s.repeat === 'hourly'
          ? input(h, styles.minuteInput)
              .attr('id', `routine-time-${r.id}`)
              .attr('type', 'number')
              .attr('min', '0')
              .attr('max', '59')
              .value(String(BlockAgentRoutinesData.parseTime(s.time)[1]))
              .on('input', (e: { readonly value: string }) =>
                BlockAgentRoutinesState.RoutinesMessage.Time({
                  id: r.id,
                  value: BlockAgentRoutinesData.minuteTime(typed(e)),
                }),
              )
              .on('keydown', close, { preventDefault: true })
          : input(h, styles.timeInput)
              .attr('id', `routine-time-${r.id}`)
              .attr('type', 'time')
              .value(s.time)
              .on('input', (e: { readonly value: string }) =>
                typed(e) === ''
                  ? undefined
                  : BlockAgentRoutinesState.RoutinesMessage.Time({ id: r.id, value: typed(e) }),
              )
              .on('keydown', close, { preventDefault: true }),
      ),
      h.div.class(AgentKit.css(styles.editorFoot)).children(
        h.p.class(AgentKit.css(styles.nextRun)).children(BlockAgentRoutinesData.nextRunText(r)),
        AgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 3.5, extra: [styles.square] })
          .on('click', BlockAgentRoutinesState.RoutinesMessage.Open({ id: r.id }))
          .children('Done'),
      ),
    );
};
