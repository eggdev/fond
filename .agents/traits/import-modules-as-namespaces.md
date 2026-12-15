---
name: import-modules-as-namespaces
subject: Imports of a project module's exports.
requirement: Import a multi-export project module as a namespace named after it,
  using Clutch's direct file alias (`import * as NoteEditor from
  "@features/notes/model/note-editor"`), and name every export through it at the
  call site (`NoteEditor.logic`, `NoteEditor.Message`, `Membership.find`). Don't
  import a multi-export module's exports by name, and don't add barrel files
  (`repo-imports/no-reexports` and `repo-imports/aliases-only` remain in force).
applicability: A module whose only runtime export is named after the module (a
  service class `Actors` in `actors.ts`, a component `NotesScreen` in
  `notes-screen.ts`, a design-system helper `button` in `button.ts`) is imported
  by that name, so code reads `Actors` or `button(h, ...)`, not
  `Actors.Actors`. Type-only imports and Effect's barrels (`import { Effect,
  Layer } from "effect"`) already comply.
purpose: Every call site keeps the context its module carries (`NoteEditor.logic`
  and `Membership.find` say where they come from without manual export prefixes)
  while preserving direct-file tree-shaking and per-file `server-only`
  boundaries.
---
```diff
- import { editorDefinition, editorLogic, NoteEditorMessage } from "@features/notes/model/note-editor"
+ import * as NoteEditor from "@features/notes/model/note-editor"

- editorDefinition
- NoteEditorMessage.UpdatedTitle
+ NoteEditor.definition
+ NoteEditor.Message.UpdatedTitle
```
