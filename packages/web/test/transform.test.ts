import { describe, expect, it } from 'vitest'
import { transformCode } from '../src/transform'
import { factory } from '../src/index'

const ROOT = '/proj'
const FILE = '/proj/src/components/Button.tsx'

describe('transformCode', () => {
  it('injects data-wp on host elements with component name and line', async () => {
    const code = [
      'export function LoginButton() {',
      '  return (',
      '    <div>',
      '      <button onClick={go}>Login</button>',
      '    </div>',
      '  )',
      '}',
    ].join('\n')
    const out = await transformCode(code, FILE, ROOT)
    expect(out!.code).toContain('data-wp="LoginButton@src/components/Button.tsx:3"')
    expect(out!.code).toContain('data-wp="LoginButton@src/components/Button.tsx:4"')
  })

  it('tags custom components and member expressions too', async () => {
    const code = 'export const A = () => <Card.Body><MyThing /><span /></Card.Body>'
    const out = await transformCode(code, FILE, ROOT)
    // <Card.Body>, <MyThing> and <span> — a design-system component forwards the
    // prop to whatever host element it renders, so the call site is reachable.
    expect(out!.code.match(/data-wp=/g)).toHaveLength(3)
    expect(out!.code).toContain('A@src/components/Button.tsx:1')
  })

  it('reaches the call site through a polymorphic component (shadcn/Radix)', async () => {
    // The pattern that made a `<Button>` unreachable: the host element is behind
    // a variable tag, so nothing inside button.tsx is a lowercase JSX name.
    const lib = [
      'const Button = React.forwardRef((props, ref) => {',
      '  const Comp = props.asChild ? Slot : "button"',
      '  return <Comp ref={ref} {...props} />',
      '})',
    ].join('\n')
    const libOut = await transformCode(lib, '/proj/src/components/ui/button.tsx', ROOT)
    // <Comp> gets a tag, but it must sit BEFORE {...props} so the call site
    // forwarded from the page overwrites it at runtime.
    expect(libOut!.code).toMatch(/data-wp="[^"]*button\.tsx:3"[\s\S]*\{\.\.\.props\}/)

    const page = [
      'export function DashboardPage() {',
      '  return (',
      '    <div className="flex gap-2">',
      '      <Button variant="destructive">Stop</Button>',
      '    </div>',
      '  )',
      '}',
    ].join('\n')
    const pageOut = await transformCode(page, '/proj/src/pages/dashboard-page.tsx', ROOT)
    expect(pageOut!.code).toContain('data-wp="DashboardPage@src/pages/dashboard-page.tsx:4"')
  })

  it('puts data-wp before a spread so a forwarded call site wins', async () => {
    const code = 'export const Card = (props) => <div className="card" {...props} />'
    const out = await transformCode(code, FILE, ROOT)
    const attrs = out!.code.slice(out!.code.indexOf('<div'))
    expect(attrs.indexOf('data-wp')).toBeLessThan(attrs.indexOf('{...props}'))
  })

  it('never tags a Fragment — React warns on unknown props', async () => {
    const code = [
      'export const A = () => (',
      '  <Fragment>',
      '    <React.Fragment><span /></React.Fragment>',
      '  </Fragment>',
      ')',
    ].join('\n')
    const out = await transformCode(code, FILE, ROOT)
    expect(out!.code.match(/data-wp=/g)).toHaveLength(1) // only <span>
  })

  it('resolves arrow components assigned to variables', async () => {
    const code = 'const Pricing = () => <section>hi</section>\nexport default Pricing'
    const out = await transformCode(code, FILE, ROOT)
    expect(out!.code).toContain('data-wp="Pricing@src/components/Button.tsx:1"')
  })

  it('falls back to file basename outside any function', async () => {
    const code = 'export default <main>top</main>'
    const out = await transformCode(code, FILE, ROOT)
    expect(out!.code).toContain('data-wp="Button@src/components/Button.tsx:1"')
  })

  it('does not duplicate an existing data-wp attribute', async () => {
    const code = 'export const A = () => <div data-wp="Custom@x.tsx:1" />'
    const out = await transformCode(code, FILE, ROOT)
    expect(out!.code.match(/data-wp=/g)).toHaveLength(1)
    expect(out!.code).toContain('Custom@x.tsx:1')
  })

  it('handles class components', async () => {
    const code = [
      'class Header extends React.Component {',
      '  render() { return <header>h</header> }',
      '}',
    ].join('\n')
    const out = await transformCode(code, FILE, ROOT)
    expect(out!.code).toContain('data-wp="Header@src/components/Button.tsx:2"')
  })

  it('emits project-relative posix paths, never absolute', async () => {
    const out = await transformCode('export const A = () => <div />', FILE, ROOT)
    expect(out!.code).not.toContain('/proj/')
    expect(out!.code).toContain('src/components/Button.tsx')
  })
})

describe('plugin guards', () => {
  const hooks = factory({}, {} as any) as any

  it('only includes jsx/tsx outside node_modules', () => {
    expect(hooks.transformInclude('/a/App.tsx')).toBe(true)
    expect(hooks.transformInclude('/a/App.jsx?t=123')).toBe(true)
    expect(hooks.transformInclude('/a/util.ts')).toBe(false)
    expect(hooks.transformInclude('/a/node_modules/lib/x.tsx')).toBe(false)
  })

  it('is serve-only for vite by default, always-on with force', () => {
    expect(hooks.vite.apply).toBe('serve')
    const forced = factory({ force: true }, {} as any) as any
    expect(forced.vite.apply).toBeUndefined()
  })

  it('skips transform when NODE_ENV=production without force', async () => {
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const out = await hooks.transform('export const A = () => <div />', '/a/App.tsx')
      expect(out).toBeNull()
    } finally {
      process.env.NODE_ENV = prev
    }
  })

  it('appends the overlay import after transformed code', async () => {
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'development'
    try {
      const out = await hooks.transform('export const A = () => <div />', '/a/App.tsx')
      expect(out.code.trimEnd().endsWith('import "waipoint/overlay";')).toBe(true)
    } finally {
      process.env.NODE_ENV = prev
    }
  })
})
