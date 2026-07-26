#!/usr/bin/env node
// waipoint CLI — `npx waipoint init` / `npx waipoint doctor`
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
  const destDir = path.join(cwd, '.claude', 'skills', 'waipoint')
  fs.mkdirSync(destDir, { recursive: true })
  fs.copyFileSync(src, path.join(destDir, 'SKILL.md'))
  ok('installed Claude Code skill → .claude/skills/waipoint/SKILL.md')
}

function run(command) {
  log(`  $ ${command}`)
  execSync(command, { stdio: 'inherit', cwd })
}

const SNIPPETS = {
  vite: `
Add to vite.config.ts (waipoint() must come BEFORE react()):

  import waipoint from 'waipoint/vite'

  export default defineConfig({
    plugins: [waipoint(), react()],
  })
`,
  next: `
Wrap next.config.js:

  import { withWaipoint } from 'waipoint/next'

  export default withWaipoint(nextConfig)

Works with both bundlers. Under Turbopack the overlay loads from
instrumentation-client.ts, which this command writes for you.
`,
  flutter: `
Wrap your app root (lib/main.dart):

  import 'package:waipoint/waipoint.dart';

  runApp(WaipointOverlay(child: MyApp()));
`,
  android: `
Add to app/build.gradle.kts:

  debugImplementation("io.github.larsien:waipoint-android:0.2.0")
  releaseImplementation("io.github.larsien:waipoint-android-noop:0.2.0")

Wrap your root composable:

  setContent { Waipoint { App() } }
`,
}

const INSTRUMENTATION = [
  'instrumentation-client.ts',
  'instrumentation-client.js',
  'src/instrumentation-client.ts',
  'src/instrumentation-client.js',
]

// Turbopack has no entry hook, so the overlay needs a client-side file it can
// hang off. Next runs instrumentation-client before hydration.
function writeInstrumentation() {
  if (INSTRUMENTATION.some(exists)) return ok('instrumentation-client file already present')
  const dest = exists('src/app') || exists('src/pages') ? 'src/instrumentation-client.ts' : 'instrumentation-client.ts'
  fs.mkdirSync(path.dirname(path.join(cwd, dest)), { recursive: true })
  fs.writeFileSync(
    path.join(cwd, dest),
    "// added by waipoint — loads the dev overlay under Turbopack, no-op in production\nimport 'waipoint/overlay'\n",
  )
  ok(`wrote ${dest} (loads the overlay under Turbopack)`)
}

function init() {
  const kind = detect()
  if (!kind) {
    warn('no package.json / pubspec.yaml / settings.gradle found here')
    process.exit(1)
  }
  log(`Waipoint init — detected: ${kind}\n`)
  // A failed install must not read as success: the snippet below tells you to
  // import a package that is not there, and the dev server fails to resolve it.
  let installCmd = null
  if (kind === 'vite' || kind === 'next' || kind === 'web') {
    try {
      run(`${pm()} add -D waipoint`)
    } catch {
      installCmd = `${pm()} add -D waipoint`
      warn(`install failed — run \`${installCmd}\` manually`)
      if (pm() === 'bun') {
        log('  hint: bun blocks freshly published packages (minimum-release-age).')
        log('  To allow waipoint now, add to bunfig.toml:')
        log('    [install]')
        log('    minimumReleaseAgeExcludes = ["waipoint"]')
      }
    }
    if (kind === 'next') writeInstrumentation()
    log(SNIPPETS[kind === 'web' ? 'vite' : kind])
  } else if (kind === 'flutter') {
    try {
      run('flutter pub add --dev waipoint')
    } catch {
      installCmd = 'flutter pub add --dev waipoint'
      warn('`flutter pub add` failed — add waipoint to pubspec.yaml manually')
    }
    log(SNIPPETS.flutter)
  } else if (kind === 'android') {
    log(SNIPPETS.android)
  }
  installSkill()
  if (installCmd) {
    log(`\nNot finished — waipoint is not installed yet.`)
    log(`Run \`${installCmd}\`, then add the config above and restart your dev server.`)
    process.exit(1)
  }
  log('\nDone. Start your dev server / debug build, hover (or long-press) any element for 500ms.')
}

function doctor() {
  const kind = detect()
  log(`Waipoint doctor — detected: ${kind ?? 'unknown'}\n`)
  let fail = 0
  const check = (cond, good, bad) => (cond ? ok(good) : (fail++, warn(bad)))

  if (kind === 'vite' || kind === 'next' || kind === 'web') {
    const pkg = JSON.parse(read('package.json'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    check(!!deps['waipoint'], 'waipoint installed', 'waipoint not in package.json')
    const viteCfg =
      read('vite.config.ts') || read('vite.config.js') || read('vite.config.mts')
    const nextCfg =
      read('next.config.js') || read('next.config.mjs') || read('next.config.ts')
    if (kind === 'next') {
      check(nextCfg.includes('withWaipoint'), 'withWaipoint in next config', 'next config not wrapped with withWaipoint')
      // Turbopack (the default dev bundler since Next 16) has no client entry
      // hook, so without this file the overlay only loads via a "use client" module
      check(
        INSTRUMENTATION.some(exists),
        'instrumentation-client file present (Turbopack overlay)',
        'no instrumentation-client.ts — under Turbopack the overlay only loads through a "use client" module; run: npx waipoint init',
      )
    } else {
      check(viteCfg.includes('waipoint'), 'waipoint plugin in vite config', 'waipoint() missing from vite config')
      if (viteCfg.includes('waipoint') && viteCfg.includes('react')) {
        const order =
          viteCfg.indexOf('waipoint(') !== -1 &&
          viteCfg.indexOf('waipoint(') < viteCfg.indexOf('react(')
        check(order, 'waipoint() before react()', 'waipoint() must come BEFORE react() in plugins')
      }
    }
  } else if (kind === 'flutter') {
    check(read('pubspec.yaml').includes('waipoint'), 'waipoint in pubspec', 'waipoint not in pubspec.yaml')
    check(read('lib/main.dart').includes('WaipointOverlay'), 'WaipointOverlay wraps app', 'WaipointOverlay not found in lib/main.dart')
  } else if (kind === 'android') {
    const gradle = read('app/build.gradle.kts') || read('app/build.gradle')
    check(gradle.includes('waipoint-android'), 'waipoint-android in gradle', 'waipoint-android not in app gradle file')
  }
  check(exists('.claude/skills/waipoint/SKILL.md'), 'Claude Code skill installed', 'skill missing — run: npx waipoint init')
  log(fail ? `\n${fail} issue(s) found.` : '\nAll good.')
  process.exit(fail ? 1 : 0)
}

if (cmd === 'init') init()
else if (cmd === 'doctor') doctor()
else {
  log('waipoint — Your tokens are precious. Point, don\'t describe.\n')
  log('Usage:')
  log('  npx waipoint init     set up waipoint in this project (+ Claude Code skill)')
  log('  npx waipoint doctor   verify the setup')
}
