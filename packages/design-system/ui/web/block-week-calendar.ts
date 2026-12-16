import * as BlockWeekCalendarData from '@repo/design-system/ui/block-week-calendar-data';
import type { BlockWeekCalendarOptions } from '@repo/design-system/ui/block-week-calendar-options';
import * as BlockWeekCalendarState from '@repo/design-system/ui/block-week-calendar-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockWeekCalendar as s } from '@repo/design-system/ui/styles/block-week-calendar';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockWeekCalendarViews from '@repo/design-system/ui/web/internal/block-week-calendar-views';
import { blockWeekCalendarWeb as web } from '@repo/design-system/ui/web/internal/block-week-calendar.stylex';
import * as ChoiceControl from '@repo/design-system/ui/web/internal/choice-control';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, ChevronLeft, ChevronRight, Globe, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockWeekCalendarState.blockWeekCalendarSpec).make({
  ...BlockWeekCalendarState.blockWeekCalendarState,
  view: (h, model) => {
    const { view, days } = BlockWeekCalendarState.blockWeekCalendarView(model);
    const { draft } = model;

    const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChromeWeb.buttonReset,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const toolbar = h.div.class(css(s.toolbar)).children(
      h.div.class(css(s.navGroup)).children(
        h.button
          .attr('type', 'button')
          .class(
            button(
              blockChrome.h9,
              blockChrome.semibold,
              blockChrome.outline,
              blockChromeWeb.hoverFill,
            ),
          )
          .on('click', BlockWeekCalendarState.BlockWeekCalendarMessage.WentToday())
          .children('Today'),
        h.button
          .attr('type', 'button')
          .attr('aria-label', 'Previous range')
          .class(button(s.iconBtn, blockChromeWeb.hoverFill))
          .on('click', BlockWeekCalendarState.BlockWeekCalendarMessage.Stepped({ dir: -1 }))
          .children(icon(h, { icon: ChevronLeft, size: 16 })),
        h.button
          .attr('type', 'button')
          .attr('aria-label', 'Next range')
          .class(button(s.iconBtn, blockChromeWeb.hoverFill))
          .on('click', BlockWeekCalendarState.BlockWeekCalendarMessage.Stepped({ dir: 1 }))
          .children(icon(h, { icon: ChevronRight, size: 16 })),
        h.span
          .class(css(s.rangeLabel, blockChromeWeb.tabular))
          .attr('aria-live', 'polite')
          .children(BlockWeekCalendarData.rangeLabel(view, days)),
      ),
      h.div.class(css(s.rightGroup)).children(
        blockRangePicker(h, {
          key: 'week-calendar-view',
          label: 'View',
          value: view,
          options: BlockWeekCalendarData.VIEW_OPTIONS,
          onChange: (value) =>
            BlockWeekCalendarState.BlockWeekCalendarMessage.Viewed({ view: value }),
        }),
        dropdownMenu(h, {
          key: 'week-calendar-calendars',
          align: 'end',
          trigger: h.button
            .attr('type', 'button')
            .class(
              button(
                blockChrome.h9,
                blockChrome.semibold,
                blockChrome.outline,
                blockChromeWeb.hoverFill,
              ),
            )
            .children('Calendars', icon(h, { icon: ChevronDown, size: 16 })),
          nodes: [
            MenuNodes.menuLabel({}, 'Show calendars'),
            ...BlockWeekCalendarData.CALENDARS.map((c, i) =>
              MenuNodes.menuCheckboxItem<
                typeof BlockWeekCalendarState.BlockWeekCalendarMessage.Type
              >({
                value: `cal-${i}`,
                label: c.name,
                checked: !model.hidden.includes(i),
                onCheckedChange: (checked) =>
                  BlockWeekCalendarState.BlockWeekCalendarMessage.Toggled({
                    cal: i,
                    shown: checked,
                  }),
              }),
            ),
          ],
        }),
        h.button
          .attr('type', 'button')
          .class(button(blockChrome.h9, blockChrome.semibold, blockChrome.primary))
          .on('click', BlockWeekCalendarState.BlockWeekCalendarMessage.NewEvent())
          .children(icon(h, { icon: Plus, size: 16 }), 'New event'),
      ),
    );

    const draftForm =
      draft !== null && draft.ready
        ? h.form
            .key('draft-form')
            .attr('aria-label', 'New event')
            .class(css(s.draftForm))
            .on('submit', BlockWeekCalendarState.BlockWeekCalendarMessage.Saved(), {
              preventDefault: true,
            })
            .on('keydown', ({ key }: { readonly key: string }) =>
              key === 'Escape'
                ? BlockWeekCalendarState.BlockWeekCalendarMessage.Cancelled()
                : undefined,
            )
            .children(
              h.div.class(css(s.draftTop)).children(
                input(h, { className: css(s.draftInput) })
                  .attr('aria-label', 'Event title')
                  .attr('placeholder', 'New visit')
                  .attr('autocomplete', 'off')
                  .value(draft.title)
                  .on('input', ({ value }: { readonly value: string }) =>
                    BlockWeekCalendarState.BlockWeekCalendarMessage.EditedTitle({ value }),
                  )
                  .onMount(FocusOnMount({})),
                h.span
                  .class(css(s.draftTime, blockChromeWeb.tabular))
                  .children(
                    `${BlockWeekCalendarData.weekdayLong(draft.day)}, ${BlockWeekCalendarData.monthDay(draft.day)}, ${BlockWeekCalendarData.timeRange(draft.start, draft.end)}`,
                  ),
              ),
              h.div.class(css(s.draftBottom)).children(
                h.div
                  .attrs({
                    role: 'radiogroup',
                    'aria-label': 'Calendar',
                    'data-choice-group': '',
                    tabindex: '0',
                  })
                  .class(css(s.calRadios))
                  .onMount(ChoiceControl.choiceNavigation({ mode: 'radio' }))
                  .children(
                    BlockWeekCalendarData.CALENDARS.map((c, i) => {
                      const on = i === draft.cal;
                      const colors = BlockWeekCalendarData.calendarColors(i);
                      return h.button
                        .key(`cal-${i}`)
                        .attrs({
                          type: 'button',
                          role: 'radio',
                          'aria-checked': on ? 'true' : 'false',
                          'data-choice-item': '',
                          tabindex: on ? '0' : '-1',
                        })
                        .class(
                          css(
                            s.calRadio,
                            on && s.calRadioOn,
                            blockChromeWeb.buttonReset,
                            blockChromeWeb.interactive,
                          ),
                        )
                        .on(
                          'click',
                          BlockWeekCalendarState.BlockWeekCalendarMessage.PickedCalendar({
                            cal: i,
                          }),
                        )
                        .children(
                          h.span
                            .attr('aria-hidden', 'true')
                            .class(css(s.dot))
                            .style({ backgroundColor: colors.solid }),
                          c.name,
                        );
                    }),
                  ),
                h.div.class(css(s.draftActions)).children(
                  h.button
                    .attr('type', 'button')
                    .class(button(blockChrome.h9, blockChrome.ghostOnFg, blockChromeWeb.hoverFill))
                    .on('click', BlockWeekCalendarState.BlockWeekCalendarMessage.Cancelled())
                    .children('Cancel'),
                  h.button
                    .attr('type', 'submit')
                    .class(button(blockChrome.h9, blockChrome.primary))
                    .children('Save'),
                ),
              ),
            )
        : '';

    return h.section
      .attr('aria-label', 'Harbour Street clinic calendar')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header
          .class(css(s.header))
          .children(
            h.h2.class(css(blockChrome.title)).children('Harbour Street clinic'),
            h.span.class(css(s.tz)).children(icon(h, { icon: Globe, size: 14 }), 'London time'),
          ),
        toolbar,
        draftForm,
        h.p
          .class(css(blockChromeWeb.srOnly))
          .attr('role', 'status')
          .attr('aria-live', 'polite')
          .children(model.announcement),
        h.div
          .class(css(web.relativeHidden))
          .children(
            view === 'agenda'
              ? BlockWeekCalendarViews.renderCalendarAgenda(h, model)
              : BlockWeekCalendarViews.renderCalendarGrid(h, model),
          ),
      );
  },
});

/**
 * Clinic week calendar: switch between week, work week, day and agenda views,
 * filter calendars, draw/move/resize visits by pointer or keyboard, and create new events.
 */
export function blockWeekCalendar<M>(h: Html.H<M>, options: BlockWeekCalendarOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
