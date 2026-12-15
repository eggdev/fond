import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const resizableMeta = {
  component: 'resizablePanelGroup',
  whenNotToUse: [],
  aliases: ['split view', 'panes', 'splitter'],
  example:
    "resizablePanelGroup(h, { key: 'main', direction: 'horizontal', view: (g) => [g.panel({ defaultSize: 50 }).children(label('One')), g.handle({ withHandle: true }), g.panel({ defaultSize: 50 }).children(label('Two'))] })",
} satisfies ComponentMeta;
