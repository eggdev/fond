import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

/**
 * The native app root wraps its screens in one `NativeThemeProvider`, which
 * shares the palette of the device's appearance. `header` insets the top bar
 * past the status bar and fills that inset with the page background.
 */
export const nativeThemeProviderMeta = {
  component: 'NativeThemeProvider',
  whenNotToUse: [],
  example: 'NativeThemeProvider(h, { view: () => h.view.style({ flex: 1 }).children(content) })',
} satisfies ComponentMeta;

export const headerMeta = {
  component: 'header',
  whenNotToUse: [
    {
      when: 'Adding a title bar to an assistant conversation',
      why: 'the selected destination already identifies the conversation',
      instead: 'Respect the safe area and let the thread and composer use the height.',
    },
  ],
  aliases: ['top bar', 'status bar inset'],
  example:
    "header(h).children(button(h, { label: 'Back', variant: 'ghost', size: 'sm', onPress: ClickedBack() }))",
} satisfies ComponentMeta;
