import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sidebarNavMeta = {
  component: 'sidebarNav',
  whenNotToUse: [],
  aliases: ['side navigation', 'app navigation'],
  example:
    "sidebarNav(h, { workspace: { name: 'Creamery Ops', detail: 'Production workspace' }, sections, active: model.active, onNavigate: (key) => Message.Went({ key }), action: { label: 'New task', onPress: Message.AddedTask() } })",
} satisfies ComponentMeta;
