import * as BlockWeekCalendarData from '@repo/design-system/ui/block-week-calendar-data';
import type { Visit } from '@repo/design-system/ui/block-week-calendar-data';
import * as BlockWeekCalendarState from '@repo/design-system/ui/block-week-calendar-state';
import type { BlockWeekCalendarModel } from '@repo/design-system/ui/block-week-calendar-state';
import { blockWeekCalendar as s } from '@repo/design-system/ui/styles/block-week-calendar';
import { blockWeekCalendarBody as b } from '@repo/design-system/ui/styles/block-week-calendar-body';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { GridGestures } from '@repo/design-system/ui/web/internal/block-week-calendar-gestures';
import { blockWeekCalendarWeb as web } from '@repo/design-system/ui/web/internal/block-week-calendar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof BlockWeekCalendarState.BlockWeekCalendarMessage.Type>;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export function renderCalendarGrid(h: H, model: BlockWeekCalendarModel) {
  const { view, days, first, last, shownVisits, shownAllDay } =
    BlockWeekCalendarState.blockWeekCalendarView(model);
  const { draft } = model;
  const cols = `repeat(${days.length}, minmax(0, 1fr))`;
  const hintId = h.id('week-calendar', 'hint');

  const headerCell = (day: number) => {
    const today = day === BlockWeekCalendarData.TODAY;
    const selected = day === model.anchor;
    return h.button
      .key(`head-${day}`)
      .attr('type', 'button')
      .attr(
        'aria-label',
        `${BlockWeekCalendarData.weekdayLong(day)}, ${BlockWeekCalendarData.monthDay(day)}`,
      )
      .attr('aria-pressed', selected ? 'true' : 'false')
      .class(css(s.dayCell, blockChromeWeb.buttonReset, blockChromeWeb.interactive))
      .on('click', BlockWeekCalendarState.BlockWeekCalendarMessage.Picked({ day }))
      .children(
        h.span
          .class(css(s.weekday, today && s.weekdayToday))
          .children(BlockWeekCalendarData.weekdayShort(day)),
        h.span
          .class(css(s.dayNumWrap, today && s.dayNumToday, selected && !today && s.dayNumSelected))
          .children(
            h.span
              .class(css(s.dayNum, today && s.dayNumOnAccent, blockChromeWeb.tabular))
              .children(String(BlockWeekCalendarData.dayNumber(day))),
          ),
      );
  };

  const allDayBars = BlockWeekCalendarData.allDayLayout(shownAllDay, first, last);
  const allDay = h.div.class(css(b.allDayRow)).children(
    h.span.class(css(b.allDayLabel)).children('All day'),
    h.ul
      .attr('aria-label', 'All-day events')
      .class(css(web.allDayGrid, web.listReset))
      .style({ gridTemplateColumns: cols })
      .children(
        allDayBars.map(({ a, from, to, row }) => {
          const colors = BlockWeekCalendarData.calendarColors(a.cal);
          return h.li
            .key(a.id)
            .class(css(b.allDayPill, blockChromeWeb.truncate))
            .style({
              gridColumn: `${from - first + 1} / ${to - first + 2}`,
              gridRow: String(row + 1),
              borderLeftColor: colors.solid,
              backgroundColor: colors.tint,
            })
            .children(
              a.title,
              h.span
                .class(css(blockChromeWeb.srOnly))
                .children(
                  `, ${BlockWeekCalendarData.monthDay(a.from)} to ${BlockWeekCalendarData.monthDay(a.to)}`,
                ),
            );
        }),
      ),
  );

  const visitBox = (v: Visit, layout: { readonly lane: number; readonly lanes: number }) => {
    const colors = BlockWeekCalendarData.calendarColors(v.cal);
    const width = 100 / layout.lanes;
    return h.div
      .key(v.id)
      .class(css(web.visitSlot))
      .style({
        top: `${BlockWeekCalendarData.pct(v.start)}%`,
        height: `${((v.end - v.start) / (BlockWeekCalendarData.GRID_END - BlockWeekCalendarData.GRID_START)) * 100}%`,
        left: `${layout.lane * width}%`,
        width: `${width}%`,
      })
      .children(
        h.div
          .attrs({
            role: 'button',
            tabindex: '0',
            'data-event': v.id,
            'data-day': String(v.day),
            'data-start': String(v.start),
            'data-end': String(v.end),
            'aria-label': `${v.title}, ${colors.name}, ${BlockWeekCalendarData.weekdayLong(v.day)}, ${BlockWeekCalendarData.monthDay(v.day)}, ${BlockWeekCalendarData.timeRange(v.start, v.end)}`,
            'aria-describedby': hintId,
          })
          .class(css(b.visitCard, web.visitInteractive))
          .style({ borderLeftColor: colors.solid, backgroundColor: colors.tint })
          .children(
            h.span.class(css(b.visitTitle, blockChromeWeb.truncate)).children(v.title),
            v.end - v.start >= 45
              ? h.span
                  .class(css(b.visitTime, blockChromeWeb.truncate, blockChromeWeb.tabular))
                  .children(BlockWeekCalendarData.timeRange(v.start, v.end))
              : '',
            h.span.attr('aria-hidden', 'true').attr('data-resize', '').class(css(web.resizeHandle)),
          ),
      );
  };

  const dayColumn = (day: number) => {
    const visits = shownVisits.filter((v) => v.day === day);
    const lanes = BlockWeekCalendarData.lanesFor(visits);
    return h.div
      .key(`col-${day}`)
      .attrs({
        role: 'group',
        'aria-label': `Events on ${BlockWeekCalendarData.weekdayLong(day)}, ${BlockWeekCalendarData.monthDay(day)}`,
        'data-day-col': '',
        'data-day': String(day),
      })
      .class(css(web.dayCol))
      .children(
        day === BlockWeekCalendarData.TODAY
          ? h.span.key('today').attr('aria-hidden', 'true').class(css(web.todayWash))
          : '',
        visits.map((v) => visitBox(v, lanes.get(v.id) ?? { lane: 0, lanes: 1 })),
        draft !== null && draft.day === day
          ? h.div
              .key('draft')
              .attr('aria-hidden', 'true')
              .class(css(web.draftOverlay))
              .style({
                top: `${BlockWeekCalendarData.pct(draft.start)}%`,
                height: `${((draft.end - draft.start) / (BlockWeekCalendarData.GRID_END - BlockWeekCalendarData.GRID_START)) * 100}%`,
                borderColor: BlockWeekCalendarData.calendarColors(draft.cal).solid,
              })
              .children(
                h.span
                  .class(css(b.visitTime, blockChromeWeb.tabular))
                  .children(BlockWeekCalendarData.timeRange(draft.start, draft.end)),
              )
          : '',
        day === BlockWeekCalendarData.TODAY &&
          BlockWeekCalendarData.NOW >= BlockWeekCalendarData.GRID_START &&
          BlockWeekCalendarData.NOW <= BlockWeekCalendarData.GRID_END
          ? h.span
              .key('now')
              .attr('aria-hidden', 'true')
              .class(css(b.nowLine, web.pointerNone))
              .style({
                top: `${BlockWeekCalendarData.pct(BlockWeekCalendarData.NOW)}%`,
                backgroundColor: BlockWeekCalendarData.NOW_COLOR,
              })
              .children(
                h.span
                  .class(css(b.nowDot))
                  .style({ backgroundColor: BlockWeekCalendarData.NOW_COLOR }),
              )
          : '',
      );
  };

  return h.div
    .key('grid')
    .attrs({
      tabindex: '0',
      'aria-label': `Calendar grid, ${BlockWeekCalendarData.rangeLabel(view, days)}. Left and right pick a day, T goes to today, N drafts an event.`,
    })
    .class(css(web.gridScroll))
    .onMount(GridGestures({ view }))
    .children(
      h.div.class(css(web.gridMin)).children(
        h.div
          .class(css(web.stickyTop))
          .children(
            h.div
              .class(css(web.flexRow))
              .children(
                h.span.class(css(b.gutterCol)),
                h.div
                  .class(css(web.gridRow))
                  .style({ gridTemplateColumns: cols })
                  .children(days.map(headerCell)),
              ),
            allDay,
          ),
        h.div.class(css(web.flexRow)).children(
          h.p
            .attr('id', hintId)
            .class(css(blockChromeWeb.srOnly))
            .children(
              'Alt with an arrow key moves the event. Shift, Alt and up or down changes its length.',
            ),
          h.div
            .attr('aria-hidden', 'true')
            .class(css(web.timeGutter))
            .children(
              BlockWeekCalendarData.HOURS.map((hour) =>
                h.span
                  .key(`label-${hour}`)
                  .class(css(web.timeLabel))
                  .style({ top: `${BlockWeekCalendarData.pct(hour * 60)}%` })
                  .children(
                    hour === BlockWeekCalendarData.FIRST_HOUR
                      ? ''
                      : BlockWeekCalendarData.hourLabel(hour),
                  ),
              ),
            ),
          h.div
            .attrs({
              'data-grid-body': '',
              'data-first-day': String(first),
              'data-last-day': String(last),
            })
            .class(css(web.gridBody))
            .style({
              gridTemplateColumns: cols,
              height: `${((BlockWeekCalendarData.GRID_END - BlockWeekCalendarData.GRID_START) / 60) * BlockWeekCalendarData.HOUR_PX}px`,
            })
            .children(
              BlockWeekCalendarData.HOURS.map((hour) =>
                h.span
                  .key(`line-${hour}`)
                  .attr('aria-hidden', 'true')
                  .class(css(web.hourLine))
                  .style({ top: `${BlockWeekCalendarData.pct(hour * 60)}%` }),
              ),
              days.map(dayColumn),
            ),
        ),
      ),
    );
}

