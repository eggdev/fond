import { combobox } from '@repo/design-system/ui/web/combobox';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { selectGallery as layout } from '@/src/gallery-select-layout';

const frameworkCopy = {
  label: 'Framework',
  placeholder: 'Select framework...',
  searchPlaceholder: 'Search framework...',
  emptyText: 'No framework found.',
};
const frameworks = [
  { value: 'next.js', label: 'Next.js' },
  { value: 'sveltekit', label: 'SvelteKit' },
  { value: 'nuxt.js', label: 'Nuxt.js' },
  { value: 'remix', label: 'Remix' },
  { value: 'astro', label: 'Astro' },
];
const Demo = Html.component({
  name: 'ComboboxGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.class(stylex.props(layout.combo).className).children(
      combobox(h, { key: 'first', ...frameworkCopy, options: frameworks }),
      combobox(h, {
        key: 'starter',
        ...frameworkCopy,
        label: 'Starter framework',
        error: 'Choose a framework to create the project.',
        options: frameworks,
      }),
      combobox(h, {
        key: 'team',
        ...frameworkCopy,
        label: 'Team framework',
        defaultValue: 'next.js',
        disabled: true,
        options: frameworks,
      }),
    ),
});
export function galleryCombobox<M>(h: Html.H<M>) {
  return { combobox: () => Demo(h, { key: 'gallery-combobox' }) };
}
