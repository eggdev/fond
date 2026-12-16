import type { CopyButtonOptions } from '@repo/design-system/ui/clipboard-options';
import { NativeCopyControl } from '@repo/design-system/ui/native/internal/clipboard';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const copyButton = <M>(h: ThemedH<M>, options: CopyButtonOptions<M>) =>
  NativeCopyControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      timeout: options.timeout ?? 2000,
      disabled: options.disabled ?? false,
      label: options.label ?? 'Copy to clipboard',
      copyLabel: options.label ?? 'Copy to clipboard',
      copiedLabel: options.labels?.copied ?? 'Copied',
      failedLabel: options.labels?.failed ?? 'Copy failed',
      mode: 'button',
      id: '',
      writeText: options.writeText,
      ...(options.className === undefined ? {} : { className: options.className }),
      attrs: options.attrs ?? {},
    },
    onEmit: { Clicked: () => options.onClick?.() },
  });
