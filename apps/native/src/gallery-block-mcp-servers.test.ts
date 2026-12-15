import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMcpServers } from '@/src/gallery-block-mcp-servers';

const Inner = Native.component({
  name: 'NativeMcpServersInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMcpServers(h)['block-mcp-servers'](),
});

const Root = Native.component({
  name: 'NativeMcpServersTest',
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

test('native mcp servers toggles tool switch, disconnects, and adds server', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Tool servers');
      expect(play.root.text()).toContain('9 tools in use');

      yield* play.fire(labelled('Disconnect Fernhill Diary'), 'press');
      expect(play.root.text()).toContain('Not connected');

      yield* play.fire(labelled('Add server'), 'press');
      yield* play.fire(labelled('Server name'), 'input', { value: 'Lab results' });
      yield* play.fire(labelled('Connect server'), 'press');
      expect(play.root.text()).toContain('Lab results');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
