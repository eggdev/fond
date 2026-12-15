import * as GalleryTabs from '@repo/application/ui/gallery-tabs';
import { tabs as uiTabs } from '@repo/design-system/ui/native/tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryTabs<M>(h: ThemedH<M>) {
  return {
    tabs: () =>
      h.view.style({ gap: 32 }).children(
        ([GalleryTabs.accountTabs, GalleryTabs.rangeTabs] as const).map((tabs) => {
          const account = tabs === GalleryTabs.accountTabs;
          return uiTabs(h, {
            key: account ? 'account' : 'range',
            defaultValue: account ? 'account' : 'week',
            tabs,
            view: (p) =>
              p
                .root()
                .style(account ? { width: 400, maxWidth: '100%' } : {})
                .children(
                  p
                    .list()
                    .style(account ? {} : { width: '100%' })
                    .children(tabs.map((t) => p.trigger(t.value).children(t.label))),
                  tabs.map((t) =>
                    p
                      .content(t.value)
                      ?.children(
                        h.text
                          .style(
                            account
                              ? { color: h.reads.theme.fg }
                              : { color: h.reads.theme.fgMuted, fontSize: 14, lineHeight: 20 },
                          )
                          .children(t.content),
                      ),
                  ),
                ),
          });
        }),
      ),
  };
}
