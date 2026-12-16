import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const advancedPieLegendMeta = {
  component: 'advancedPieLegend',
  whenNotToUse: [],
  aliases: ['pie legend', 'donut legend'],
  example:
    'advancedPieLegend(h, { items: data.map((item) => ({ label: item.label, value: item.value, color: item.color })), hoveredIndex: model.hovered, onHoverChange: (index) => PieMessage.Hovered({ index }) })',
} satisfies ComponentMeta;
