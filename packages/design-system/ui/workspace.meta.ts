import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const workspaceMeta = {
  component: 'workspace',
  whenNotToUse: [
    {
      when: 'A stand-alone sign-in form',
      why: 'Workspace navigation would interrupt sign in.',
      instead: 'screen',
    },
  ],
  aliases: ['navigation rail', 'floating tabs', 'workspace shell'],
  example:
    "workspace(h, { name: 'Harbor', destinations: [{ label: 'Crossings', active: true, onPress: Message.OpenedCrossings() }], content: crossings(h) })",
} satisfies ComponentMeta;

export const collectionMeta = {
  component: 'collection',
  whenNotToUse: [],
  aliases: ['searchable list', 'collection header'],
  example:
    "collection(h, { title: 'Crossings', count: items.length, action: newCrossing(h), children: crossingsList(h) })",
} satisfies ComponentMeta;

export const rowMeta = {
  component: 'row',
  whenNotToUse: [],
  aliases: ['list row', 'record with metadata'],
  example:
    'row(h, { title: item.destination, updated: item.time, onOpen: Message.Opened({ id: item.id }) })',
} satisfies ComponentMeta;

export const detailMeta = {
  component: 'detail',
  whenNotToUse: [],
  aliases: ['detail sheet', 'reader', 'editor'],
  example:
    "detail(h, { title: 'Crossing', onClose: Message.Closed(), actions: edit(h), children: schedule(h), aside: details(h) })",
} satisfies ComponentMeta;
