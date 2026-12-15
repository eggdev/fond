import { icon } from '@repo/design-system/ui/native/icon';
import { tabs } from '@repo/design-system/ui/native/tabs';
import { tabsSubtle } from '@repo/design-system/ui/native/tabs-subtle';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Activity, Settings, Users } from 'lucide';

const members = [
  { value: 'overview', label: 'Overview', icon: Activity },
  { value: 'members', label: 'Members', icon: Users },
  { value: 'settings', label: 'Settings', icon: Settings },
] as const;
const subtlePanels = {
  overview: 'Overview of recent activity across the workspace.',
  members: 'Everyone with access to this workspace, and their roles.',
  settings: 'Rename the workspace, manage billing and notifications.',
};
const underlinePanels = [
  { value: 'overview', label: 'Overview', content: 'Overview content here.' },
  { value: 'analytics', label: 'Analytics', content: 'Analytics data here.' },
  { value: 'reports', label: 'Reports', content: 'Reports content here.' },
] as const;

export function galleryTabsVariants<M>(h: ThemedH<M>) {
  const t = h.reads.theme;
  const panel = { color: t.fgMuted, fontSize: 14, lineHeight: 20 };
  return {
    'tabs-subtle': () =>
      tabsSubtle(h, {
        key: 'demo',
        defaultValue: 'overview',
        tabs: members.map((tab) => tab.value),
        view: (p) =>
          p
            .root()
            .style({ width: 320, maxWidth: '100%' })
            .children(
              p.list().children(
                members.map((tab) =>
                  p
                    .trigger(tab.value, {
                      icon: icon(h, {
                        icon: tab.icon,
                        size: 14,
                        color: p.value === tab.value ? t.fg : t.fgMuted,
                      }),
                    })
                    .children(tab.label),
                ),
              ),
              members.map((tab) =>
                p
                  .content(tab.value)
                  ?.children(h.text.style(panel).children(subtlePanels[tab.value])),
              ),
            ),
      }),
    'tabs-underline': () =>
      h.view
        .style({
          width: 344,
          maxWidth: '100%',
          paddingHorizontal: 16,
          paddingVertical: 24,
          backgroundColor: t.surface,
        })
        .children(
          tabs(h, {
            key: 'underline',
            variant: 'underline',
            defaultValue: 'overview',
            tabs: underlinePanels.map((tab) => tab.value),
            view: (p) =>
              p
                .root()
                .style({ gap: 8 })
                .children(
                  p
                    .list()
                    .children(
                      underlinePanels.map((tab) => p.trigger(tab.value).children(tab.label)),
                    ),
                  underlinePanels.map((tab) =>
                    p.content(tab.value)?.children(h.text.style(panel).children(tab.content)),
                  ),
                ),
          }),
        ),
  };
}
