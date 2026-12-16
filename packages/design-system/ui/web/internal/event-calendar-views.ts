import type { EventCalendarScene, SceneEvent } from '@repo/design-system/ui/event-calendar-state';
import * as EventCalendarState from '@repo/design-system/ui/event-calendar-state';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import * as SchedulingParts from '@repo/design-system/ui/web/internal/scheduling-parts';
import { schedulingWeb as w } from '@repo/design-system/ui/web/internal/scheduling.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { Match } from 'effect';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof EventCalendarState.eventCalendarMessage.Type>;
const px = (n: number) => `${n}px`;

/** One event as a button: a swatch, the title and, unless it lasts all day, the start time. */
function chip(h: H, event: SceneEvent, where: string) {
  return h.button
    .key(`${where}-${event.id}`)
    .attr('type', 'button')
    .attr('aria-pressed', SchedulingParts.flag(event.selected))
    .class(SchedulingParts.cls(s.chip, event.selected && s.chipSelected, w.control))
    .on('click', EventCalendarState.eventCalendarMessage.Selected({ id: event.id }))
    .children(
      SchedulingParts.dot(h, event.color),
      h.span.class(SchedulingParts.cls(s.chipText, w.truncate)).children(event.title),
      event.time === ''
        ? h.span.class(SchedulingParts.cls(a11y.hidden)).children(', all day')
        : h.span.class(SchedulingParts.cls(a11y.hidden)).children(', '),
      event.time !== '' && h.span.class(SchedulingParts.cls(s.chipTime)).children(event.time),
    );
}

