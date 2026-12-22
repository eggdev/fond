import * as Cache from '@repo/sync/runtime/cache';
import { Effect, Layer, Schema } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import { Command } from 'effect/ui';

/** The studio surrounds the whole document, including overlays outside the app mount. */
export class SaveStudio extends Command.Service<SaveStudio>()('app/SaveStudio', {
  args: { dark: Schema.Boolean },
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      KeyValueStore.KeyValueStore,
      (storage) =>
        ({ dark }) =>
          Effect.gen(function* () {
            const root = document.documentElement;
            root.classList.toggle('dark', dark);
            root.dataset['studioTheme'] = dark ? 'nocturne' : 'sunlit';
            document
              .querySelector('meta[name="theme-color"]')
              ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
            // Keep the current choice in memory even if storage is unavailable.
            yield* storage.set('scheme', dark ? 'dark' : 'light').pipe(Effect.ignore);
          }),
    ),
  ).pipe(Layer.provide(Cache.webCacheLayer));
}
