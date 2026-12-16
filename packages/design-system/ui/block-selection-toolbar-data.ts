import * as BlockColors from '@repo/design-system/ui/block-colors';

export type WaitingRequest = {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  readonly urgent: boolean;
  readonly days: number;
};

export const REQUESTS: ReadonlyArray<WaitingRequest> = [
  {
    id: 'r1',
    name: 'Amara Okafor',
    detail: 'Physiotherapy follow-up with Dr Lena Brandt, Harbour Street',
    urgent: true,
    days: 9,
  },
  {
    id: 'r2',
    name: 'Tomasz Wiśniewski',
    detail: 'Hearing test with Priya Raman, Mill Lane',
    urgent: false,
    days: 6,
  },
  {
    id: 'r3',
    name: 'Hana Sato',
    detail: 'Child vaccination with Dr Owen Price, Northgate',
    urgent: true,
    days: 5,
  },
  {
    id: 'r4',
    name: 'Diego Alvarez',
    detail: 'Dental check with Dr Mia Laurent, The Quay',
    urgent: false,
    days: 4,
  },
  {
    id: 'r5',
    name: 'Freya Lindqvist',
    detail: 'Blood test with Nurse Sam Cole, Harbour Street',
    urgent: false,
    days: 3,
  },
  {
    id: 'r6',
    name: 'Kwame Mensah',
    detail: 'Knee review with Dr Lena Brandt, Orchard Road',
    urgent: false,
    days: 3,
  },
  {
    id: 'r7',
    name: 'Isla Mackenzie',
    detail: 'Skin check with Dr Ravi Shah, Mill Lane',
    urgent: true,
    days: 2,
  },
  {
    id: 'r8',
    name: 'Yusuf Demir',
    detail: 'Eye test with Priya Raman, Northgate',
    urgent: false,
    days: 1,
  },
];

export const URGENT_CHIP = {
  bg: BlockColors.withAlpha(BlockColors.hueColors.orange.fill, 0.15),
  fg: BlockColors.hueColors.orange.ink,
} as const;

export const requestOrder = (id: string): number => REQUESTS.findIndex((r) => r.id === id);

export const requestCountText = (n: number): string => `${n} ${n === 1 ? 'request' : 'requests'}`;
