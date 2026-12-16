import type { CodeTabsOptions } from '@repo/design-system/ui/code-tabs-options';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { codeTabs as codeTabsStyles } from '@repo/design-system/ui/native/styles/code-tabs';
import { tabs } from '@repo/design-system/ui/native/tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** Tabs of code listings, and a button that copies the open one. */
export const codeTabs = <M>(h: ThemedH<M>, options: CodeTabsOptions<M>) => {
  const s = codeTabsStyles(h.reads.theme);
  const last = Math.max(0, options.tabs.length - 1);
  const first = Math.max(0, Math.min(last, options.defaultTab ?? 0));
  return tabs(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    variant: 'underline',
    tabs: options.tabs.map((_, index) => String(index)),
    defaultValue: String(first),
    view: (p) =>
      p
        .root()
        .style(s.root.view)
        .children(
          h.view.style(s.header.view).children(
            p
              .list()
              .children(
                options.tabs.map((tab, index) => p.trigger(String(index)).children(tab.label)),
              ),
            copyButton(h, {
              key: `${options.key ?? 'code-tabs'}-copy`,
              value: options.tabs[Number(p.value)]?.code ?? '',
              label: options.copyLabel ?? 'Copy',
              ...(options.onCopy === undefined ? {} : { onClick: options.onCopy }),
              ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
            }),
          ),
          options.tabs.map((tab, index) =>
            p
              .content(String(index))
              ?.style(s.panel.view)
              .children(h.text.style(s.panel.text).children(tab.code)),
          ),
        ),
  });
};
