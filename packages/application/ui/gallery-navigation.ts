import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** A panel row: a title, where it goes and a line about it. */
export type NavigationEntry = readonly [title: string, href: string, description: string];

export const navigationComponents: ReadonlyArray<NavigationEntry> = [
  [
    'Alert Dialog',
    '#alert-dialog',
    'A modal dialog that interrupts the user with important content and expects a response.',
  ],
  ['Hover Card', '#hover-card', 'For sighted users to preview content available behind a link.'],
  [
    'Progress',
    '#progress',
    'Displays an indicator showing the completion progress of a task, typically displayed as a progress bar.',
  ],
  ['Scroll-area', '#scroll-area', 'Visually or semantically separates content.'],
  [
    'Tabs',
    '#tabs',
    'A set of layered sections of content, known as tab panels, that are displayed one at a time.',
  ],
  [
    'Tooltip',
    '#tooltip',
    'A popup that displays information related to an element when the element receives keyboard focus or the mouse hovers over it.',
  ],
];

export const navigationIntro: ReadonlyArray<NavigationEntry> = [
  ['Introduction', '#docs', 'Re-usable components built using Radix UI and Tailwind CSS.'],
  ['Installation', '#docs/installation', 'How to install dependencies and structure your app.'],
  ['Typography', '#docs/primitives/typography', 'Styles for headings, paragraphs, lists...etc'],
];

export const navigationFeatured = {
  title: 'shadcn/ui',
  href: '#home',
  description: 'Beautifully designed components built with Radix UI and Tailwind CSS.',
} as const;

export const navigationGuides: ReadonlyArray<NavigationEntry> = [
  ['Quick start', '#quick-start', 'Install and render your first page.'],
  ['Concepts', '#concepts', 'The ideas behind the library.'],
];
export const navigationReference: ReadonlyArray<NavigationEntry> = [
  ['Components', '#components', 'Every part and its options.'],
  ['Hooks', '#hooks', 'State and effects, as functions.'],
];
export const navigationHardware: ReadonlyArray<NavigationEntry> = [
  ['Sensors', '#sensors', 'Small and cheap.'],
  ['Gateways', '#gateways', 'Bridge to the cloud.'],
];
export const navigationSoftware: ReadonlyArray<NavigationEntry> = [
  ['Dashboard', '#dashboard', 'See every device.'],
  ['Alerts', '#alerts', 'Know before they do.'],
];

/** The mega menu demo's three panels of three columns. */
export const megaMenuItems = [
  {
    id: 'products',
    label: 'Products',
    columns: [
      { title: 'Build', items: ['Components', 'Templates', 'Themes'] },
      { title: 'Ship', items: ['Hosting', 'Previews', 'Analytics'] },
      { title: 'Scale', items: ['Teams', 'Roles', 'Audit log'] },
    ],
  },
  {
    id: 'solutions',
    label: 'Solutions',
    columns: [
      { title: 'Industry', items: ['Retail', 'Finance', 'Health'] },
      { title: 'Use case', items: ['Dashboards', 'Onboarding', 'Billing'] },
      { title: 'Size', items: ['Startups', 'Enterprise'] },
    ],
  },
  {
    id: 'resources',
    label: 'Resources',
    columns: [
      { title: 'Learn', items: ['Docs', 'Guides', 'Courses'] },
      { title: 'Community', items: ['Forum', 'Events', 'Showcase'] },
      { title: 'Company', items: ['About', 'Careers', 'Contact'] },
    ],
  },
] as const;

/** The variants demo holds the value of its controlled menu. */
export const NavigationVariantsMessage = UiSchema.TaggedEnum({
  SetValue: { value: Schema.String },
});
export const navigationVariantsSpec = {
  name: 'GalleryNavigationVariants',
  model: Schema.Struct({ value: Schema.String }),
  message: NavigationVariantsMessage,
} as const;
const def = Component.define(navigationVariantsSpec);
export const navigationVariantsState = {
  init: () => ({ value: '' }),
  update: ($: Update<typeof def>, { value }: typeof NavigationVariantsMessage.Type) =>
    $.evolve({ value }),
};
export const controlledLabel = (value: string) => `value: ${value === '' ? 'none' : value}`;
