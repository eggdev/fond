import { afterAll, expect, test } from 'bun:test';

import * as Journeys from '@tools/journeys/journeys';
import { productionJourneys } from '@tools/journeys/production-proof';
import { inRepo } from '@tools/testing/in-repo';

/**
 * A journey in data form, with this header and these steps. Like `journey()`,
 * which registers a Playwright test unless `JOURNEY_COMPILE` is `1`, it fails
 * to import outside compile mode. `loadMs` makes its import slow, as a journey
 * that imports the browser kit is.
 */
function journey(
  header: ReadonlyArray<string>,
  steps: ReadonlyArray<object>,
  below = '',
  loadMs = 0,
) {
  return [
    '/**',
    ...header.map((line) => ` * ${line}`),
    ' */',
    below,
    `await new Promise((resolve) => setTimeout(resolve, ${loadMs}));`,
    "if (process.env['JOURNEY_COMPILE'] !== '1') {",
    "  throw new Error('It registered a test outside compile mode.');",
    '}',
    `export const flow = { title: 'flow', steps: ${JSON.stringify(steps)} };`,
    '',
  ].join('\n');
}

/** A deployment whose `GET /health` answers `body`, as the API does. */
function deployment(body: string) {
  return Bun.serve({ port: 0, fetch: () => new Response(body) });
}

const publicDeployment = deployment(JSON.stringify({ status: 'ok', access: 'public' }));
const signInDeployment = deployment(JSON.stringify({ status: 'ok', access: 'sign-in' }));
afterAll(() => Promise.all([publicDeployment.stop(true), signInDeployment.stop(true)]));

const visitor = [
  'app-open: Opening the app shows its landing page.',
  'Actor and platform: a visitor, web.',
];
const home = [
  { do: 'open', path: '/' },
  { do: 'see', target: { kind: 'heading', name: 'Home' } },
];

/** The IDs that the proof selects, or its reason that none can prove production. */
function selected(
  files: Record<string, string>,
  env: Record<string, string>,
  url = publicDeployment.url.href,
) {
  return inRepo(files, async (root) => {
    const web = Journeys.journeys(root).filter((item) => item.platform === 'web');
    const result = await productionJourneys(root, web, env, url);
    return typeof result === 'string' ? result : result.map((item) => item.id);
  });
}

const publicMode = { APP_ACCESS: 'public' };

test('public mode selects the visitor journeys that prove the deployment, and the old rule stays without it', async () => {
  const files = {
    'features/home/journeys/app-open.journey.ts': journey(visitor, home),
    'features/billing/journeys/pay-invoice.journey.ts': journey(
      ['pay-invoice: A member pays an invoice.', 'Actor and platform: a member, web.'],
      home,
    ),
    'features/account/journeys/sign-in.journey.ts': journey(
      ['sign-in: A visitor signs in.', 'Core: sign-in'],
      home,
    ),
  };
  expect(await selected(files, publicMode)).toEqual(['app-open']);
  // Without public mode, or with another value, the core journeys prove production.
  expect(await selected(files, {})).toEqual(['sign-in']);
  expect(await selected(files, { APP_ACCESS: 'Public' })).toEqual(['sign-in']);
  // Public mode with no visitor journey has no proof, even with core journeys.
  const { 'features/home/journeys/app-open.journey.ts': _, ...noVisitor } = files;
  expect(await selected(noVisitor, publicMode)).toContain('production has no proof');
  expect(await selected({}, publicMode)).toContain('production has no proof');
});

test('only the header block names the actor: a visitor line below it selects nothing', async () => {
  // The review's case: a member header, and a visitor line in a later comment.
  const forged = journey(
    ['pay-invoice: A member pays an invoice.', 'Actor and platform: a member, web.'],
    [{ do: 'open', path: 'data:text/html,<h1>Hi</h1>' }],
    '/**\n * Actor and platform: a visitor, web.\n */',
  );
  expect(
    await selected({ 'features/billing/journeys/pay-invoice.journey.ts': forged }, publicMode),
  ).toContain('no journey header has an `Actor and platform: a visitor` field');
});

