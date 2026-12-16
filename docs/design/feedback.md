# Feedback: loading, empty, error and messages

See [options.ts](../../packages/design-system/ui/options.ts), [alert.ts](../../packages/design-system/ui/web/alert.ts), [empty.ts](../../packages/design-system/ui/web/empty.ts), [skeleton.ts](../../packages/design-system/ui/web/skeleton.ts) and [toast-store.ts](../../packages/design-system/ui/toast-store.ts).

[Honest states](./ux.md#honest-states) describes what each state means.

## Loading

Render available data immediately. Reserve the shape of missing content
with `skeleton`. Put short waits inside the acting control with `loading`.
Give measured work a labeled `progress` bar and a visible percentage.
Reserve `loadingState` for an ongoing task such as reading files.

## Empty and failed reads

Use `emptyState` when a successful read found nothing. Give the reason
and one next step, such as clearing the current filter. A failed initial
read can use `tone: 'error'` with a recovery action. Keep permitted content
on a failed refresh. Remove restricted data immediately after loss of access.

## Alert

Keep actionable failures beside the affected control or in the same
[conversation turn](./interaction-defaults.md#conversation-actions). Use
`alert` with `variant: 'destructive'`, `size: 'sm'` and a CircleAlert icon
for a persistent error. Pair the border and icon with the next safe step.

## Toasts

Use `toast` for a result someone can miss, such as moving a note out of
view. Mount one toaster in the shell. Skip the toast when the result is
already obvious. Use a notification in a feed for lasting information.
A presence indicator needs a text label as well as color.
