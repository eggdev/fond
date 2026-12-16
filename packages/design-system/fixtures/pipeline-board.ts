import type { PipelineCard, PipelineStage } from '@repo/design-system/ui/pipeline-board-options';

/** Sample stages and cards: invented leads with reserved example phone numbers. */
export const samplePipelineStages: ReadonlyArray<PipelineStage> = [
  { id: 'new', label: 'To call' },
  { id: 'called', label: 'Called' },
  { id: 'qualified', label: 'Qualified' },
];

export const samplePipelineCards: ReadonlyArray<PipelineCard> = [
  {
    id: 'c1',
    stage: 'new',
    name: 'Maren Voss',
    detail: '+1 555 0101',
    age: '2d',
    note: 'Asked about evening sessions',
  },
  { id: 'c2', stage: 'new', name: 'Tobias Kern', detail: '+1 555 0102', age: '4d' },
  {
    id: 'c3',
    stage: 'new',
    name: 'Priya Anand',
    detail: '+1 555 0103',
    age: '9d',
    note: 'Walk-in, left a number',
  },
  {
    id: 'c4',
    stage: 'called',
    name: 'Jonas Falk',
    detail: '+1 555 0104',
    age: '1d',
    note: 'Wants a team plan',
  },
  { id: 'c5', stage: 'called', name: 'Amelie Roth', detail: '+1 555 0105', age: '3d' },
  {
    id: 'c6',
    stage: 'qualified',
    name: 'Diego Marin',
    detail: '+1 555 0106',
    age: '1d',
    note: 'Trial booked for Friday',
  },
  { id: 'c7', stage: 'qualified', name: 'Sofia Lind', detail: '+1 555 0107', age: '6d' },
];

/** A lead with long, unbroken text, to show how cards wrap. */
export const samplePipelineLongCards: ReadonlyArray<PipelineCard> = [
  {
    id: 'long-1',
    stage: 'new',
    name: 'Bartholomew Featherstonehaugh-Montgomery',
    detail: 'Northwind Logistics and Cold Chain Holdings International',
    age: '12d',
    note: 'Asked whether the evening sessions can move to the warehouse district location on Thursdays',
  },
];
