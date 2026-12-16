import type { Tree } from '@nx/devkit';

/** Replace only the temporary Home that kickoff wrote. A second feature leaves the first in place. */
export function registerHome(
  tree: Tree,
  appFile: string,
  platform: 'web' | 'native',
  wired: string,
  call: string,
  heading: string,
) {
  const placeholder = /Home: \(\) => [^\n]*, \/\/ kickoffHome/u;
  if (!placeholder.test(wired)) {
    return wired;
  }
  const home = wired.replace(placeholder, call.replace(/^[\w$]+:/u, 'Home:'));
  if (platform === 'web') {
    // The landing URL and the first destination open the same screen.
    return home
      .replace('Home as HomeIcon, ', '')
      .replace(
        /\{\s*label: 'Home',\s*href: AppRoute\.Home\.href\(\),\s*icon: HomeIcon,\s*active: path === AppRoute\.Home\.href\(\),\s*\},\s*/u,
        '',
      )
      .replace(
        'const path = AppRoute.printPath(route);',
        "const path = route._tag === 'Home' ? destinations[0]?.href : AppRoute.printPath(route);",
      );
  }
  const test = appFile.replace(/app\.ts$/u, 'app.test.ts');
  const source = tree.read(test, 'utf-8');
  if (source !== null) {
    tree.write(test, source.replace("Locator.text('Home',", `Locator.text('${heading}',`));
  }
  return home.replace(
    /\/\*\* The home screen until the first feature takes it over\. \*\/\s*const KickoffHome = [\s\S]*?\n\}\);\s*/u,
    '',
  );
}
