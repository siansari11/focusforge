# Contributing

Thanks for helping! The short version:

1. `npm install`, then `npm run dev`.
2. Put business logic in `src/shared` as pure functions, and add a Vitest test in `tests/`.
3. Before opening a PR, run `npm run typecheck && npm test && npm run lint`, and `npm run smoke` if you touched UI.
4. Keep PRs focused, and describe *why* the change is needed as well as what it does.

## Conventions

- TypeScript strict mode. No `any` in new code.
- Data changes go through an `Action` and `reduce`. Never mutate `AppData` directly.
- Components read state with `useApp(selector)`, write with `dispatch(action)`, and control the timer with `timerCommand(cmd)`.
- Colours come from CSS variables or `lib/palette.ts`, never hard-coded hex values in components.
- Every interactive control needs an accessible name (visible text, `aria-label` or `title`).
- Commit messages use the imperative mood: "Add energy field to tasks".

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/EXTENDING.md](docs/EXTENDING.md).