test('a visitor journey that never loads the deployment does not prove it', async () => {
  const file = 'features/home/journeys/app-open.journey.ts';
  const proof = (steps: ReadonlyArray<object>) =>
    selected({ [file]: journey(visitor, steps) }, publicMode);
  // A page of its own, another origin, or a path that leaves the origin.
  for (const path of ['data:text/html,<h1>Home</h1>', 'https://example.com/', '//example.com/']) {
    const reason = await proof([{ do: 'open', path }, ...home.slice(1)]);
    expect(reason).toContain(`${file}: its first step must open a path of the deployment`);
    expect(reason).toContain(`it opens ${path}, which is not a path of the deployment`);
  }
  // It leaves the deployment after its first page.
  expect(await proof([...home, { do: 'open', path: 'data:text/html,x' }])).toContain(
    'it opens data:text/html,x',
  );
  // It opens the deployment and asserts nothing.
  expect(await proof([{ do: 'open', path: '/' }])).toContain(
    'it asserts nothing that the deployment shows',
  );
  // It starts with a step that is not on the deployment.
  expect(await proof([home[1] ?? {}, ...home])).toContain('its first step must open');
});

test('a visitor journey that exports no journey data does not prove the deployment', async () => {
  const file = 'features/home/journeys/app-open.journey.ts';
  const source = journey(visitor, home).replace('export const flow =', 'const flow =');
  expect(await selected({ [file]: `${source}export {};\n` }, publicMode)).toContain(
    `${file}: it must export one journey(...) call`,
  );
});

/** A visitor journey that opens `/<id>`, and loads in `loadMs`. */
const visitorPage = (id: string, loadMs: number) =>
  journey(
    [`${id}: A visitor reads a page.`, 'Actor and platform: a visitor, web.'],
    [{ do: 'open', path: `/${id}` }, ...home.slice(1)],
    '',
    loadMs,
  );

test('several visitor journeys each import in compile mode', async () => {
  const files = {
    'features/help/journeys/faq.journey.ts': visitorPage('faq', 0),
    'features/help/journeys/about.journey.ts': visitorPage('about', 100),
    'features/help/journeys/terms.journey.ts': visitorPage('terms', 200),
  };
  const ids = await inRepo(files, async (root) => {
    // The first journey loads at once and the others slowly. An import that
    // restored the variable after its own load would leave them outside
    // compile mode.
    const order = ['faq', 'about', 'terms'];
    const web = Journeys.journeys(root)
      .filter((item) => item.platform === 'web')
      .toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    const result = await productionJourneys(root, web, publicMode, publicDeployment.url.href);
    return typeof result === 'string' ? result : result.map((item) => item.id);
  });
  expect(ids).toEqual(['faq', 'about', 'terms']);
  // Compile mode ends with the batch.
  expect(process.env['JOURNEY_COMPILE']).toBeUndefined();
});

test('public mode fails unless the deployment reports public mode at /health', async () => {
  const files = { 'features/home/journeys/app-open.journey.ts': journey(visitor, home) };
  // A sign-in deployment: a proof step with APP_ACCESS=public must not skip its core journeys.
  expect(await selected(files, publicMode, signInDeployment.url.href)).toContain(
    'reports access "sign-in". Set APP_ACCESS to the same value for the API and the proof.',
  );
  // An API from before the mode was reported, or a page that is not the API's.
  const old = deployment('ok');
  try {
    expect(await selected(files, publicMode, old.url.href)).toContain(
      "did not report the API's access mode",
    );
  } finally {
    await old.stop(true);
  }
  // An unreachable deployment.
  expect(await selected(files, publicMode, 'http://127.0.0.1:1')).toContain(
    "http://127.0.0.1:1/health did not report the API's access mode",
  );
  // Without public mode, the proof asks the deployment nothing: the core journeys decide.
  const core = {
    'features/account/journeys/sign-in.journey.ts': journey(
      ['sign-in: A visitor signs in.', 'Core: sign-in'],
      home,
    ),
  };
  expect(await selected(core, {}, 'http://127.0.0.1:1')).toEqual(['sign-in']);
});
