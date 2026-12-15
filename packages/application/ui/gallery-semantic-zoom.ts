import * as SemanticZoom from '@repo/design-system/fixtures/semantic-zoom';

/** What the gallery passes the semantic zoom: Fernhill's sample work, or none while loading. */
export const workOptions = (loaded = true) => ({
  title: 'Fernhill at every scale',
  subtitle: '5 teams, 17 projects and 83 tasks on one map.',
  locale: 'en-GB',
  rootName: 'Fernhill',
  teams: loaded ? SemanticZoom.workTeams : [],
  people: SemanticZoom.workPeople,
  empty: { title: 'No work on the map yet', description: 'Teams show once they plan a project.' },
});
