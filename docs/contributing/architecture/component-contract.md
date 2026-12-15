# Component contract

A design-system component takes its data in and reports what the user asked
for as events. The caller owns the data and answers each event. A component
holds no server of its own: no timer that fakes a reply, no seeded random data
and no canned list.

This page is the contract that a converted component, a block included, meets.
[DESIGN.md](../../../DESIGN.md) and the [product bar](../../principles/product-bar.md)
set the states and the look. [Styling](./styling.md) covers tokens and metadata.

## Props

- **Domain data** is typed in `<name>-options.ts`, the public API. A type that
  sits in `<name>-data.ts` moves there.
- **`labels`** holds the words of generic affordances, such as Close, Retry
  and Copy, with English defaults. Domain copy is a required prop: titles,
  empty text, plan names and entity text.
- **`status`** is `'ready' | 'loading' | 'error'` where data loads, with
  `errorMessage` and `onRetry`. Error is distinct from empty, and empty has its
  own slot or props. A default error in `labels` says what happened and the next
  action. Beside a retry it says "Try again". With no `onRetry` it names
  another step, such as checking the connection.
- **`emptyAction`** is the empty state's one next action, `{ label, onPress }`,
  such as `Create issue`. A block draws it with `blockEmptyState`, as a
  secondary button, in the same shape charts take.
- **`href`** gives each row that opens an item its address, such as
  `(id) => '/issues/' + id`. On web the row's open target becomes a link
  (`blockOpenTarget`), so it opens in a new tab and can be shared. A plain
  click still sends `on<Open>` for in-app handling. Native takes the link role
  (`blockOpenRow`) and follows `on<Open>`.
- **`pending`** marks each write that waits for its answer. The control shows
  it and sends nothing twice.
- **`locale`** and formatters print numbers and dates. Never hardcode `en-US`.

## Events

Each domain message is one `on<Intent>` callback, emitted through the
component's `events` schema and `.emit()`.
[`data-grid-state.ts`](../../../packages/design-system/ui/data-grid-state.ts)
is the reference:

```ts
const dataGridEvents = UiSchema.TaggedEnum({
  SortChanged: { column: Schema.String, direction: Schema.String },
});
// In update: change the model, then tell the caller.
return $.evolve({ sortColumn: column }).emit(dataGridEvents.SortChanged({ column, direction }));
// In the options: the callback, bound to the event.
SortChanged: (change) => options.onSortChange?.(change),
```

Domain data is controlled: the caller passes it and changes it. Ephemeral UI
state, such as an open panel, a tab or draft text, is uncontrolled with a
`default*` prop. A message that only moves UI, such as a hover or a measure,
stays internal.

Streaming and progress come from the caller. A reply that arrives a word at a
time is a `messages` or `stream` prop that grows, with a status. The component
runs no beat of its own.

## Sample data

Typed sample data lives in `packages/design-system/fixtures/`, which the
gallery, the tests and the journeys share. `repo-components/no-fixtures` fails
an import of it from a component or product code. Move an entity list out of
`<name>-data.ts` with `git mv` in a leading commit, so the move adds no lines.
Pure helpers, such as a formatter or a geometry, stay in the design system.

## The gallery simulator

A gallery page plays the server.
[`gallery-simulator.ts`](../../../packages/application/ui/gallery-simulator.ts)
holds the component's data, takes each intent and answers it after a delay. An
answer can chain one more intent, so a stream plays out step by step:

```ts
const Intent = UiSchema.TaggedEnum({ Revoked: { id: Schema.String } });
const keys = simulator({
  name: 'GalleryApiKeys',
  data: KeysData,
  intent: Intent,
  delayMs: 600,
  answer: (data, { id }) => ({ data: { ...data, keys: data.keys.filter((k) => k.id !== id) } }),
});
const Page = Html.component(keys.spec).make({
  ...keys.state,
  view: (h, model) =>
    ApiKeys(h, {
      keys: model.data.keys,
      pending: keys.pending(model, () => true),
      onRevoke: (id) => keys.ask(Intent.Revoked({ id })),
    }),
});
```

Native mounts the same spec with `Native.component({ ...keys.spec, reads: nativeThemeReads })`.
`asked` gives an optimistic edit the moment the component asks. To replace a
`beatSubscription` loop, make each beat an intent whose answer chains the next
one with `next`. Layout and demo switchers move to the gallery page too.

## Tokens

- Colors are roles of `theme.css`, never `oklch()` or hex. A series or kind
  takes `data-N-fill` and `data-N-ink`, and one measure takes `data-scale-N`.
  See [color tokens](../../design/tokens.md#status-and-data-colors).
- The blocks' raw `#4ade80`, `#fbbf24` and `#f87171` become `success-fg`,
  `warning-fg` and `error-fg`.
- A `:root` variable marked `@private` belongs to its component. Read a role
  instead.

## Done

A converted component has a `<name>.meta.ts` with an example from a real call
site. Its gallery page passes fixtures and drives the simulator, and its tests
cover its events and states on both hosts. Its missing-meta and raw-token entries
leave `.clutch/design-baseline.json`, so the baseline shrinks with each one.
