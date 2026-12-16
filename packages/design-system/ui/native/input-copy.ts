import type { InputCopyOptions } from '@repo/design-system/ui/clipboard-options';
import { NativeCopyControl } from '@repo/design-system/ui/native/internal/clipboard';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const inputCopy = <M>(h: ThemedH<M>, options: InputCopyOptions) =>
  NativeCopyControl(h, {
    key: options.key,
    props: {
      value: options.value,
      timeout: options.copiedTimeoutMs ?? 1800,
      disabled: options.disabled ?? false,
      label: options.label,
      copyLabel: options.labels?.copy ?? 'Copy to clipboard',
      copiedLabel: options.labels?.copied ?? 'Copied',
      mode: 'input',
      id: options.id ?? `input-copy-${options.key}`,
      writeText: options.writeText,
      attrs: options.attrs ?? {},
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