function month(h: H, scene: EventCalendarScene) {
  return h.div
    .key('month')
    .class(SchedulingParts.cls(s.body, w.enter))
    .attrs({ role: 'grid', 'aria-label': scene.title })
    .children(
      h.div
        .class(SchedulingParts.cls(s.rowLine))
        .attr('role', 'row')
        .children(
          scene.weekdays.map((name) =>
            h.div
              .key(name)
              .attr('role', 'columnheader')
              .class(SchedulingParts.cls(s.weekday))
              .children(name),
          ),
        ),
      scene.weeks.map((week) =>
        h.div
          .key(String(week[0]?.ms))
          .class(SchedulingParts.cls(s.rowLine))
          .attr('role', 'row')
          .children(
            week.map((day) =>
              h.div
                .key(String(day.ms))
                .class(SchedulingParts.cls(s.cell, day.outside && s.cellOutside))
                .attr('role', 'gridcell')
                .children(
                  h.button
                    .attr('type', 'button')
                    .attr('aria-label', `Open ${day.full}`)
                    .class(
                      SchedulingParts.cls(s.dayNumber, day.today && s.dayNumberToday, w.control),
                    )
                    .on('click', EventCalendarState.eventCalendarMessage.OpenedDay({ day: day.ms }))
                    .children(
                      h.span
                        .class(
                          SchedulingParts.cls(
                            s.dayNumberText,
                            day.outside && s.dayNumberTextOutside,
                            day.today && s.dayNumberTextToday,
                          ),
                        )
                        .children(day.number),
                    ),
                  day.chips.map((event) => chip(h, event, String(day.ms))),
                  day.more > 0 &&
                    h.div.class(SchedulingParts.cls(s.more)).children(`+${day.more} more`),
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
  const total = (scene.minutes / 60) * EventCalendarState.HOUR_HEIGHT;
  return h.div
    .key(String(day.ms))
    .class(SchedulingParts.cls(s.column))
    .attrs({ role: 'group', 'aria-label': day.full })
    .style({ height: px(total) })
    .children(
      scene.hours.map((hour, i) =>
        h.div
          .key(`line-${hour.key}`)
          .class(SchedulingParts.cls(s.gridLine))
          .attr('aria-hidden', 'true')
          .style({ top: px(i * EventCalendarState.HOUR_HEIGHT) }),
      ),
      day.placed.map(({ event, top, height, col, cols }) =>
        h.button
          .key(`block-${event.id}`)
          .attr('type', 'button')
          .attr('aria-pressed', SchedulingParts.flag(event.selected))
          .class(SchedulingParts.cls(s.block, event.selected && s.blockSelected, w.control))
          .style({
            top: px((top / 60) * EventCalendarState.HOUR_HEIGHT),
            height: px(Math.max(20, (height / 60) * EventCalendarState.HOUR_HEIGHT)),
            left: `${(col / cols) * 100}%`,
            width: `${100 / cols}%`,
          })
          .on('click', EventCalendarState.eventCalendarMessage.Selected({ id: event.id }))
          .children(
            h.span.class(SchedulingParts.cls(s.blockBar, SchedulingParts.fill(event.color))),
            h.span
              .class(SchedulingParts.cls(s.blockText))
              .children(
                h.span.class(SchedulingParts.cls(s.blockTitle, w.truncate)).children(event.title),
                h.span.class(SchedulingParts.cls(a11y.hidden)).children(', '),
                h.span.class(SchedulingParts.cls(s.blockRange, w.truncate)).children(event.range),
              ),
          ),
      ),
      scene.nowDay === index &&
        scene.nowTop !== null &&
        h.div
          .class(SchedulingParts.cls(s.nowLine))
          .attr('aria-hidden', 'true')
          .style({ top: px((scene.nowTop / 60) * EventCalendarState.HOUR_HEIGHT) }),
    );
}

function timeGrid(h: H, scene: EventCalendarScene) {
  const gutter = () => h.div.class(SchedulingParts.cls(s.gutter));
  return h.div
    .key(scene.view)
    .class(SchedulingParts.cls(s.body, w.enter))
    .children(
      h.div.class(SchedulingParts.cls(s.rowLine)).children(
        gutter(),
        scene.days.map((day) =>
          h.div
            .key(String(day.ms))
            .class(SchedulingParts.cls(s.headCell, w.headCell, day.today && s.headCellToday))
            .children(day.label),
        ),
      ),
      h.div.class(SchedulingParts.cls(s.allDay)).children(
        gutter().children(
          h.span.class(SchedulingParts.cls(s.gutterLabel)).children(scene.labels.allDay),
        ),
        scene.days.map((day) =>
          h.div
            .key(String(day.ms))
            .class(SchedulingParts.cls(s.allDayCell))
            .children(day.allDay.map((event) => chip(h, event, `all-${day.ms}`))),
        ),
      ),
      h.div.class(SchedulingParts.cls(s.timeBody)).children(
        h.div
          .class(SchedulingParts.cls(s.gutter))
          .attr('aria-hidden', 'true')
          .children(
            scene.hours.map((hour) =>
              h.div
                .key(hour.key)
                .style({ height: px(EventCalendarState.HOUR_HEIGHT) })
                .children(h.span.class(SchedulingParts.cls(s.gutterLabel)).children(hour.label)),
            ),
          ),
        h.div
          .class(SchedulingParts.cls(s.columns))
          .children(scene.days.map((_, index) => column(h, scene, index))),
      ),
    );
}

function agenda(h: H, scene: EventCalendarScene) {
  return h.div
    .key('agenda')
    .class(SchedulingParts.cls(s.body, w.enter))
    .attrs({ role: 'group', 'aria-label': scene.title })
    .children(
      scene.agenda.length === 0
        ? h.div.class(SchedulingParts.cls(s.empty)).children(scene.labels.noEvents)
        : scene.agenda.map((day) =>
            h.div
              .key(String(day.ms))
              .class(SchedulingParts.cls(s.agendaDay))
              .attrs({ role: 'group', 'aria-label': day.full })
              .children(
                h.div
                  .class(SchedulingParts.cls(s.agendaHead, day.today && s.agendaToday))
                  .children(day.today ? `${day.full}, ${scene.labels.today}` : day.full),
                day.events.map((event) =>
                  h.button
                    .key(event.id)
                    .attr('type', 'button')
                    .attr('aria-pressed', SchedulingParts.flag(event.selected))
                    .class(
                      SchedulingParts.cls(
                        s.agendaRow,
                        event.selected && s.agendaRowSelected,
                        w.control,
                      ),
                    )
                    .on('click', EventCalendarState.eventCalendarMessage.Selected({ id: event.id }))
                    .children(
                      SchedulingParts.dot(h, event.color),
                      h.span.class(SchedulingParts.cls(s.agendaTime)).children(event.range),
                      h.span.class(SchedulingParts.cls(a11y.hidden)).children(', '),
                      h.span.class(SchedulingParts.cls(s.agendaTitle)).children(event.title),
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
