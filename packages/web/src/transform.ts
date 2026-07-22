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

function waypointBabelPlugin(api: any, opts: { relFile: string }): PluginObj {
  const t = api.types
  const fallback = path
    .basename(opts.relFile)
    .replace(/\.[jt]sx?$/, '')
  return {
    name: 'waypoint-inject',
    visitor: {
      JSXOpeningElement(p: NodePath<any>) {
        const nameNode = p.node.name
        // host elements only: <div>, <button>, <svg> — skip <MyComponent>, <Foo.Bar>
        if (nameNode.type !== 'JSXIdentifier' || !/^[a-z]/.test(nameNode.name)) return
        if (
          p.node.attributes.some(
            (a: any) => a.type === 'JSXAttribute' && a.name.name === 'data-wp',
          )
        )
          return
        const line = p.node.loc?.start.line
        if (!line) return
        const name = componentName(p, fallback)
        p.node.attributes.push(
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
    plugins: [[waypointBabelPlugin, { relFile }]],
    sourceMaps: true,
    retainLines: true,
  })
  if (!result?.code) return null
  return { code: result.code, map: result.map }
}
