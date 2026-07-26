import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const CLI = path.resolve(__dirname, '../bin/cli.mjs')
const made: string[] = []

afterEach(() => {
  while (made.length) fs.rmSync(made.pop()!, { recursive: true, force: true })
})

/** A vite project whose `bun` is a shim with the given exit code. */
function viteProject(bunExitCode: number): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waipoint-cli-'))
  made.push(dir)
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'app', devDependencies: { vite: '^5' } }),
  )
  fs.writeFileSync(path.join(dir, 'bun.lock'), '')

  const shim = path.join(dir, '.bin')
  fs.mkdirSync(shim)
  const bun = path.join(shim, 'bun')
  fs.writeFileSync(
    bun,
    bunExitCode === 0
      ? '#!/bin/sh\nexit 0\n'
      : '#!/bin/sh\necho "error: blocked by minimum-release-age" >&2\nexit 1\n',
  )
  fs.chmodSync(bun, 0o755)
  return dir
}

const projectWithFailingBun = () => viteProject(1)

function runInit(dir: string): { status: number; out: string } {
  try {
    const out = execFileSync(process.execPath, [CLI, 'init'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PATH: `${path.join(dir, '.bin')}:${process.env.PATH}` },
    })
    return { status: 0, out }
  } catch (e: any) {
    return { status: e.status ?? -1, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }
  }
}

describe('waipoint init', () => {
  it('does not claim success when the install failed', () => {
    // The package manager refusing the install is the common case for a
    // freshly published version (bun's minimum-release-age). Printing "Done."
    // sends the user to add `waipoint()` to a config that cannot resolve it.
    const { status, out } = runInit(projectWithFailingBun())
    expect(out).toContain('install failed')
    expect(out).not.toContain('Done.')
    expect(status).not.toBe(0)
  })

  it('still explains how to get past a bun release-age block', () => {
    const { out } = runInit(projectWithFailingBun())
    expect(out).toContain('minimumReleaseAgeExcludes')
    // the config snippet is still worth showing — it applies once installed
    expect(out).toContain("import waipoint from 'waipoint/vite'")
  })

  it('reports success and exits 0 when the install worked', () => {
    const { status, out } = runInit(viteProject(0))
    expect(out).toContain('Done.')
    expect(out).not.toContain('install failed')
    expect(status).toBe(0)
  })

  it('installs the Claude Code skill even when the install failed', () => {
    const dir = projectWithFailingBun()
    runInit(dir)
    expect(fs.existsSync(path.join(dir, '.claude/skills/waipoint/SKILL.md'))).toBe(true)
  })
})
