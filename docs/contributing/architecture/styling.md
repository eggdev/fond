# Styling

Web and native have separate host controls backed by the same design tokens.

## Tokens

[The CSS theme](../../../packages/design-system/ui/theme.css) owns shared tokens.
Clutch uses the incoming Linear palette in both appearance modes on web and native. Regenerate native tokens with
`mise exec -- bun run tokens`.

The Effect gallery at commit `10c20cba` (the `9f28e312` port plus the Linear backlog build-out) is the migration baseline. Some foregrounds intentionally differ for contrast. The link Button uses `--accent-text` in place of the
primary fill color. The sidebar group label uses `--group-label` in place of muted
text at 60% opacity. Against the page background (`#08090a`), the contrast ratios
change from 4.24 to 5.63 and from 3.28 to 5.29 respectively. Onboarding uses the same accessible accent for active labels.
Locked tags use the information foreground, and downward stat-card changes use
the error foreground. Success and warning notifications retain their status hues
with darker tinted backgrounds so the receipt action remains readable. Keep the source primary fill (`#5e6ad2`) on filled buttons.

## Theme roles

`bun run tokens` writes `ui/theme-roles.json` from theme.css: each role of the
`@theme` blocks by Tailwind namespace, its value, every variable, and the
native palette and sizes. The class and style lint read it, so neither keeps a
list of its own. Mark a role deprecated with a comment on its line or the line
above, such as `/* @deprecated use surface */`. The lint then names `surface`
in its place.

Each role of `@theme inline` sits under a comment that names its job and has a
`Use:` line. `tools/theme-roles.test.ts` fails on a color or shadow role
without one. A comment heads the run of declarations below it, up to the next
blank line. A `:root` group under `/* @private <owner>: … */` belongs to that
component. `theme-roles.json` lists it under `private`. `known-tokens` refuses
it outside `packages/design-system`, and `raw-style-values` refuses it in
product code.

Two colors are close enough to be one role within 0.02 in OKLCH lightness
and chroma and 10 degrees of hue. Below 0.02 chroma, any hue counts. Two sizes
are one role within 1px. The lint names a role for a raw color only within
that threshold.

The native palette is the variable of each color role of `@theme inline`,
plus the native-only colors that `tools/design-tokens.ts` lists. A new role
reaches native on the next `bun run tokens`.

## Component metadata

Each component module has a `<name>.meta.ts`. It sits next to the component,
or next to the `web/` and `native/` folders when both hosts share the module
name. It exports one `const` for each component it describes, with
`satisfies ComponentMeta` from
[`component-meta.ts`](../../../packages/design-system/ui/component-meta.ts). A
component with no meta of its own follows the first meta of its module.

| Field                             | Read by                                                                                               |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `whenNotToUse`                    | Agents, and each restyle message names its `instead`                                                  |
| `limits.maxLabelChars`            | `repo-components/max-label-chars`                                                                     |
| `limits.maxPerView`               | `repo-components/max-per-view`. `value` takes a list, and `or` counts another prop, such as a synonym |
| `replaces`                        | `repo-components/design-system-only`                                                                  |
| `allowedClasses`, `allowedStyles` | `repo-components/no-restyle`. Layout is always allowed                                                |
| `aliases`, `example`              | Agents                                                                                                |

