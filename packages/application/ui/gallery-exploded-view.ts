import * as ExplodedView from '@repo/design-system/fixtures/exploded-view';

/** What the gallery passes the exploded view: the sample takings screen and its story, or an empty one. */
export const explodedOptions = (loaded = true) => ({
  title: 'Inside the takings screen',
  subtitle: 'Take the screen apart, layer by layer.',
  locale: 'en-US',
  currency: 'USD',
  screen: loaded
    ? ExplodedView.explodedScreen
    : { ...ExplodedView.explodedScreen, bars: [], items: [] },
  steps: ExplodedView.explodedSteps,
  layers: ExplodedView.explodedLayers,
  empty: {
    title: 'Nothing on this screen yet',
    description: 'Its layers show once it has takings.',
  },
});
