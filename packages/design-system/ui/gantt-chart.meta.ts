import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const ganttChartMeta = {
  component: 'ganttChart',
  whenNotToUse: [],
  aliases: ['timeline', 'project plan', 'roadmap'],
  example:
    "ganttChart(h, { key: 'gantt-chart', today: now, tasks, defaultScale: 'month', label: 'Project plan' })",
} satisfies ComponentMeta;
