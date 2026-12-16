import type { EventCalendarScene, SceneEvent } from '@repo/design-system/ui/event-calendar-state';
import * as EventCalendarState from '@repo/design-system/ui/event-calendar-state';
import * as SchedulingParts from '@repo/design-system/ui/native/internal/scheduling-parts';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';

type H = ThemedH<typeof EventCalendarState.eventCalendarMessage.Type>;

/** One event as a button: a swatch, the title and, unless it lasts all day, the start time. */
function chip(h: H, event: SceneEvent, where: string) {
  const st = scheduling(h.reads.theme);
  return SchedulingParts.press(
    h,
    EventCalendarState.eventCalendarMessage.Selected({ id: event.id }),
    event.label,
    event.selected,
  )
    .key(`${where}-${event.id}`)
    .style({ ...st.chip.view, ...(event.selected && st.chipSelected.view) })
    .children(
      SchedulingParts.dot(h, event.color),
      h.text
        .style(SchedulingParts.textStyle(st.chipText))
        .prop('numberOfLines', 1)
        .children(event.title),
      event.time !== '' &&
        h.text.style(SchedulingParts.textStyle(st.chipTime)).children(event.time),
    );
}

function month(h: H, scene: EventCalendarScene) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key('month')
    .style(st.body.view)
    .prop('accessibilityLabel', scene.title)
    .children(
      h.view
        .style(st.rowLine.view)
        .children(
          scene.weekdays.map((name) =>
            h.text.key(name).style(SchedulingParts.textStyle(st.weekday)).children(name),
          ),
        ),
      scene.weeks.map((week) =>
        h.view
          .key(String(week[0]?.ms))
          .style(st.rowLine.view)
          .children(
            week.map((day) =>
              h.view
                .key(String(day.ms))
                .style({ ...st.cell.view, ...(day.outside && st.cellOutside.view) })
                .prop('accessibilityLabel', day.full)
                .children(
                  SchedulingParts.press(
                    h,
                    EventCalendarState.eventCalendarMessage.OpenedDay({ day: day.ms }),
                    `Open ${day.full}`,
                  )
                    .style({ ...st.dayNumber.view, ...(day.today && st.dayNumberToday.view) })
                    .children(
                      h.text
                        .style(
                          SchedulingParts.textStyle(
                            st.dayNumberText,
                            day.outside && st.dayNumberTextOutside,
                            day.today && st.dayNumberTextToday,
                          ),
                        )
                        .children(day.number),
                    ),
                  day.chips.map((event) => chip(h, event, String(day.ms))),
                  day.more > 0 &&
                    h.text.style(SchedulingParts.textStyle(st.more)).children(`+${day.more} more`),
                ),
            ),
          ),
      ),
    );
}

function column(h: H, scene: EventCalendarScene, index: number) {
  const day = scene.days[index];
  if (day === undefined) {
    return null;
  }
  const st = scheduling(h.reads.theme);
  return h.view
    .key(String(day.ms))
    .style({ ...st.column.view, height: (scene.minutes / 60) * EventCalendarState.HOUR_HEIGHT })
    .prop('accessibilityLabel', day.full)
    .children(
      scene.hours.map((hour, i) =>
        h.view
          .key(`line-${hour.key}`)
          .prop('accessibilityElementsHidden', true)
          .style({ ...st.gridLine.view, top: i * EventCalendarState.HOUR_HEIGHT }),
      ),
      day.placed.map(({ event, top, height, col, cols }) =>
        SchedulingParts.press(
          h,
          EventCalendarState.eventCalendarMessage.Selected({ id: event.id }),
          event.label,
          event.selected,
        )
          .key(`block-${event.id}`)
          .style({
            ...st.block.view,
            ...(event.selected && st.blockSelected.view),
            top: (top / 60) * EventCalendarState.HOUR_HEIGHT,
            height: Math.max(20, (height / 60) * EventCalendarState.HOUR_HEIGHT),
            left: `${(col / cols) * 100}%`,
            width: `${100 / cols}%`,
          })
          .children(
            h.view.style({ ...st.blockBar.view, ...SchedulingParts.fills(st)[event.color] }),
            h.view
              .style(st.blockText.view)
              .children(
                h.text
                  .style(SchedulingParts.textStyle(st.blockTitle))
                  .prop('numberOfLines', 1)
                  .children(event.title),
                h.text
                  .style(SchedulingParts.textStyle(st.blockRange))
                  .prop('numberOfLines', 1)
                  .children(event.range),
              ),
          ),
      ),
      scene.nowDay === index &&
        scene.nowTop !== null &&
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({ ...st.nowLine.view, top: (scene.nowTop / 60) * EventCalendarState.HOUR_HEIGHT }),
    );
}

