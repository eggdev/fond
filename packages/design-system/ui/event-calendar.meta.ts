import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const eventCalendarMeta = {
  component: 'eventCalendar',
  whenNotToUse: [],
  aliases: ['scheduler', 'week calendar', 'agenda'],
  example:
    "eventCalendar(h, { key: 'event-calendar', today: now, events: model.events, defaultView: 'week', label: 'Team calendar', onEventCreate: (event) => CalendarMessage.Created({ event }) })",
} satisfies ComponentMeta;
