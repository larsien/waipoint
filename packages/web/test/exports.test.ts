import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import pkg from '../package.json'

const root = fileURLToPath(new URL('..', import.meta.url))

/** Every "./x": "./dist/y" leaf in the exports map, flattened to its target path. */
function targets(node: unknown, at: string): [string, string][] {
  if (typeof node === 'string') return [[at, node]]
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([k, v]) => targets(v, `${at}.${k}`))
  return []
}

// 1.1.1 shipped exports["./overlay"].types pointing at a dist/overlay.d.ts that the
// build had already deleted — tsup ran its two configs concurrently and config 1's
// `clean` raced config 2's write. A declared path that is not in the tarball is a
// broken install, so assert the whole map against disk.
describe('package exports', () => {
  const all = targets(pkg.exports, 'exports')
  it('declares at least the four public subpaths', () => {
    expect(Object.keys(pkg.exports).sort()).toEqual(
      ['.', './next', './overlay', './turbopack-loader', './vite'],
    )
  })
  it.each(all)('%s -> %s exists', (_at, target) => {
    expect(existsSync(resolve(root, target))).toBe(true)
  })
})
