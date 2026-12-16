import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryFields } from '@/src/gallery-fields';

const demo = (route: 'field' | 'label') =>
  Html.component({ name: `Fields${route}`, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => galleryFields(h)[route](),
  });
const run = (
  route: 'field' | 'label',
  body: (play: HtmlPlay.HtmlPlay<null, never, never>) => void,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        body(yield* HtmlPlay.make(demo(route), {}));
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );

test('web field marks only the control that shows an error, for the input style to read', async () => {
  await run('field', (play) => {
    const inputs = HtmlLocator.role('textbox').all(play.root.container);
    const invalid = inputs.filter((input) => input.attrs?.['aria-invalid'] === 'true');
    expect(invalid.length).toBeGreaterThan(0);
    expect(inputs.length).toBeGreaterThan(invalid.length);
    for (const input of inputs) {
      expect(input.attrs?.['data-field-error'] !== undefined).toBe(
        input.attrs?.['aria-invalid'] === 'true',
      );
    }
  });
});

test('web label demo draws a plain email input and a disabled checkbox the label names', async () => {
  await run('label', (play) => {
    const email = play.root.get(HtmlLocator.role('textbox', { name: 'Email' }));
    expect(email.attrs).toMatchObject({ id: 'label-demo-email', type: 'email' });
    const off = play.root.get(HtmlLocator.role('checkbox', { name: 'Disabled checkbox' }));
    expect(off.attrs?.['disabled']).toBeDefined();
  });
});
