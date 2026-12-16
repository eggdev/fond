import { expect, test } from 'bun:test';

import * as ScreensGate from '@tools/github/screens-gate';

const head = 'a'.repeat(40);
const evidence = 'e'.repeat(40);
const image = `![home phone light after](https://github.com/acme/shop/raw/${evidence}/${head.slice(0, 12)}/notes/home-mobile-light.png)`;
const desktop = image.replaceAll('phone', 'desktop').replace('mobile', 'desktop');
const shown = `## Screens\n\n<!-- clutch-screens head=${head} evidence=${evidence} -->\n| Phone, light | New screen | ${image} |\n| Desktop, light | New screen | ${desktop} |`;

test('the template gate is enforce, and clutch.yaml can set each key', () => {
  expect(ScreensGate.screensConfig('')).toEqual(ScreensGate.defaultScreens);
  expect(ScreensGate.screensConfig('project: shop\n')).toEqual(ScreensGate.defaultScreens);
  expect(
    ScreensGate.screensConfig('screens:\n  gate: observe\n  paths: [apps/app/**]\n  exclude: []\n'),
  ).toEqual({ gate: 'observe', paths: ['apps/app/**'], exclude: [] });
  // `modes` belongs to the journeys (tools/journeys/appearance.ts), so the gate reads past it.
  expect(ScreensGate.screensConfig('screens:\n  gate: enforce\n  modes: [dark]\n')).toEqual(
    ScreensGate.defaultScreens,
  );
  expect(() => ScreensGate.screensConfig('screens:\n  gate: strict\n')).toThrow(
    'screens.gate in clutch.yaml is "strict". Use off, observe, enforce.',
  );
  expect(() => ScreensGate.screensConfig('screens:\n  paths: apps/**\n')).toThrow(
    'screens.paths in clutch.yaml must be a list of globs.',
  );
});

test('the default paths take app, feature and design-system source, and leave out tests and docs', () => {
  const files = [
    'apps/web/src/app.ts',
    'apps/web/global.css',
    'apps/web/index.html',
    'apps/native/src/app.ts',
    'features/notes/web/notes-screen.ts',
    'features/auth/native/sign-in.tsx',
    'packages/design-system/ui/button.ts',
    'features/notes/web/notes-screen.test.ts',
    'apps/web/src/app.browser.test.ts',
    'features/notes/journeys/__screenshots__/home-mobile-light.png',
    'features/notes/model/home.ts',
    'apps/web/lib/server.ts',
    'tools/github/pr.ts',
    'docs/design/forms.md',
  ];
  expect(ScreensGate.visibleFiles(files, ScreensGate.defaultScreens)).toEqual(files.slice(0, 7));
});

test('named app hosts reach the screens gate, including root styles and HTML', () => {
  const config = ScreensGate.screensConfig('screens:\n  gate: enforce');
  const visible = ScreensGate.visibleFiles(
    [
      'apps/market-web/src/main.ts',
      'apps/market-web/styles.css',
      'apps/market-web/index.html',
      'apps/market-web/public/pointer.svg',
      'apps/market-native/src/results.ts',
      'apps/market-web/src/main.test.ts',
      'apps/market-api/src/main.ts',
      'apps/webhook/src/main.ts',
    ],
    config,
  );
  expect(visible).toEqual([
    'apps/market-web/src/main.ts',
    'apps/market-web/styles.css',
    'apps/market-web/index.html',
    'apps/market-web/public/pointer.svg',
    'apps/market-native/src/results.ts',
  ]);
  expect(
    ScreensGate.screensDecision(config.gate, { number: '17', head, visible, body: '' }).refuse,
  ).toContain('no screens');
});

test('each screen needs both widths for the same appearance, head and evidence revision', () => {
  const pr = { number: '17', head, visible: ['apps/market-web/src/main.ts'] };
  for (const body of [
    shown.replace(desktop, image),
    shown.replace(desktop, desktop.replace('home-desktop', 'other-desktop')),
    shown.replace(desktop, desktop.replace('desktop-light', 'desktop-dark')),
    shown.replace(desktop, desktop.replace(evidence, head)),
    shown.replace(desktop, desktop.replace(head.slice(0, 12), 'bbbbbbbbbbbb')),
    shown.replace(desktop, desktop.replace('/notes/', '/other/')),
    `${shown}\n${image.replace('home-mobile', 'detail-mobile')}`,
  ]) {
    expect(ScreensGate.answered(body)).toBe(false);
    expect(ScreensGate.screensDecision('enforce', { ...pr, body }).refuse).toContain('desktop');
    expect(ScreensGate.screensDecision('observe', { ...pr, body }).notice).toContain('desktop');
  }
  expect(ScreensGate.answered(`${shown}\n${image.replace(evidence, head)}`)).toBe(true);
});

