# Before showing it to anyone

- Try it on an iPhone (Safari), with the silent switch on, and in Firefox.
- Choose where it is hosted. `pnpm build` gives static files; a site under a path, such as GitHub Pages for a project, needs `paths.base` in `vite.config.ts`.
- Test the interface itself: the unit tests stop at `App`. The flows worth a browser test are add, select, edit a step, drag, Escape, undo, reload, import.
