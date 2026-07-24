// Turbopack (and webpack) loader form of the JSX transform.
//
// Turbopack has no equivalent of webpack's entry hook, so the overlay cannot be
// pushed into the client bundle from next.config. Instead every module that
// carries a "use client" directive — the ones that actually reach the browser —
// imports it here; `waipoint init` additionally writes an instrumentation-client
// file so apps made entirely of server components still load the overlay.
//
// Hand-written CommonJS on purpose: loaders are required, not imported, and this
// sidesteps any ESM-default interop guessing between bundlers.
const { transformCode } = require('./dist/transform.cjs')

const USE_CLIENT = /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*(['"])use client\1/

module.exports = function waypointLoader(source) {
  const callback = this.async()
  const options = (typeof this.getOptions === 'function' ? this.getOptions() : this.query) || {}
  const id = this.resourcePath || this.resource || ''

  if (id.includes('node_modules') || !/\.[jt]sx$/.test(id.split('?')[0])) {
    return callback(null, source)
  }
  if (!options.force && process.env.NODE_ENV === 'production') {
    return callback(null, source)
  }

  transformCode(source, id, options.root || process.cwd()).then(
    (result) => {
      if (!result) return callback(null, source)
      const code = USE_CLIENT.test(source)
        ? `${result.code}\nimport "waipoint/overlay";`
        : result.code
      callback(null, code, result.map)
    },
    (err) => callback(err),
  )
}
