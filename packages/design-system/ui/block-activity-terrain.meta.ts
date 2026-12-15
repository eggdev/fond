import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockActivityTerrainMeta = {
  component: 'blockActivityTerrain',
  whenNotToUse: [
    {
      when: 'Reading exact counts, or a screen that must stay light on a slow phone.',
      why: 'The terrain is for spotting the busy hours at a glance and redraws a scene as it turns.',
      instead: 'A heatmap table of days by hours, or a bar list of the busiest hours.',
    },
  ],
  aliases: ['activity heatmap', 'punch card', 'busy hours', 'day by hour'],
  example:
    "blockActivityTerrain(h, { key: 'activity-terrain', title: 'When the clinics are busy', figures: activityFigures, openHours: activityOpenHours, empty: { title: 'No activity yet' } })",
} satisfies ComponentMeta;
