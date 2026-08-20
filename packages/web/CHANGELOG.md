# Changelog

## 1.1.2

`waipoint/overlay` was declared in `exports` but only half-shipped.

`exports["./overlay"].types` pointed at `dist/overlay.d.ts`, and that file was
not in the 1.1.1 tarball. tsup runs the two build configs concurrently: the
overlay config emitted `overlay.d.ts` at ~700ms, and the main config — which
carried `clean: true` — finished at ~1900ms and wiped it on the way out. The
build printed `DTS dist/overlay.d.ts` and then deleted it. `dist` is cleared
once, up front, by the build script now, and no config cleans mid-flight.

The subpath also had no `require` condition, only `import`. That is fine for
the documented `import 'waipoint/overlay'` line, but a dev-only guard reaches
for `require`:

```js
if (process.env.NODE_ENV === "development") require("waipoint/overlay");
```

which throws `Package path ./overlay is not exported`. Under Next that is not a
local failure — the instrumentation client fails to compile, so every route in
the dev server returns 500 and the stack trace names your file, not this
package. `./overlay` ships CJS as well now, and `require` resolves.

A test walks the whole `exports` map and asserts each declared path exists on
disk, so a target that the build does not produce fails before publish.

## 1.1.1

`npx waipoint init` printed "Done. Start your dev server" after an install that
failed, and exited 0. The next thing it told you to do was add `waipoint()` to
your Vite config — importing a package that is not there, so the dev server
fails to resolve it and the error points at your config rather than at the
install that never happened.

It now ends with what is actually left to do and exits non-zero, for both the
npm-side and `flutter pub add` paths. The install command and the bun
release-age hint are unchanged, and the config snippet and the Claude Code skill
are still printed and written — they apply once the package is in.

Most likely to hit this on bun, which blocks packages younger than 24 hours
(`minimum-release-age`). That block is not an error in wAIpoint; the escape
hatch is in `bunfig.toml`:

```toml
[install]
minimumReleaseAgeExcludes = ["waipoint"]
```

## 1.1.0

**Design-system components are reachable now.** Pointing at a shadcn/Radix
`<Button>` used to outline the layout rail around it instead — off by one
element, and the reference opened the wrong line.

The cause was that only lowercase JSX names were tagged. A polymorphic component
renders its host through a variable tag:

```tsx
const Comp = asChild ? Slot : "button"
return <Comp className={...} {...props} />
```

There is no lowercase JSX name anywhere in that file, so the rendered `<button>`
carried no reference at all and the overlay walked up to the nearest tagged
ancestor — whatever `<div>` happened to wrap it. Every design system built on
this pattern (shadcn, Radix, Chakra, Mantine, styled-components' `as`) was
affected the same way.

Components and member expressions (`<Button>`, `<Card.Body>`) are now tagged
too. As a prop, `data-wp` rides `{...props}` down to the real host element, so
the DOM node ends up with the reference of the line you would actually edit.

`data-wp` is also emitted *before* any spread rather than after it, so a
forwarded call site overrides the tag a component put on its own host: pointing
at a `<Button>` in your page resolves to your page, not to the design system's
`button.tsx`.

`<Fragment>` and `<React.Fragment>` are left alone — they accept only `key` and
`children`, and anything else makes React log an invalid-prop warning.

Existing references are unchanged; this only adds elements that had none.

## 1.0.0

**Breaking — every exported identifier now spells the package name.**

| 0.3.x | 1.0.0 |
| --- | --- |
| `waypoint()` | `waipoint()` |
| `withWaypoint(config)` | `withWaipoint(config)` |
| `WaypointOptions` | `WaipointOptions` |

Import paths (`waipoint/vite`, `waipoint/next`) and the `data-wp` attribute are
unchanged, so a Vite user's whole migration is the import line and the call:

```diff
-import waypoint from 'waipoint/vite'
-export default defineConfig({ plugins: [waypoint(), react()] })
+import waipoint from 'waipoint/vite'
+export default defineConfig({ plugins: [waipoint(), react()] })
```

`waipoint/vite` exports the plugin as a default, and a default import is named by
whoever imports it — that line above compiles either way. The rename only breaks
you if you reached for a *named* export: `import { waypoint } from 'waipoint'`,
`withWaypoint`, or the `WaypointOptions` type.

The injected globals moved too: `__WAYPOINT__` → `__WAIPOINT__` and
`__WAYPOINT_OPTS__` → `__WAIPOINT_OPTS__`. Nothing supported reads those
directly — they are the transform-to-overlay handshake — but a build that mixes
a 0.3.x overlay with a 1.0.0 transform will not find them. Reinstall rather than
patch.

Flutter (`waipoint` on pub.dev) and Compose (`dev.waipoint:waipoint-android`)
ship at 1.0.0 in the same release, with the same rename applied.

## 0.3.3

- README on the npm page brought in line with what actually shipped.

## 0.3.2

- Vue SFC support: the transform reads the template before `plugin-vue`
  compiles it away.
- Turbopack support for Next.js, alongside the existing webpack path.
- The corner ribbon reads `wAIpoint`, and a concealed ribbon can be found
  again instead of staying hidden forever.

## 0.2.0

- Renamed from `waypoint-ui` to `waipoint`.
- Instant-copy model: hovering outlines the element and **C** copies it; pressing
  **C** again without moving cycles through the elements stacked underneath.
- `copyKey` option for rebinding that key.
- Corner ribbon toggles detection on click and conceals on right-click.
- Overlay injection fixed for SSR frameworks such as TanStack Start.
