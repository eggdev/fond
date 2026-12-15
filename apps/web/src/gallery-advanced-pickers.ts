import { space } from '@repo/design-system/ui/tokens.stylex';
import { advancedModelSelector } from '@repo/design-system/ui/web/advanced-model-selector';
import { gooeyDropdown } from '@repo/design-system/ui/web/gooey-dropdown';
import { wheelPicker } from '@repo/design-system/ui/web/wheel-picker';
import { numberOptions } from '@repo/design-system/ui/wheel-picker-options';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  frame: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 140)',
    paddingBlock: space[6],
  },
  narrow: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 96)',
    paddingBlock: space[6],
  },
});

export function galleryAdvancedPickers<M>(h: Html.H<M>) {
  return {
    'advanced-model-selector': () =>
      h.div.class(stylex.props(layout.frame).className).children(
        advancedModelSelector(h, {
          key: 'gallery-advanced-model-selector',
          defaultPrompt: 'Compare two onboarding directions',
        }),
      ),
    'gooey-dropdown': () =>
      h.div
        .class(stylex.props(layout.narrow).className)
        .children(gooeyDropdown(h, { key: 'gallery-gooey-dropdown', label: 'Pass' })),
    'wheel-picker': () =>
      h.div.class(stylex.props(layout.narrow).className).children(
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
