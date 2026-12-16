import * as ChoroplethExplorer from '@repo/design-system/fixtures/choropleth-explorer';

/** What the gallery passes the choropleth explorer: the sample regions and the clinic wording, or none while loading. */
export const choroplethOptions = (loaded = true) => ({
  title: 'Service regions',
  locale: 'en-US',
  regions: loaded ? ChoroplethExplorer.choroplethRegions : [],
  metrics: ChoroplethExplorer.choroplethMetrics,
  labels: { place: 'Clinic' },
  empty: { title: 'No regions yet', description: 'Regions show once a clinic joins one.' },
});
