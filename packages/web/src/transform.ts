import { transformAsync, type PluginObj, type NodePath } from '@babel/core'
import path from 'node:path'

export interface TransformResult {
  code: string
  map: any
}

/** `Button@src/components/Button.tsx:128` — attr value; overlay renders it as `Button @ src/...:128` */
function payload(name: string, relFile: string, line: number): string {
  return `${name}@${relFile}:${line}`
}

/** nearest enclosing component name: function decl > var-assigned fn/arrow > class > file basename */
function componentName(p: NodePath, fallback: string): string {
  let fn: NodePath | null = p.getFunctionParent()
  while (fn) {
    const node = fn.node as any
    if (node.id?.name) return node.id.name
    const parent = fn.parentPath
    if (parent?.isVariableDeclarator() && (parent.node.id as any).name) {
      return (parent.node.id as any).name
    }
    if (fn.isClassMethod() || fn.isClassProperty()) {
      const cls = fn.findParent((x) => x.isClassDeclaration() || x.isClassExpression())
      const clsName = (cls?.node as any)?.id?.name
      if (clsName) return clsName
    }
    fn = fn.getFunctionParent()
  }
  return fallback
}

/**
 * `<Fragment>` / `<React.Fragment>` accept only `key` and `children`; anything
 * else makes React log "Invalid prop supplied to React.Fragment". `<>` is a
 * JSXFragment node and never reaches the visitor at all.
 */
function isFragment(nameNode: any): boolean {
  if (nameNode.type === 'JSXIdentifier') return nameNode.name === 'Fragment'
  if (nameNode.type === 'JSXMemberExpression') {
    return nameNode.property?.name === 'Fragment'
  }
  return false
}

function waipointBabelPlugin(api: any, opts: { relFile: string }): PluginObj {
  const t = api.types
  const fallback = path
    .basename(opts.relFile)
    .replace(/\.[jt]sx?$/, '')
  return {
    name: 'waipoint-inject',
    visitor: {
      JSXOpeningElement(p: NodePath<any>) {
        const nameNode = p.node.name
        // Host elements (<div>, <button>) AND components (<Button>, <Card.Body>).
        //
        // Tagging components is what makes design-system code reachable. A
        // polymorphic component renders its host through a variable tag —
        // shadcn/Radix `const Comp = asChild ? Slot : "button"` — so there is no
        // lowercase JSX name anywhere in the file and the rendered <button>
        // carries no reference. The overlay then walks up to the nearest tagged
        // ancestor, which is whatever layout div happens to wrap it.
        //
        // As a prop on the call site, `data-wp` rides `{...props}` down to the
        // real host element, and it lands last so it wins over any tag the
        // component put on its own host — the call site is the line worth
        // opening. A component that does not forward props drops it, which is
        // exactly the behaviour we had before.
        //
        // <svg:use> (JSXNamespacedName) stays out: rare, and it is a host
        // element whose parent chain already resolves.
        if (nameNode.type !== 'JSXIdentifier' && nameNode.type !== 'JSXMemberExpression') return
        if (isFragment(nameNode)) return
        if (
          p.node.attributes.some(
            (a: any) => a.type === 'JSXAttribute' && a.name.name === 'data-wp',
          )
        )
          return
        const line = p.node.loc?.start.line
        if (!line) return
        const name = componentName(p, fallback)
        // unshift, never push: JSX resolves attributes left to right, so putting
        // ours first lets a later `{...props}` overwrite it. That is what makes
        // a forwarded call-site reference win over the tag the component put on
        // its own host element — `<Button>` in a page resolves to the page, not
        // to the design system's button.tsx. With no spread the position makes
        // no difference.
        p.node.attributes.unshift(
          t.jsxAttribute(
            t.jsxIdentifier('data-wp'),
            t.stringLiteral(payload(name, opts.relFile, line)),
          ),
        )
      },
    },
  }
}

export async function transformCode(
  code: string,
  id: string,
  root: string,
): Promise<TransformResult | null> {
  // strip vite query suffixes like ?t=123
  const file = id.split('?')[0]
  const relFile = path.relative(root, file).split(path.sep).join('/')
  const isTS = /\.tsx$/.test(file)
  const result = await transformAsync(code, {
    filename: file,
    babelrc: false,
    configFile: false,
    parserOpts: {
      sourceType: 'module',
      plugins: ['jsx', ...(isTS ? (['typescript'] as const) : [])],
    },
    plugins: [[waipointBabelPlugin, { relFile }]],
    sourceMaps: true,
    retainLines: true,
  })
  if (!result?.code) return null
  return { code: result.code, map: result.map }
}
