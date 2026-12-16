import * as Client from '@repo/application/ui/client';

import '@/global.css';
import { AppRoute } from '@repo/application/ui/routes';
import { showStartFailure } from '@repo/application/ui/web';
import * as Bridge from '@repo/fond/ui/health-bridge';
import * as AuthClientRuntime from '@repo/identity/runtime/auth-client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as SyncClient from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { Effect, Layer } from 'effect';
import { Router } from 'effect/ui';
import { BrowserHost, BrowserRouter } from 'effect/ui/html';

import { packages } from '@/lib/packages';
import { registerServiceWorker } from '@/lib/service-worker';
import { application } from '@/lib/start';
import { App } from '@/src/app';

const element = document.querySelector('#app');
if (!element) {
  throw new Error('The app mount element is missing.');
}

function isAuthPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/u, '') || '/';
  return normalized === AppRoute.SignIn.href() || normalized === AppRoute.SignUp.href();
}

registerServiceWorker();

const savedAppearance = Bridge.readSavedAppearance();
if (savedAppearance !== 'system') {
  Bridge.applyAppearance(savedAppearance);
}

const authClientLayer = AuthClientRuntime.AuthClientWeb('/api/auth', {
  onAuthChanged: (user) => {
    if (user) {
      if (isAuthPath(location.pathname)) {
        location.assign(AppRoute.Today.href());
      } else {
        location.reload();
      }
    } else {
      location.assign(AppRoute.SignIn.href());
    }
  },
});

const mount = BrowserHost.mount(
  App,
  Router.currentRoute(AppRoute).pipe(Effect.map((route) => ({ route }))),
  element,
).pipe(Layer.provide(BrowserRouter.layer({ routes: AppRoute })), Layer.provide(authClientLayer));

if (isAuthPath(location.pathname)) {
  const { contracts, commands } = Define.clientOf(packages);
  const emptyPool = Pool.createPool(commands, contracts);
  Layer.launch(mount).pipe(
    Effect.provide(
      Layer.mergeAll(
        SyncClient.ClientSync.layer(emptyPool),
        UiReportLog.ReportLog.layer(UiReportLog.createReportLog()),
      ),
    ),
    Effect.runFork,
  );
} else {
  Client.clientLifetime(application, Layer.launch(mount), showStartFailure(element)).pipe(
    Effect.tap(() => Effect.sync(() => location.assign(AppRoute.SignIn.href()))),
    Effect.runFork,
  );
}
