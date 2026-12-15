import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockSemanticZoomMeta = {
  component: 'blockSemanticZoom',
  whenNotToUse: [
    {
      when: 'A flat list of tasks, or a reader who needs to edit them.',
      why: 'The map is for seeing work at every scale; it reads tasks, it does not manage them.',
      instead: 'A task table or a board with the same tasks.',
    },
  ],
  aliases: ['zoomable map', 'work map', 'org at every scale', 'treemap zoom'],
  example:
    "blockSemanticZoom(h, { key: 'semantic-zoom', title: 'Fernhill at every scale', rootName: 'Fernhill', teams: workTeams, people: workPeople, empty: { title: 'No work on the map yet' } })",
} satisfies ComponentMeta;