test('the section reads its head, its images and a none line', () => {
  expect(ScreensGate.readScreens(`## Intent\n\nA change.\n\n${shown}\n\n## Risk\n\nLow.`)).toEqual({
    head,
    images: 2,
  });
  expect(ScreensGate.readScreens('## Screens\n\nScreens: none (the copy is unchanged)\n')).toEqual({
    images: 0,
    none: 'the copy is unchanged',
  });
  // A none line with no reason, or an image that is no raw file of a repository, counts for nothing.
  expect(
    ScreensGate.readScreens('## Screens\n\nScreens: none ()\n![x](https://example.com/x.png)'),
  ).toEqual({
    images: 0,
  });
  // Lines outside the section do not count.
  expect(ScreensGate.readScreens(`## Intent\n\n${image}\nScreens: none (outside)`)).toEqual({
    images: 0,
  });
  expect(ScreensGate.answered(shown)).toBe(true);
  expect(ScreensGate.answered('## Screens\n\n`bun run pr shots` fills this section.')).toBe(false);
});

test('the section replaces the old one in place, or goes at the end', () => {
  const body = '## Intent\n\nA change.\n\n## Screens\n\nOld.\n\n## Risk\n\nLow.\n';
  expect(ScreensGate.replaceScreens(body, `${shown}\n`)).toBe(
    `## Intent\n\nA change.\n\n${shown}\n\n## Risk\n\nLow.\n`,
  );
  expect(ScreensGate.replaceScreens('## Intent\r\n\r\nA change.\r\n', shown)).toBe(
    `## Intent\r\n\r\nA change.\r\n\r\n${shown.replaceAll('\n', '\r\n')}\r\n`,
  );
  expect(ScreensGate.screensBlock(`## Intent\n\n${shown}\n\n## Risk\n\nLow.`)).toBe(shown);
  expect(ScreensGate.screensBlock('## Intent\n\nA change.')).toBeUndefined();
});

test('the gate passes screens of the head or a reason, and names the fix otherwise', () => {
  const visible = ['features/notes/web/notes-screen.ts'];
  const pr = { number: '17', head, visible };
  expect(ScreensGate.screensDecision('enforce', { ...pr, body: shown })).toEqual({});
  expect(
    ScreensGate.screensDecision('enforce', { ...pr, body: 'Screens: none (x)', visible: [] }),
  ).toEqual({});
  expect(
    ScreensGate.screensDecision('enforce', {
      ...pr,
      body: '## Screens\n\nScreens: none (tests only)',
    }),
  ).toEqual({});
  expect(ScreensGate.screensDecision('off', { ...pr, body: '' })).toEqual({});
  expect(ScreensGate.screensDecision('enforce', { ...pr, body: '' }).refuse).toBe(
    '#17 changes files that a user can see (features/notes/web/notes-screen.ts), and its body has no screens. Run `bun run pr shots 17` on its branch, or write `Screens: none (<reason>)` in its ## Screens section for a change that a user cannot see.',
  );
  const later = { ...pr, head: 'c'.repeat(40), body: shown };
  expect(ScreensGate.screensDecision('enforce', later).refuse).toContain(
    'its screens show aaaaaaa, not the head ccccccc.',
  );
  const observed = ScreensGate.screensDecision('observe', { ...pr, body: '' });
  expect(observed.refuse).toBeUndefined();
  expect(observed.notice).toEndWith('The gate is in observe mode, so the merge goes on.');
  const many = ScreensGate.screensDecision('enforce', {
    ...pr,
    body: '',
    visible: ['a', 'b', 'c', 'd'],
  });
  expect(many.refuse).toContain('(a, b, c, …)');
});

/** The files that changed after the capture, read with the default screens settings. */
const since = (files: string[]) => ({ since: files, config: ScreensGate.defaultScreens });

test('screens of an earlier head pass when no file a user can see changed since, and name that head', () => {
  const visible = ['features/notes/web/notes-screen.ts'];
  const later = { number: '17', head: 'c'.repeat(40), body: shown, visible };
  // Docs, tests and component metadata changed after the capture.
  expect(
    ScreensGate.screensDecision(
      'enforce',
      later,
      since([
        'docs/a.md',
        'features/notes/web/notes-screen.test.ts',
        'packages/design-system/ui/card.meta.ts',
      ]),
    ),
  ).toEqual({ shows: head });
  // A screen changed after the capture, or the diff is not known: the screens are stale.
  expect(
    ScreensGate.screensDecision(
      'enforce',
      later,
      since(['docs/a.md', 'features/notes/web/notes-screen.ts']),
    ).refuse,
  ).toContain(
    'its screens show aaaaaaa, not the head ccccccc, and features/notes/web/notes-screen.ts changed since.',
  );
  expect(
    ScreensGate.screensDecision('enforce', later, {
      since: null,
      config: ScreensGate.defaultScreens,
    }).refuse,
  ).toContain('its screens show aaaaaaa, not the head ccccccc.');
  // A none line still needs no screens, and no images of the earlier head pass nothing.
  const noImages = { ...later, body: `## Screens\n\n${ScreensGate.marker(head, head)}\n` };
  expect(ScreensGate.screensDecision('enforce', noImages, since([])).refuse).toContain(
    'its screens show aaaaaaa',
  );
});
