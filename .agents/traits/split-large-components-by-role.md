---
name: split-large-components-by-role
subject: Effect UI components large enough that reading one file is overwhelming.
requirement: Split a component by role once its non-view roles (init, commands,
  update and subscriptions) together pass about 150 lines, or its whole file
  passes about 500. For a cross-platform feature component, split the shared
  logic inside `features/<name>/model/<component>/` into one file per role
  (`definition.ts`, `init.ts`, `commands.ts`, `update.ts`, `subscriptions.ts`),
  leaving out any role it lacks, while keeping platform views in `web/` and
  `native/`. For a single-platform component (`apps/{web,native}/` or
  `presentation/`), give it a folder with those role files plus `view.ts` and an
  entry file named for the component that calls `make` and provides its
  services, with no role written inline. Keep a smaller component in one file,
  even when it has commands and subscriptions.
applicability: A long view on its own isn't a reason to split by role; break it
  into fragments instead. Where exporting `Def.update(...)` breaks declaration
  builds, type `$` with `Update<typeof Def>` from `@repo/application/ui/update`.
purpose: A reader can open the one role they care about, and every split
  component is laid out the same way while preserving Clutch's cross-platform
  `model/` + `web/` + `native/` boundary. What makes a file hard to follow is a
  lot of logic mixed with a view.
---
