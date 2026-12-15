import type { AiEffort } from '@repo/design-system/ui/block-ai-options';
import type { PickerModel } from '@repo/design-system/ui/block-model-picker-options';

/** Sample models and efforts, for the gallery, the tests and the journeys. Prices are samples, not quotes. */
export const AI_MODELS: ReadonlyArray<PickerModel> = [
  {
    id: 'juniper-3',
    name: 'Juniper 3',
    maker: 'Kestrel',
    blurb: 'Careful with long clinic records and policy questions.',
    contextTokens: 400_000,
    inputPrice: 3,
    outputPrice: 15,
  },
  {
    id: 'larch-flash',
    name: 'Larch Flash',
    maker: 'Brightwater',
    blurb: 'Fast replies for front desk questions.',
    contextTokens: 200_000,
    inputPrice: 0.4,
    outputPrice: 1.6,
  },
  {
    id: 'moss-2',
    name: 'Moss 2',
    maker: 'Tamarind',
    blurb: 'Strong at tables, sums and booking data.',
    contextTokens: 256_000,
    inputPrice: 2,
    outputPrice: 10,
  },
  {
    id: 'juniper-3-mini',
    name: 'Juniper 3 Mini',
    maker: 'Kestrel',
    blurb: 'A lighter Juniper for short drafts.',
    contextTokens: 128_000,
    inputPrice: 0.8,
    outputPrice: 3.2,
  },
  {
    id: 'larch-pro',
    name: 'Larch Pro',
    maker: 'Brightwater',
    blurb: 'Writes warm patient letters.',
    contextTokens: 300_000,
    inputPrice: 2.5,
    outputPrice: 12,
  },
  {
    id: 'moss-2-lite',
    name: 'Moss 2 Lite',
    maker: 'Tamarind',
    blurb: 'Cheap batch work, such as tagging notes.',
    contextTokens: 64_000,
    inputPrice: 0.15,
    outputPrice: 0.6,
  },
];

export const AI_EFFORTS: ReadonlyArray<AiEffort> = [
  { id: 'low', label: 'Low', note: 'Fastest' },
  { id: 'medium', label: 'Medium', note: 'Balanced' },
  { id: 'high', label: 'High', note: 'Thorough' },
];
