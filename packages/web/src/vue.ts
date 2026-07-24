import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import type { TransformResult } from './transform'

/**
 * Vue SFC support. The compiler is NOT a dependency of this package — it is
 * loaded out of the project being built, so the version always matches the Vue
 * the app actually runs.
 *
 * `vue/compiler-sfc` rather than `@vue/compiler-dom`: the latter is only ever an
 * indirect dependency, so under pnpm it is not resolvable from the project root,
 * while `vue/compiler-sfc` is a subpath export of `vue` itself.
 */
const compilerCache = new Map<string, Promise<any | null>>()
let warnedMissing = false

function loadCompiler(root: string): Promise<any | null> {
  let p = compilerCache.get(root)
  if (!p) {
    p = (async () => {
      try {
        const req = createRequire(path.join(root, 'package.json'))
        return await import(pathToFileURL(req.resolve('vue/compiler-sfc')).href)
      } catch {
        // resolving from this package covers linked/monorepo setups and tests
        return await import('vue/compiler-sfc').catch(() => null)
      }
    })()
    compilerCache.set(root, p)
  }
  return p.then((mod) => {
    if (!mod && !warnedMissing) {
      warnedMissing = true
      console.warn(
        `[waipoint] .vue files are skipped: could not resolve vue/compiler-sfc from ${root}.`,
      )
    }
    return mod
  })
}

/** insert text at byte offsets, back to front so earlier offsets stay valid */
function insertAt(source: string, edits: Array<{ at: number; text: string }>): string {
  let out = source
  for (const e of [...edits].sort((a, b) => b.at - a.at)) {
    out = out.slice(0, e.at) + e.text + out.slice(e.at)
  }
  return out
}

/**
 * A tag renders a plain DOM element rather than a component. Vue resolves
 * capitalized and dashed tags as components, and these built-ins render nothing
 * of their own.
 */
const STRUCTURAL = new Set([
  'template',
  'slot',
  'component',
  'transition',
  'transition-group',
  'keep-alive',
  'teleport',
  'suspense',
])
function isHostTag(tag: string): boolean {
  return !STRUCTURAL.has(tag) && /^[a-z][a-z0-9]*$/.test(tag)
}

export async function transformVue(
  code: string,
  id: string,
  root: string,
): Promise<TransformResult | null> {
  const compiler = await loadCompiler(root)
  if (!compiler) return null

  const file = id.split('?')[0]
  const relFile = path.relative(root, file).split(path.sep).join('/')
  // one SFC is one component, so the filename is the name worth reporting
  const name = path.basename(file).replace(/\.vue$/, '')

  let template: any
  try {
    template = compiler.parse(code).descriptor?.template
  } catch {
    return null // let the real Vue compiler report the syntax error
  }
  // template.ast keeps offsets and lines absolute to the whole SFC, which is
  // exactly what the reference has to point at
  if (!template?.ast) return null

  const edits: Array<{ at: number; text: string }> = []
  const walk = (node: any) => {
    // NodeTypes.ELEMENT === 1
    if (
      node.type === 1 &&
      isHostTag(node.tag) &&
      !node.props?.some((p: any) => p.name === 'data-wp' || p.arg?.content === 'data-wp')
    ) {
      edits.push({
        at: node.loc.start.offset + 1 + node.tag.length,
        text: ` data-wp="${name}@${relFile}:${node.loc.start.line}"`,
      })
    }
    node.children?.forEach?.(walk)
    // v-if / v-else branches hang off the node instead of children
    node.branches?.forEach?.(walk)
  }
  template.ast.children?.forEach(walk)

  if (!edits.length) return null
  // attributes go in inline, so every line keeps its original number and there
  // is nothing for a source map to describe
  return { code: insertAt(code, edits), map: null }
}