Every value is a literal, because
[`check-design-system`](../setup/checks.md#design-system) reads the file as
data. It writes the fields the lint reads into `.clutch/design-system.json`,
so run it after editing a meta. The Components section of DESIGN.md names the
folders that hold the system and the modules outside it. Until DESIGN.md has
that section, the check reads `packages/design-system/ui/web` and `native/`,
and every module there needs a meta.

## Typography

Font assets and build requirements live in the
[font record](../../../packages/design-system/ui/fonts/README.md). Native page
and section headings use their own line heights. Check larger type on a real
device because iOS may clip it even when web typography looks right.

## Views

The [shared options](../../../packages/design-system/ui/options.ts) and
[parity check](../../../tools/design-system/parity.ts) define the platform
contract. Change the wrapper when a product needs a new control state.

Give each native safe-area inset one owner. The themed `header` helper
can reserve the top inset without drawing a title or controls. Keep it
when a headerless conversation needs that inset. Let `Screen` take the
bottom inset unless the shell already owns it. Match the page background
in both schemes. See [navigation](../../design/interaction-defaults.md#navigation).

Native lists follow the web layout. A `List` sits at the 16-point page
gutter. Headings, notes and row text sit 16 points inside it, at 32 points.
`ListHeader` and `ListNote` line a heading row or a note up with the
rows. `ListRow` draws a virtual list's rows as one `List`, since those rows
cannot sit inside one.

## StyleX components

`Button`, `List` and `TextField` take their style from StyleX, not from
Tailwind classes. Each has one style file in
[`ui/styles/`](../../../packages/design-system/ui/styles/), written with the
tokens of `tokens.stylex.ts`. That file is generated from the theme.
`bun run tokens --check` holds style files to the token rules that the class
lint holds Tailwind classes to. It fails on a raw color, size, radius or
duration, on a variable that theme.css lacks, and on a transition of every
property. Each
token reads its theme variable, so a value still lives only in theme.css and
a nested scheme still applies. The other components keep Tailwind.

On the web, StyleX compiles the style file into atomic classes. Its rules sit
in cascade layers after Tailwind's preflight. Tailwind's utilities have no
layer, so a class that a caller adds still wins over the component's style.
A StyleX class that a caller passes as `className` has no such guarantee.
It sits in the same layers as the component's own classes, so a property that
both set can resolve either way. Pass such a class only for properties the
component leaves unset, such as width or margin. Give `Button` its icon
through the `icon` option, which draws a 16px icon in the label color on both
hosts. Tests compile StyleX through the `tools/testing/stylex.ts` preload.

On native, `mise exec -- bun run tokens` evaluates each style file and writes
its native style to `ui/native/styles/`. It drops what native does not draw:
hover, the focus ring, transitions, outlines, the cursor and shadows. It turns
`:active` into the pressed style, `:disabled` and `aria-disabled` into the
disabled style, and theme variables into the native palette and sizes. It
fails on a layout native cannot draw, such as a grid or a fixed position.
Where native draws a control differently on purpose, the style file exports a
`<name>Native` override that only native reads. Keep overrides few: each one is
a place where the two hosts differ.

## Verification

Run the notes web and native flows after changing controls. The web flow
checks accessibility at each visible step. Test-host tests cover both
vocabularies and the shared pool. Real device proof is still required for
native keyboard, safe area, touch and navigation behavior.

## Porting Effect controls

Run `mise exec -- bun run port:styles source.css component.ts output-directory` against the incoming app's installed theme. The command converts static builder class calls and conditional class arguments into a StyleX module and component. It preserves caller class names, resolves Tailwind variables in cascade order within each utility, and reports unsupported selectors and dynamic expressions. Port class factories, DOM mounts, gestures, and accessibility behavior explicitly on each host. Compare the rendered gallery, including interaction states, before registering a component.

Two habits keep a port close to its source. Write borders as `borderWidth`,
`borderStyle` and `borderColor`, because a `border` shorthand draws no border
here. Give every `fontSize` a `lineHeight`, or the 24px body line height
applies to the text.

## Intentional differences from the Effect gallery

Each ported route is diffed against the source gallery at commit `10c20cba`
(worst snapshot at most 0.2%, axe clean, in both appearance modes). These
differences are on purpose:

- **Contrast.** Destructive alerts use `--error-fg` in place of the source red.
  Calendar outside days use 80% opacity in place of 50%. The calendar props demo
  lightens its purple caption, raises its faded day to 90% opacity and lowers
  its booked tint to 14%. Radar axis labels use `--fg-muted` in place of raw
  `#808080`. Radar custom-label numbers use `--fg`, where the source leaves
  them unfilled (black on the dark card).
- **Sidebar.** The active sidebar item, the New task label and the idle
  count badge use `--accent-text` in place of the source primary. The
  sidebar washes are `--sidebar-tint`, `--sidebar-plus-hover` and
  `--sidebar-dim` in theme.css, since native cannot hold `color-mix`. The
  native sidebar nav has no hover pill; the current item takes the wash.
- **Accessible names.** A calendar day whose label does not contain the visible
  day number names itself with visually hidden text, not `aria-label`
  (WCAG 2.5.3). Card checkboxes and radio cards take their name from the title
  and their description through `aria-describedby`.
- **Motion.** Menus, popovers and tabs animate with CSS transitions in place
  of the source springs. The tab indicator animates only its position, so its
  width changes at once. The carousel replaces Embla with its own snap model:
  no multi-slide fling, and a loop wraps without cloned slides. The pie charts
  and radar charts have no entrance sweep or shuffle spring. The radar tooltip
  glides at the 300 ms token speed in place of 400 ms. The area and line
  series charts reveal with CSS transitions in place of springs, and their
  tooltip has no exit fade. Sonner toasts move at the 300 ms
  token speed in place of the source 400 and 500 ms.
- **Native.** Popovers, menus, the command dialog and pickers open as modals
  centered on the screen and ignore side and alignment. Hover cards and
  tooltips open on a long press. Submenus open as a sheet page with a Back row.
  Tabs swap panels without a sliding indicator. The one-time-code caret does
  not blink. Radar custom labels draw as one line, without the muted `/`, and
  radius-axis ticks are not rotated. A series-chart legend item toggles on a
  press in place of hover, and the interactive area chart keeps the plain
  Select with a visible label. Toasts are an overlay inside the host view, not a modal, so they
  never block touches. A press expands and collapses the Sonner stack. The
  top position takes `mobileOffset` in place of a safe-area inset.
- **Elevation.** Menus and the command dialog use the raised elevation, and the
  hover card draws no shadow, since theme.css has no separate menu shadow.
- **Forms.** The select separator uses `--line`; the source's `bg-muted`
  equals the popup background, so its separator is invisible. The controlled
  toggle's name reads "Toggle Controlled: on" or "off", keeping its visible
  label inside its name (WCAG 2.5.3). Native sliders draw a thumb per value,
  where the web slider draws one by default as the source does.
- **Status tiles.** The source notification draws success and warning tiles
  with light-mode pastel fills. They reach about 2:1 contrast on the dark
  palette, so Clutch keeps the dark tinted fills described above. The route
  differs by 7.6%, all in those two tiles. Timeline markers use the
  `successFill` and `warningFill` tokens in place of the source's brighter
  emerald and orange. Soft and frame icon tiles tint from their own text
  color, so pass the `color` option rather than a color class. Native draws
  no tile shadows, and its timeline ring is a border.
- **Scroll area.** The horizontal thumb is not drawn, as in the source. There
  the horizontal thumb lacks `flex-1` and so has no height. Adding `flex: 1`
  to `thumb` in `styles/scroll-area.ts` fixes both. A viewport that overflows
  takes `tabindex="0"` so a keyboard can scroll it. Native shows the system
  scroll indicators, and `type`, `scrollHideDelay` and `dir` are web-only.
- **Inputs and items.** The selected phone country, active onboarding labels
  and data-grid sort labels use `--accent-text` or `--fg-muted` for contrast.
  The file drop zone is a keyboard button, and its remove control is named.
  Native file inputs read "Tap to upload" and pick through
  `DeviceFilePicker`; the native loading-state label does not shimmer.
- **Resizable.** A `command` prop replaces the source's imperative panel
  refs. `autoSaveId` keeps layouts in memory for the session, since only the
  sync engine may use device storage. Handle state is only `drag` or
  `inactive`, with no constraint cursor.
- **Navigation.** The mega menu animates with its own spring driver, and its
  triggers are plain buttons, as the source's are. Native navigation panels
  open as modals and toggle on a press.
- **Onboarding.** The stepper panel exits with a 120 ms ease-in fade and enters
  on a spring, as the source does. Its progress segment fill uses a CSS
  transition in place of the source's spring. An interrupted exit restarts the
  slide from rest. The native panel animates the same way but takes no focus.
- **Data tables.** Search, selection and paging are opt-in on `DataTable`.
  The native data grid scrolls horizontally.
- **Gauge.** Gauge numbers are plain text, where the source's number-flow
  draws them in a shadow root. The demo buttons are the design-system outline
  Button, since apps may not draw a raw button. A gauge that fills
  its parent measures itself, so its `key` must be unique on the page. The
  native gauge cannot measure, so the native demo pins it to 420 points.
- **Time zone.** Tooltip charts name each weekday in the viewer's time zone,
  as the source does, so a US viewer sees Sun–Fri.
- **Keyboard.** The radar plot is focusable: arrow keys step through axes and
  Escape clears the tooltip. The source radar has no keyboard support.
- **API names.** Menu items come from the shared constructors in
  `ui/menu-nodes.ts` (`menuItem`, `menuCheckboxItem`, ...), not from per-menu
  aliases such as `DropdownMenuItem`.
