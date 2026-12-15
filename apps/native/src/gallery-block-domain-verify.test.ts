import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockDomainVerify } from '@/src/gallery-block-domain-verify';

const Inner = Native.component({
  name: 'NativeDomainVerifyInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockDomainVerify(h)['block-domain-verify'](),
});

const Root = Native.component({
  name: 'NativeDomainVerifyTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native domain verify removes domain, validates, and adds a new domain', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('book.harbourclinic.example');
      expect(play.root.text()).toContain('2 records need a fix');

      yield* play.fire(labelled('Remove book.harbourclinic.example'), 'press');
      expect(play.root.text()).toContain('Use a subdomain you own, without https://.');

      yield* play.fire(labelled('Domain'), 'input', { value: 'invalid' });
      yield* play.fire(labelled('Add domain'), 'press');
      expect(play.root.text()).toContain('Enter a domain such as book.harbourclinic.example.');

      yield* play.fire(labelled('Domain'), 'input', {
        value: 'https://visit.fernhill.example/book',
      });
      yield* play.fire(labelled('Add domain'), 'press');
      expect(play.root.text()).toContain('visit.fernhill.example');
      expect(play.root.text()).toContain('fernhill-verify=');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
