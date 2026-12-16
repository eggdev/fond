# Fast first load

Ship less code, in more pieces, in one parallel batch. The first visit loads
only what paints the first screen. The second visit loads nothing from the
network.

## Rules

- Build for current browsers only. Ship no legacy syntax and no polyfills.
- Split code by route. Put each dependency in its own chunk, so a version bump
  changes one cached file and keeps the others.
- Declare each chunk that the first screen needs in the HTML `<head>` with
  `modulepreload`. The browser fetches them in parallel, with no import
  waterfall. Each preload uses the same `crossorigin` value as the entry
  script, so the browser reuses the fetch.
- Never preload the sync transport chunk on a cold visit. It loads after
  the first paint. Effect UI itself belongs in the initial renderer bundle.
- After the first load, a service worker precaches every file of the build:
  the page, each chunk and each style sheet. A warm visit reads each of them
  from the cache, the sync chunk too. A navigation gets the cached page of its
  path, such as `/notes.html` for `/notes`, or the home page.
- On a warm visit, the service worker controls the page. The boot script then
  adds a `modulepreload` for each sync chunk, from the cache. The build step
  writes the sync chunk names into the boot script of each page.
- Inline the CSS that paints the app shell. The inline boot script sets the
  `dark` class from the stored color scheme, or from the system scheme, before
  the first paint. This boot script in the static document is the one place
  outside `packages/sync` that reads device storage.
  See [single-page app](./single-page-app.md#rules).
- The boot script marks the app start with `performance.mark('appStart')`, as
  its first line. The composition root, `apps/web/lib/start.ts`, loads the
  object pool before the first paint and starts sync after it.
- Use one variable font file for each family. Preload it with
  `crossorigin="anonymous"` and declare it with `font-display: swap`.
- [Client performance](../contributing/architecture/client-performance.md)
  names what measures each budget. `check-bundle` enforces the module count of
  the first screen, and bars the obsolete React/One stack from it, in CI. Each project adds the
  trace and lab-run checks at kickoff.

## Example

The `<head>` paints the shell and starts every critical fetch at once:

```html
<style>
  :root {
    --bg: #fcfcfd;
    --sidebar-width: 244px;
  }
  html {
    background: var(--bg);
  }
</style>
<script>
  performance.mark('appStart');
  const syncChunks = ['/assets/transport-C9dwMqnR.js']; // the build writes the list
  if (navigator.serviceWorker?.controller) {
    for (const href of syncChunks) {
      const link = document.createElement('link');
      link.rel = 'modulepreload';
      link.href = href;
      document.head.append(link);
    }
  }
  const shell = JSON.parse(localStorage.getItem('shell') ?? '{}');
  if (shell.dark) document.documentElement.classList.add('dark');
  if (shell.sidebarWidth)
    document.documentElement.style.setProperty('--sidebar-width', `${shell.sidebarWidth}px`);
</script>
<link rel="preload" href="/fonts/sans.woff2" as="font" type="font/woff2" crossorigin="anonymous" />
<script type="module" crossorigin src="/assets/entry.js"></script>
<link rel="modulepreload" crossorigin href="/assets/effect-ui.js" />
<link rel="modulepreload" crossorigin href="/assets/router.js" />
```

## Related

- [Single-page app](./single-page-app.md)
- [Local first](./local-first.md)
- [Fix the root bottleneck](./fix-the-root-bottleneck.md)
