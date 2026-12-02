# Extending FocusForge

Common changes, and exactly where to make them.

## Add a field to tasks (e.g. "energy level")

1. `shared/types.ts`: add `energy: 'low' | 'high' | null` to `Task`.
2. `shared/defaults.ts`: give it a default in `makeTask`.
3. Older data files pick up the default automatically, because `migrate()` normalises through `makeTask`. If you need to *transform* old data, bump `SCHEMA_VERSION` and add a step to `STEPS` in `shared/migrations.ts`.
4. `renderer/src/components/TaskDetail.tsx`: add an input that calls `update({ energy })`.
5. Optionally show it in `TaskRow.tsx`, or add a list for it in `shared/selectors.ts`.

`task/update` already accepts any partial `Task`, so no new action is needed.

## Add a new kind of change (action)

1. Add a variant to the `Action` union in `shared/actions.ts`.
2. Handle it in `reduce`. Keep it pure: use `ctx.now` and `ctx.newId()`.
3. Add a test in `tests/actions.test.ts`.
4. Call `dispatch({ type: 'your/action', ... })` from any window.

You don't need any IPC plumbing.

## Add a smart list

1. Extend `ListKey` in `shared/selectors.ts` and handle it in `tasksForList` (and `tasksForBoard` if needed).
2. Teach `renderer/src/lib/router.ts` to parse and print it.
3. Add a sidebar entry in `components/Sidebar.tsx`.

## Add a page / tab

1. Create `renderer/src/views/MyView.tsx`.
2. Add the route name to `PAGES` in `lib/router.ts`.
3. Add a tab in `TABS` and a branch in `App.tsx`.
4. Add the route to `ROUTES` in `main/smoke.ts` so CI screenshots it.

## Add an ambient sound

Append a `SoundDef` to `SOUNDS` in `renderer/src/audio/ambient.ts`. `build(ctx, out, noise)` wires Web Audio nodes into `out` and returns a cleanup function. Add a glyph in `views/SoundsView.tsx`.

## Add a sync provider

See [SYNC.md](SYNC.md).

## Change storage

Implement `Repository` (in `main/store.ts`) and pass it to `DataStore` in `main/index.ts`. For example, use SQLite via `better-sqlite3`, or a cloud document store.

## Re-brand

- Colours: the CSS custom properties at the top of `renderer/src/styles/app.css`.
- Chart and project palette: `renderer/src/lib/palette.ts`. Keep the order, which was checked for colour-vision deficiency.
- Name and icon: `package.json` (`productName`), `electron-builder.yml`, and `scripts/generate-icons.mjs`.

## Change the widget

- Size and docking: `WIDGET_WIDTH` and `widgetPosition()` in `main/windows.ts`.
- Content: `renderer/src/widget/Widget.tsx`.
- Styles: `renderer/src/styles/widget.css`.