export function renderCalendarAgenda(h: H, model: BlockWeekCalendarModel) {
  const { days, shownVisits } = BlockWeekCalendarState.blockWeekCalendarView(model);
  return h.div
    .key('agenda')
    .attrs({ 'aria-label': 'Agenda', role: 'list' })
    .class(css(b.agendaWrap, web.agendaScroll))
    .children(
      days.map((day) => {
        const visits = shownVisits
          .filter((v) => v.day === day)
          .toSorted((a, c) => a.start - c.start);
        return h.section
          .key(`agenda-${day}`)
          .attr('role', 'listitem')
          .class(css(b.agendaDay, web.agendaDayGrid))
          .children(
            h.h3
              .class(css(b.agendaHeading))
              .children(
                `${BlockWeekCalendarData.weekdayLong(day)}, ${BlockWeekCalendarData.monthDay(day)}`,
              ),
            visits.length === 0
              ? h.p.class(css(b.agendaEmpty)).children('Nothing booked')
              : h.ul.class(css(b.agendaList, web.listReset)).children(
                  visits.map((v) => {
                    const colors = BlockWeekCalendarData.calendarColors(v.cal);
                    return h.li
                      .key(v.id)
                      .class(css(b.agendaItem, web.agendaItemGrid))
                      .children(
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(css(s.dot))
                          .style({ backgroundColor: colors.solid }),
                        h.span
                          .class(css(b.agendaTime, blockChromeWeb.tabular))
                          .children(BlockWeekCalendarData.timeRange(v.start, v.end)),
                        h.span.class(css(b.agendaTitle)).children(v.title),
                      );
                  }),
                ),
          );
      }),
    );
}
