# waypoint-ui

> Your tokens are precious. Point, don't describe.

Hover a UI element for 500ms in your dev build, press **C**, and paste
`Name @ file:line` to your AI coding agent — it opens the exact source line in
one tool call. No screenshots, no DOM dumps. (Touch: long-press, then tap the
bubble. Copy key configurable via `waypoint({ copyKey: 'x' })`.)

```bash
npx waypoint-ui init
```

```ts
// vite.config.ts — waypoint() BEFORE react()
import waypoint from 'waypoint-ui/vite'
export default defineConfig({ plugins: [waypoint(), react()] })
```

```js
// next.config.mjs (webpack dev; Turbopack unsupported)
import { withWaypoint } from 'waypoint-ui/next'
export default withWaypoint(nextConfig)
```

Svelte + Vite works out of the box (no transform needed). Dev-server only by
default; production builds are untouched.

Full docs: https://github.com/waypoint-ui/waypoint
