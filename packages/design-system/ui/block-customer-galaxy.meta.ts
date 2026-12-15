import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockCustomerGalaxyMeta = {
  component: 'blockCustomerGalaxy',
  whenNotToUse: [
    {
      when: 'A few dozen accounts, or a reader who needs each account by name.',
      why: 'The galaxy is for the shape of a whole book at once; small lists read better as a table.',
      instead: 'A table of accounts, or blockAccountHealth for one account.',
    },
  ],
  aliases: ['account map', 'customer clusters', 'book of business', 'dot cloud'],
  example:
    "blockCustomerGalaxy(h, { key: 'customer-galaxy', title: 'Every account at a glance', accounts: galaxyAccounts, groupings: galaxyGroupings, currency: 'USD', empty: { title: 'No accounts yet' } })",
} satisfies ComponentMeta;
