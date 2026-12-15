import type { CodeTabsOptions } from '@repo/design-system/ui/code-tabs-options';
import { codeTabs as codeTabsStyles } from '@repo/design-system/ui/styles/code-tabs';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { tabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Tabs of code listings: ArrowLeft, ArrowRight, Home and End move between them, and a button copies the open one. */
export const codeTabs = <M>(h: Html.H<M>, options: CodeTabsOptions<M>) => {
  const last = Math.max(0, options.tabs.length - 1);
  const first = Math.max(0, Math.min(last, options.defaultTab ?? 0));
  return tabs(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    variant: 'underline',
    tabs: options.tabs.map((_, index) => String(index)),
    defaultValue: String(first),
    view: (p) =>
      p
        .root({
          className: [stylex.props(codeTabsStyles.root).className, options.className]
            .filter(Boolean)
            .join(' '),
        })
        .children(
          h.div.class(stylex.props(codeTabsStyles.header).className).children(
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
              ?.class(stylex.props(codeTabsStyles.panel).className)
              .children(h.pre.children(h.code.children(tab.code))),
          ),
        ),
  });
};
