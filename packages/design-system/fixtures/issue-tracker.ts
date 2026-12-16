import type { Issue } from '@repo/design-system/ui/block-issue-tracker-options';

/** Sample issues of one cycle: invented work. */
export const sampleIssues: ReadonlyArray<Issue> = [
  {
    id: 'ENG-142',
    title: 'Implement OAuth2 flow',
    status: 'In progress',
    priority: 'urgent',
    assignee: { name: 'Maya Chen', initials: 'MC' },
  },
  {
    id: 'ENG-141',
    title: 'Fix sidebar scroll on mobile',
    status: 'In review',
    priority: 'high',
    assignee: { name: 'Jonas Berg', initials: 'JB' },
  },
  {
    id: 'ENG-139',
    title: 'Add dark mode to the email templates so they read well in every mail app',
    status: 'Todo',
    priority: 'medium',
    assignee: { name: 'Ana Ruiz', initials: 'AR' },
  },
  { id: 'ENG-137', title: 'Refactor auth middleware', status: 'Todo', priority: 'low' },
  {
    id: 'ENG-134',
    title: 'Update the token export script',
    status: 'Done',
    done: true,
    priority: 'low',
    assignee: { name: 'Tom Okafor', initials: 'TO' },
  },
];
