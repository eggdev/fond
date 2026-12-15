import * as BlockColors from '@repo/design-system/ui/block-colors';

export const PROFILE_SITE = 'fernhill.clinic/amara';

export const PROFILE_FIELDS = [
  { id: 'name', label: 'Name' },
  { id: 'role', label: 'Role' },
  { id: 'bio', label: 'Bio' },
  { id: 'place', label: 'Where you work' },
  { id: 'site', label: 'Website' },
] as const;

export const INITIAL_PROFILE: Readonly<globalThis.Record<string, string>> = {
  name: 'Amara Okafor',
  role: 'Clinic lead and physiotherapist',
  bio: 'Twelve years of knee and hip rehab. I run the Monday case review and look after new graduates in their first year at Harbour Street.',
  place: 'Harbour Street, Bristol',
  site: PROFILE_SITE,
};

export const PROFILE_STATS = [
  { id: 'visits', label: 'Visits this year', value: 1284, text: '1,284' },
  { id: 'patients', label: 'Patients', value: 312, text: '312' },
  { id: 'years', label: 'Years at Fernhill', value: 5, text: '5' },
] as const;

export const PROFILE_ACTIVITY = [
  {
    color: BlockColors.hueColors.sky.fill,
    text: 'Signed off the new knee rehab plan for Mill Lane and Harbour Street.',
    when: 'Today, 09:12',
  },
  {
    color: BlockColors.hueColors.green.fill,
    text: 'Led the Monday case review: four patients, two plans changed.',
    when: 'Yesterday',
  },
  {
    color: BlockColors.hueColors.orange.fill,
    text: 'Opened two Saturday morning slots for post-surgery checks.',
    when: 'Nov 6',
  },
  {
    color: BlockColors.hueColors.violet.fill,
    text: 'Welcomed Luca Bianchi to the evening clinic.',
    when: 'Nov 3',
  },
] as const;

export const PROFILE_PROJECTS = [
  {
    id: 'knee',
    color: BlockColors.hueColors.sky.fill,
    title: 'Knee rehab protocol',
    stars: 18,
    text: 'Six-week plan after a knee replacement, shared across three clinics.',
  },
  {
    id: 'saturday',
    color: BlockColors.hueColors.green.fill,
    title: 'Saturday clinic pilot',
    stars: 11,
    text: 'Two extra mornings a month for patients who work weekdays.',
  },
  {
    id: 'mentoring',
    color: BlockColors.hueColors.orange.fill,
    title: 'Graduate mentoring',
    stars: 7,
    text: 'A first-year plan for newly qualified physiotherapists.',
  },
  {
    id: 'triage',
    color: BlockColors.hueColors.violet.fill,
    title: 'Waiting list triage',
    stars: 23,
    text: 'Sorting referrals by urgency before the first visit.',
  },
] as const;
