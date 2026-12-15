import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockChoroplethExplorerMeta = {
  component: 'blockChoroplethExplorer',
  whenNotToUse: [
    {
      when: 'Places with real borders, or a reader who needs the map to look like the land.',
      why: 'The hex grid gives each region the same size; it compares regions, not geography.',
      instead: 'A map from the maps layer, or a ranked bar list.',
    },
  ],
  aliases: ['hex map', 'tile map', 'region map', 'choropleth'],
  example:
    "blockChoroplethExplorer(h, { key: 'choropleth-explorer', title: 'Service regions', regions: choroplethRegions, metrics: choroplethMetrics, empty: { title: 'No regions yet' } })",
} satisfies ComponentMeta;
