import * as ActivityTerrain from '@repo/design-system/fixtures/activity-terrain';

/** What the gallery passes the activity terrain: the sample week and its copy, or none while loading. */
export const terrainOptions = (loaded = true) => ({
  title: 'When the clinics are busy',
  subtitle: 'Week of 26 October 2026, every Fernhill clinic, hour by hour.',
  locale: 'en-GB',
  figures: loaded ? ActivityTerrain.activityFigures : [],
  openHours: ActivityTerrain.activityOpenHours,
  empty: { title: 'No activity yet', description: 'Each hour fills in as the clinics book.' },
});
