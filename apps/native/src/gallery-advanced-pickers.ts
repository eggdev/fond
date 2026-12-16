import { advancedModelSelector } from '@repo/design-system/ui/native/advanced-model-selector';
import { gooeyDropdown } from '@repo/design-system/ui/native/gooey-dropdown';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { wheelPicker } from '@repo/design-system/ui/native/wheel-picker';
import { numberOptions } from '@repo/design-system/ui/wheel-picker-options';

export function galleryAdvancedPickers<M>(h: ThemedH<M>) {
  return {
    'advanced-model-selector': () =>
      h.view.style({ width: '100%', paddingVertical: 16 }).children(
        advancedModelSelector(h, {
          key: 'gallery-advanced-model-selector',
          defaultPrompt: 'Compare two onboarding directions',
        }),
      ),
    'gooey-dropdown': () =>
      h.view
        .style({ width: '100%', paddingVertical: 16 })
        .children(gooeyDropdown(h, { key: 'gallery-gooey-dropdown', label: 'Pass' })),
    'wheel-picker': () =>
      h.view.style({ width: '100%', paddingVertical: 16 }).children(
        wheelPicker(h, {
          key: 'gallery-wheel-picker',
          label: 'Alarm time',
          columns: [
            {
              id: 'hour',
              label: 'Hour',
              options: numberOptions(1, 12),
              infinite: true,
              defaultValue: '09',
            },
            {
              id: 'minute',
              label: 'Minute',
              options: numberOptions(0, 59),
              infinite: true,
              defaultValue: '30',
            },
            {
              id: 'period',
              label: 'AM or PM',
              options: [
                { value: 'AM', label: 'AM' },
                { value: 'PM', label: 'PM' },
              ],
            },
          ],
        }),
      ),
  };
}