function timeGrid(h: H, scene: EventCalendarScene) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key(scene.view)
    .style(st.body.view)
    .children(
      h.view.style(st.rowLine.view).children(
        h.view.style(st.gutter.view),
        scene.days.map((day) =>
          h.text
            .key(String(day.ms))
            .style(SchedulingParts.textStyle(st.headCell, day.today && st.headCellToday))
            .children(day.label),
        ),
      ),
      h.view.style(st.allDay.view).children(
        h.view
          .style(st.gutter.view)
          .children(
            h.text.style(SchedulingParts.textStyle(st.gutterLabel)).children(scene.labels.allDay),
          ),
        scene.days.map((day) =>
          h.view
            .key(String(day.ms))
            .style(st.allDayCell.view)
            .children(day.allDay.map((event) => chip(h, event, `all-${day.ms}`))),
        ),
      ),
      h.view.style(st.timeBody.view).children(
        h.view
          .style(st.gutter.view)
          .prop('accessibilityElementsHidden', true)
          .children(
            scene.hours.map((hour) =>
              h.view
                .key(hour.key)
                .style({ height: EventCalendarState.HOUR_HEIGHT })
                .children(
                  h.text.style(SchedulingParts.textStyle(st.gutterLabel)).children(hour.label),
                ),
            ),
          ),
        h.view
          .style(st.columns.view)
          .children(scene.days.map((_, index) => column(h, scene, index))),
      ),
    );
}

function agenda(h: H, scene: EventCalendarScene) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key('agenda')
    .style(st.body.view)
    .prop('accessibilityLabel', scene.title)
    .children(
      scene.agenda.length === 0
        ? h.text.style(SchedulingParts.textStyle(st.empty)).children(scene.labels.noEvents)
        : scene.agenda.map((day) =>
            h.view
              .key(String(day.ms))
              .style(st.agendaDay.view)
              .prop('accessibilityLabel', day.full)
              .children(
                h.text
                  .style(SchedulingParts.textStyle(st.agendaHead, day.today && st.agendaToday))
                  .children(day.today ? `${day.full}, ${scene.labels.today}` : day.full),
                day.events.map((event) =>
                  SchedulingParts.press(
                    h,
                    EventCalendarState.eventCalendarMessage.Selected({ id: event.id }),
                    event.label,
                    event.selected,
                  )
                    .key(event.id)
                    .style({
                      ...st.agendaRow.view,
                      ...(event.selected && st.agendaRowSelected.view),
                    })
                    .children(
                      SchedulingParts.dot(h, event.color),
                      h.text.style(SchedulingParts.textStyle(st.agendaTime)).children(event.range),
                      h.text.style(SchedulingParts.textStyle(st.agendaTitle)).children(event.title),
                    ),
                ),
              ),
          ),
    );
}

/** The days of the range, drawn as the view asks. */
export function calendarBody(h: H, scene: EventCalendarScene) {
  return Match.value(scene.view).pipe(
    Match.when('month', () => month(h, scene)),
    Match.when('agenda', () => agenda(h, scene)),
    Match.whenOr('week', 'day', () => timeGrid(h, scene)),
    Match.exhaustive,
  );
}
