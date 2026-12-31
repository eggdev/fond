import * as Client from '@repo/application/ui/client';

import '@/global.css';
import { AppRoute } from '@repo/application/ui/routes';
import { showStartFailure } from '@repo/application/ui/web';
import { AuthClientWeb } from '@repo/identity/runtime/auth-client';
import * as ProfileStore from '@repo/identity/runtime/profile-store';
import { AthPackageIoWeb } from '@repo/workout/runtime/ath-web';
import { WorkoutApiWeb } from '@repo/workout/runtime/workout-api';
import { Effect, Layer } from 'effect';
import { Router } from 'effect/ui';
import { BrowserHost, BrowserRouter } from 'effect/ui/html';

import { registerServiceWorker } from '@/lib/service-worker';
import { application } from '@/lib/start';
import { App } from '@/src/app';

const element = document.querySelector('#app');
if (!element) {
  throw new Error('The app mount element is missing.');
}

registerServiceWorker();
Client.clientLifetime(
  application,
  Layer.launch(
    BrowserHost.mount(
      App,
      Router.currentRoute(AppRoute).pipe(
        Effect.map((route) => ({
          route,
          dark: document.documentElement.dataset['studioTheme'] === 'nocturne',
        })),
      ),
      element,
    ).pipe(
      Layer.provide(BrowserRouter.layer({ routes: AppRoute })),
      Layer.provide(AuthClientWeb('/api/auth', { defaultAuthRequired: !import.meta.env.DEV })),
      Layer.provide(WorkoutApiWeb(undefined, ProfileStore.getActiveAuthHeaders)),
      Layer.provide(AthPackageIoWeb),
    ),
  ),
  showStartFailure(element),
).pipe(
  Effect.tap(() => Effect.sync(() => location.assign('/'))),
  Effect.runFork,
);
