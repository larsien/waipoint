import { describe, expect, it } from 'vitest'
import { transformVue } from '../src/vue'

const ROOT = '/proj'
const FILE = '/proj/src/components/PricingCard.vue'

const sfc = (template: string, extra = '') =>
  `<script setup lang="ts">\nconst plan = 'Free'\n</script>\n\n<template>\n${template}\n</template>\n${extra}`

describe('transformVue', () => {
  it('injects data-wp on host elements with the SFC name and absolute line', async () => {
    const out = await transformVue(sfc('  <div>\n    <button>Choose</button>\n  </div>'), FILE, ROOT)
    expect(out!.code).toContain('data-wp="PricingCard@src/components/PricingCard.vue:6"')
    expect(out!.code).toContain('data-wp="PricingCard@src/components/PricingCard.vue:7"')
  })

  it('keeps every line at its original number', async () => {
    const code = sfc('  <div>\n    <span>hi</span>\n  </div>')
    const out = await transformVue(code, FILE, ROOT)
    expect(out!.code.split('\n')).toHaveLength(code.split('\n').length)
  })

  it('skips components, structural tags and script/style blocks', async () => {
    const out = await transformVue(
      sfc(
        '  <template v-if="plan">\n    <MyCard />\n    <base-badge />\n    <p>only this one</p>\n  </template>',
        '\n<style scoped>\n.p { color: red }\n</style>\n',
      ),
      FILE,
      ROOT,
    )
    expect(out!.code.match(/data-wp=/g)).toHaveLength(1)
    expect(out!.code).toContain('<p data-wp=')
  })

  it('leaves an existing data-wp alone', async () => {
    const out = await transformVue(sfc('  <div data-wp="Manual@x.vue:1">x</div>'), FILE, ROOT)
    expect(out).toBeNull()
  })

  it('returns null for a template with no host elements', async () => {
    expect(await transformVue(sfc('  <MyCard />'), FILE, ROOT)).toBeNull()
  })
})
