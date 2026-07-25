# waipoint

> Your tokens are precious. Point, don't describe.

Hover a UI element in your dev build, press **C**, and paste
`Name @ file:line` to your AI coding agent — it opens the exact source line in
one tool call. No screenshots, no DOM dumps.

Press **C** again without moving to cycle through overlapping elements. On touch,
long-press 500 ms and tap the bubble. The copy key is configurable:
`waypoint({ copyKey: 'x' })`.

```bash
npx waipoint init
```

```ts
// vite.config.ts — with React, waypoint() must come BEFORE react()
import waypoint from 'waipoint/vite'
export default defineConfig({ plugins: [waypoint(), react()] })
```

```ts
// vite.config.ts — Vue
export default defineConfig({ plugins: [waypoint(), vue()] })
```

```js
// next.config.mjs — works under Turbopack and webpack
import { withWaypoint } from 'waipoint/next'
export default withWaypoint(nextConfig)
```

Under Turbopack the overlay loads from `instrumentation-client.ts`, which
`waipoint init` writes for you; `waipoint doctor` reports it if missing.

Svelte works with no transform at all — its dev mode already records source
locations. Dev/serve only by default; production builds are untouched.

Measured against `claude -p`: a reference costs 191k input tokens and 3 turns to
land an edit where describing the same element in words costs 321k and 6.

Full docs, Flutter and Jetpack Compose packages, and the removal guide:
https://github.com/larsien/waipoint
