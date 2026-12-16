import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const advancedRadarChartMeta = {
  component: 'advancedRadarChart',
  whenNotToUse: [],
  aliases: ['spider chart', 'radar chart'],
  example:
    'advancedRadarChart(h, { data, size: 320, hoveredIndex: model.hovered, onHoverChange: hoverRadar })',
} satisfies ComponentMeta;
