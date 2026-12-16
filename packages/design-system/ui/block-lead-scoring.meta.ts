import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockLeadScoringMeta = {
  component: 'blockLeadScoring',
  whenNotToUse: [],
  aliases: ['lead scoring', 'inbound leads', 'sales qualification', 'lead ranking'],
  example:
    "blockLeadScoring(h, { key: 'lead-scoring', title: 'Inbound leads', leads: model.leads, factors: ['Clinic fit', 'Buying intent', 'Engagement', 'Timing'], now: model.now, destination: 'Pipeway', sentNote: 'Deal created in the New leads stage', sentIds: model.sentIds, pendingSendIds: model.sending, rescoring: model.rescoring, empty: { title: 'No new leads' }, onRescore: () => Message.Rescore(), onStopRescore: () => Message.StopRescore(), onSend: (id) => Message.Send({ id }) })",
} satisfies ComponentMeta;
