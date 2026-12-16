import * as GalleryTabs from '@repo/application/ui/gallery-tabs';
import { tabs as uiTabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  group: { display: 'flex', flexDirection: 'column', gap: 32 },
  account: { width: 400, maxWidth: '100%' },
  range: { width: '100%' },
  muted: { color: 'var(--fg-muted)', fontSize: 14, lineHeight: '20px' },
});
export function galleryTabs<M>(h: Html.H<M>) {
  return {
    tabs: () =>
      h.div.class(stylex.props(layout.group).className).children(
        ([GalleryTabs.accountTabs, GalleryTabs.rangeTabs] as const).map((tabs) => {
          const account = tabs === GalleryTabs.accountTabs;
          return uiTabs(h, {
            key: account ? 'account' : 'range',
            defaultValue: account ? 'account' : 'week',
            tabs,
            view: (p) =>
              p
                .root()
                .class(stylex.props(account && layout.account).className)
                .children(
                  p
                    .list()
                    .class(stylex.props(!account && layout.range).className)
                    .children(tabs.map((t) => p.trigger(t.value).children(t.label))),
                  tabs.map((t) =>
                    p
                      .content(t.value)
                      ?.class(stylex.props(!account && layout.muted).className)
                      .children(t.content),
                  ),
                ),
          });
        }),
      ),
  };
}
