#!/usr/bin/env node
// Waypoint token benchmark — compares (a) natural-language targeting vs (b) waypoint reference.
// Runs every task once per condition through `claude -p` headless against
// examples/vite-react, then reports median input tokens + turns per condition.
//
// Usage:  node benchmark/run.mjs            (costs real API tokens; ~10 runs)
//         node benchmark/run.mjs --dry      (print the prompts only)
//
// Honest-reporting rule: this measures UI-TARGETING cost only. Do not quote
// results as total-coding-token savings.
//
// Absolute token counts also include whatever the measuring machine's own
// Claude Code config loads (CLAUDE.md, plugins, skills). That overhead is
// identical across both conditions, so the DELTA is the number to quote — the
// absolute figures are only comparable within a single run.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.join(here, '..', 'examples', 'vite-react')
const tasks = JSON.parse(fs.readFileSync(path.join(here, 'tasks.json'), 'utf8'))
const dry = process.argv.includes('--dry')

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}

function runClaude(prompt) {
  // git-clean tree per run so edits don't leak between tasks
  execFileSync('git', ['checkout', '--', '.'], { cwd: appDir })
  const out = execFileSync(
    'claude',
    [
      '-p',
      prompt,
      '--output-format',
      'json',
      '--max-turns',
      '15',
      // headless runs must be able to edit, or every task scores 0 changes
      '--permission-mode',
      'acceptEdits',
      // no --mcp-config given, so this drops MCP tool schemas from the prompt
      '--strict-mcp-config',
    ],
    { cwd: appDir, encoding: 'utf8', timeout: 300_000 },
  )
  const res = JSON.parse(out)
  return {
    inputTokens:
      (res.usage?.input_tokens ?? 0) +
      (res.usage?.cache_read_input_tokens ?? 0) +
      (res.usage?.cache_creation_input_tokens ?? 0),
    turns: res.num_turns ?? 0,
    changed: execFileSync('git', ['diff', '--name-only'], { cwd: appDir, encoding: 'utf8' }).trim(),
  }
}

const conditions = {
  waypoint: (t) => `${t.edit}. Element: ${t.waypoint}`,
  natural: (t) => `${t.edit}. ${t.natural}`,
}

const results = { waypoint: [], natural: [] }
for (const t of tasks) {
  for (const [cond, mkPrompt] of Object.entries(conditions)) {
    const prompt = mkPrompt(t)
    if (dry) {
      console.log(`[${t.id}/${cond}] ${prompt}`)
      continue
    }
    process.stdout.write(`[${t.id}/${cond}] running... `)
    try {
      const r = runClaude(prompt)
      const correct = r.changed.includes(t.expectFile)
      results[cond].push({ ...r, correct })
      console.log(`${r.inputTokens} in-tokens, ${r.turns} turns, correct=${correct}`)
    } catch (e) {
      console.log(`FAILED: ${e.message.split('\n')[0]}`)
    }
  }
}

if (!dry) {
  execFileSync('git', ['checkout', '--', '.'], { cwd: appDir })
  console.log('\n== medians ==')
  const summary = {}
  for (const [cond, rs] of Object.entries(results)) {
    summary[cond] = {
      inputTokens: median(rs.map((r) => r.inputTokens)),
      turns: median(rs.map((r) => r.turns)),
      correct: rs.filter((r) => r.correct).length,
      runs: rs.length,
    }
    const s = summary[cond]
    console.log(
      `${cond.padEnd(9)} input-tokens=${s.inputTokens} turns=${s.turns} ` +
        `success=${s.correct}/${s.runs}`,
    )
  }
  fs.writeFileSync(
    path.join(here, 'results.json'),
    JSON.stringify({ summary, runs: results }, null, 2) + '\n',
  )
  console.log('\nwrote benchmark/results.json')
}
