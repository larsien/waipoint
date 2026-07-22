#!/usr/bin/env node
// waypoint-ui CLI — `npx waypoint-ui init` / `npx waypoint-ui doctor`
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const cwd = process.cwd()
const cmd = process.argv[2]
const log = (s) => console.log(s)
const ok = (s) => log(`  ✓ ${s}`)
const warn = (s) => log(`  ✗ ${s}`)

const exists = (p) => fs.existsSync(path.join(cwd, p))
const read = (p) => (exists(p) ? fs.readFileSync(path.join(cwd, p), 'utf8') : '')

function detect() {
  if (exists('pubspec.yaml')) return 'flutter'
  if (exists('package.json')) {
    const pkg = JSON.parse(read('package.json'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    if (deps.next) return 'next'
    if (deps.vite) return 'vite'
    return 'web'
  }
  if (exists('settings.gradle') || exists('settings.gradle.kts')) return 'android'
  return null
}

function pm() {
  if (exists('pnpm-lock.yaml')) return 'pnpm'
  if (exists('yarn.lock')) return 'yarn'
  if (exists('bun.lockb') || exists('bun.lock')) return 'bun'
  return 'npm'
}

function installSkill() {
  const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'skill', 'SKILL.md')
  const destDir = path.join(cwd, '.claude', 'skills', 'waypoint-ui')
  fs.mkdirSync(destDir, { recursive: true })
  fs.copyFileSync(src, path.join(destDir, 'SKILL.md'))
  ok('installed Claude Code skill → .claude/skills/waypoint-ui/SKILL.md')
}

function run(command) {
  log(`  $ ${command}`)
  execSync(command, { stdio: 'inherit', cwd })
}

const SNIPPETS = {
  vite: `
Add to vite.config.ts (waypoint() must come BEFORE react()):

  import waypoint from 'waypoint-ui/vite'

  export default defineConfig({
    plugins: [waypoint(), react()],
  })
`,
  next: `
Wrap next.config.js:

  import { withWaypoint } from 'waypoint-ui/next'

  export default withWaypoint(nextConfig)

Note: dev must use webpack — Turbopack is not supported yet.
`,
  flutter: `
Wrap your app root (lib/main.dart):

  import 'package:waypoint_flutter/waypoint_flutter.dart';

  runApp(WaypointOverlay(child: MyApp()));
`,
  android: `
Add to app/build.gradle.kts:

  debugImplementation("io.github.waypoint-ui:waypoint-android:0.1.0")
  releaseImplementation("io.github.waypoint-ui:waypoint-android-noop:0.1.0")

Wrap your root composable:

  setContent { Waypoint { App() } }
`,
}

function init() {
  const kind = detect()
  if (!kind) {
    warn('no package.json / pubspec.yaml / settings.gradle found here')
    process.exit(1)
  }
  log(`Waypoint init — detected: ${kind}\n`)
  if (kind === 'vite' || kind === 'next' || kind === 'web') {
    try {
      run(`${pm()} add -D waypoint-ui`)
    } catch {
      warn(`install failed — run \`${pm()} add -D waypoint-ui\` manually`)
      if (pm() === 'bun') {
        log('  hint: bun blocks freshly published packages (minimum-release-age).')
        log('  To allow waypoint-ui now, add to bunfig.toml:')
        log('    [install]')
        log('    minimumReleaseAgeExcludes = ["waypoint-ui"]')
      }
    }
    log(SNIPPETS[kind === 'web' ? 'vite' : kind])
  } else if (kind === 'flutter') {
    try {
      run('flutter pub add --dev waypoint_flutter')
    } catch {
      warn('`flutter pub add` failed — add waypoint_flutter to pubspec.yaml manually')
    }
    log(SNIPPETS.flutter)
  } else if (kind === 'android') {
    log(SNIPPETS.android)
  }
  installSkill()
  log('\nDone. Start your dev server / debug build, hover (or long-press) any element for 500ms.')
}

function doctor() {
  const kind = detect()
  log(`Waypoint doctor — detected: ${kind ?? 'unknown'}\n`)
  let fail = 0
  const check = (cond, good, bad) => (cond ? ok(good) : (fail++, warn(bad)))

  if (kind === 'vite' || kind === 'next' || kind === 'web') {
    const pkg = JSON.parse(read('package.json'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    check(!!deps['waypoint-ui'], 'waypoint-ui installed', 'waypoint-ui not in package.json')
    const viteCfg =
      read('vite.config.ts') || read('vite.config.js') || read('vite.config.mts')
    const nextCfg =
      read('next.config.js') || read('next.config.mjs') || read('next.config.ts')
    if (kind === 'next') {
      check(nextCfg.includes('withWaypoint'), 'withWaypoint in next config', 'next config not wrapped with withWaypoint')
    } else {
      check(viteCfg.includes('waypoint'), 'waypoint plugin in vite config', 'waypoint() missing from vite config')
      if (viteCfg.includes('waypoint') && viteCfg.includes('react')) {
        const order =
          viteCfg.indexOf('waypoint(') !== -1 &&
          viteCfg.indexOf('waypoint(') < viteCfg.indexOf('react(')
        check(order, 'waypoint() before react()', 'waypoint() must come BEFORE react() in plugins')
      }
    }
  } else if (kind === 'flutter') {
    check(read('pubspec.yaml').includes('waypoint_flutter'), 'waypoint_flutter in pubspec', 'waypoint_flutter not in pubspec.yaml')
    check(read('lib/main.dart').includes('WaypointOverlay'), 'WaypointOverlay wraps app', 'WaypointOverlay not found in lib/main.dart')
  } else if (kind === 'android') {
    const gradle = read('app/build.gradle.kts') || read('app/build.gradle')
    check(gradle.includes('waypoint-android'), 'waypoint-android in gradle', 'waypoint-android not in app gradle file')
  }
  check(exists('.claude/skills/waypoint-ui/SKILL.md'), 'Claude Code skill installed', 'skill missing — run: npx waypoint-ui init')
  log(fail ? `\n${fail} issue(s) found.` : '\nAll good.')
  process.exit(fail ? 1 : 0)
}

if (cmd === 'init') init()
else if (cmd === 'doctor') doctor()
else {
  log('waypoint-ui — Your tokens are precious. Point, don\'t describe.\n')
  log('Usage:')
  log('  npx waypoint-ui init     set up waypoint in this project (+ Claude Code skill)')
  log('  npx waypoint-ui doctor   verify the setup')
}
