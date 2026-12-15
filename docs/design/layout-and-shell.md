# Layout, shell and surfaces

Source of truth: [app.ts](../../apps/web/src/app.ts), [sidebar-options.ts](../../packages/design-system/ui/sidebar-options.ts), [card.ts](../../packages/design-system/ui/web/card.ts), [section-header.ts](../../packages/design-system/ui/web/section-header.ts) and [screen.ts](../../packages/design-system/ui/web/screen.ts).

## The shell

Use the [shared interaction defaults](./interaction-defaults.md). The shell
owns navigation and one left-aligned title. Features supply the title and
contextual actions. Avoid a second title, brand strip or breadcrumb above
the content. The starter's account links are examples of routes.

- Desktop keeps the `240px` sidebar at `64rem` and wider. Keep the main canvas quiet, with a hairline at the sidebar edge.
- Phones use [bottom tabs](./mobile-navigation.md). Put Back before the title only inside a stack. Use Close at the root of a sheet. Keep relevant actions such as Share and More together on the trailing edge.
- An assistant conversation has no header. Name the conversation for assistive technology, let the thread scroll and keep the composer reachable. Follow new output only while the reader is at the end.
- Focused flows such as sign-in and onboarding can omit workspace navigation. Keep the task and its recovery visible.

Only `apps/web/src/app.ts` and `apps/native/src/app.ts` read the viewport width.
`repo-layout/no-viewport-reads` enforces it. A screen responds to its container with `@container` classes.

## Choose the surface

```text
Is it the frame of a whole screen?
 └── Yes -> Screen
Is it a title?
 ├── Screen -> supply the shared bar's title and trailing actions
 └── A section inside the screen -> SectionHeader
Is it a group needing its own boundary, such as a summary or settings block?
 └── Yes -> Card with CardHeader, CardContent, CardFooter
Is it rows of the same kind?
 └── Yes -> List, ItemList or DataTable (data-display.md)
Is it nothing to show?
 └── Yes -> EmptyState (feedback.md)
Is it a break between two sections of a screen?
 └── Yes -> Separator, or more gap
```

## Screen

A `<main>` capped at `56rem` (`--container-4xl`), centered, with `gap-6` between its children and `px-4 py-6` padding. It has no options.
Every routed screen starts with `screen(h)`.

```ts
// Correct: from features/notes/web/notes-screen.ts. A container query sets the two-column layout.
screen(h)
  .class('@container')
  .children(
    h.div
      .class('flex flex-col gap-6 @xl:flex-row-reverse @xl:items-start @xl:gap-8')
      .children(/* ... */),
  );

// Incorrect: a page frame by hand, with a width the theme does not define.
h.main.class('mx-auto max-w-5xl p-8').children(/* ... */);
```

## SectionHeader

An `h2` title with an optional `description` and one `action` on the right.
`size` is `sm` (`18px`), `md` (`20px`, the default) or `lg` (`24px`). Use `md`, and never `lg`.
Keep `sectionHeader` inside the screen. The [screen heading](./type-space-motion.md#typography) belongs to the shell.
Omit `description` unless a user would misunderstand the section without it.

```ts
// Correct: from apps/web/src/gallery-samples.ts, with an explicit variant.
sectionHeader(h, {
  title: 'Residents',
  size: 'md',
  action: button(h, { label: 'Add resident', variant: 'secondary', size: 'sm', onPress: press }),
});
```

## Card

Use `card` for a group a user reads as one thing. Use `list` for rows, and no surface for a single line.

- `size`: `default` or `sm`. `sm` pads `12px`. Pass `size: 'sm'` to `cardContent` too, because it does not inherit.
- `layout`: `stack` (the default) or `row`. `row` lays the children in one line, as the "New note" bar does.
- `flat: true` keeps the border and drops the shadow. Use it for a card inside a card.
- `raised` has no effect. Never pass it.
- Parts: `cardHeader`, `cardTitle` (an `h3`), `cardDescription`, `cardContent` and `cardFooter`.

```ts
// Correct: from features/notes/web/notes-screen.ts. A row card holds the quick-add bar.
card(h, { layout: 'row', size: 'sm' })
  .attr('aria-label', 'Note creation')
  .children(
    textField(h, {
      label: 'New note',
      value: model.title,
      maxLength: maxTitleLength,
      onUpdate: (title) => NotesMessage.UpdatedTitle({ title }),
    }),
    button(h, {
      label: 'Add',
      variant: 'primary',
      size: 'sm',
      onPress: NotesMessage.SubmittedNote(),
    }),
  );

// Incorrect: a whole card wrapped in a link. The user cannot select its text, and a screen reader reads it as one long link.
h.a.attr('href', '/notes').children(card(h).children(/* ... */));
```

## Spacing and width

- `gap-6` between major sections, `gap-4` between cards or fields, `gap-2` between paired controls.
- Write phone classes first, then add `@md:` or `@xl:` container classes for wider space. Because: the phone layout is the one most often forgotten.
- Cap reading copy near `65ch` with `max-w-xl`.
- Never nest a `card` in a `card` without `flat: true`. Because: two shadows read as a mistake.

## Separator

`orientation` is `horizontal` (the default) or `vertical`. `decorative` defaults to `true`, so screen readers skip it.
Pass `decorative: false` only when the break separates content a screen reader should hear as two parts.

## Blocks

Before you design a full screen, read the matching `block-*` module in `packages/design-system/ui/web/`. Each one is a whole screen on the real components, and it is in the system.

- **Shells and settings:** `block-sidebar`, `block-settings-page`, `block-settings-command`, `block-profile-page`
- **Auth and onboarding:** `block-login`, `block-magic-link`, `block-two-factor-setup`, `block-onboarding-survey`
- **Work tracking:** `block-issue-tracker`, `block-kanban-board`, `block-inbox-triage`, `block-project-board`, `block-project-overview`
- **Team and billing:** `block-team-members`, `block-roles-permissions`, `block-invite-people`, `block-billing-overview`, `block-usage-pricing`
- **Analytics and AI:** `block-metrics-dashboard`, `block-activity-feed`, `block-ai-chat`, `block-ai-composer`, `block-agent-tasks`

A converted block takes its data as props, reports each intent as an event and has a meta. While it holds sample data, reuse suitable components and adapt the layout to the shared shell. Leave private styles and sample navigation behind.

An AI block, such as `block-model-arena`, takes a stream from the caller. The caller grows the text on each chunk and sets its status: `thinking`, `writing` or `done`. The block runs no timer. `Stop` and `Escape` send `onStop`, and the caller marks the answer `stopped`.
