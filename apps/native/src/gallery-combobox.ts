import * as Native from '@effect/ui-native/Native';
import { combobox } from '@repo/design-system/ui/native/combobox';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';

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
const Demo = Native.component({
  name: 'ComboboxGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.style({ height: 360, gap: 32 }).children(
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
export function galleryCombobox<M>(h: ThemedH<M>) {
  return { combobox: () => Demo(h, { key: 'gallery-combobox' }) };
}
