import { icon } from '@repo/design-system/ui/web/icon';
import { tabs } from '@repo/design-system/ui/web/tabs';
import { tabsSubtle } from '@repo/design-system/ui/web/tabs-subtle';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Activity, Settings, Users } from 'lucide';

const layout = stylex.create({
  subtle: { width: 320 },
  panel: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  stage: {
    display: 'flex',
    width: 344,
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: 16,
    paddingBlock: 24,
    backgroundColor: 'var(--surface)',
    color: 'var(--fg)',
  },
  underline: { display: 'flex', width: '100%', flexDirection: 'column', gap: 8 },
});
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

export function galleryTabsVariants<M>(h: Html.H<M>) {
  return {
    'tabs-subtle': () =>
      tabsSubtle(h, {
        key: 'demo',
        defaultValue: 'overview',
        tabs: members.map((t) => t.value),
        view: (p) =>
          p.root({ className: stylex.props(layout.subtle).className }).children(
            p
              .list()
              .children(
                members.map((t) =>
                  p
                    .trigger(t.value, { icon: icon(h, { icon: t.icon, size: 14 }) })
                    .children(t.label),
                ),
              ),
            members.map((t) =>
              p
                .content(t.value, { className: stylex.props(layout.panel).className })
                ?.children(subtlePanels[t.value]),
            ),
          ),
      }),
    'tabs-underline': () =>
      h.div.class(stylex.props(layout.stage).className).children(
        tabs(h, {
          key: 'underline',
          variant: 'underline',
          defaultValue: 'overview',
          tabs: underlinePanels.map((t) => t.value),
          view: (p) =>
            p.root({ className: stylex.props(layout.underline).className }).children(
              p.list().children(underlinePanels.map((t) => p.trigger(t.value).children(t.label))),
              underlinePanels.map((t) =>
                p
                  .content(t.value, { className: stylex.props(layout.panel).className })
                  ?.children(t.content),
              ),
            ),
        }),
      ),
  };
}
