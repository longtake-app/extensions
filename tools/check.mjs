/**
 * Checks what was handed in: `npm run check`, or `npm run check -- <identifier>` for one.
 *
 * The bot runs it with the tools of this project over the files of a pull request:
 * `--from <folder>` holds them, `--earlier <folder>` what was there before, `--changed <file>` the
 * names of the changed files, and `--report <file>` is where the answer goes.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

import { examine } from './parts/examine.mjs'
import { identifiersIn, PROJECT } from './parts/files.mjs'
import { levelOf, report } from './parts/report.mjs'

const text = { type: 'string' }
const { values, positionals } = parseArgs({
  options: { from: text, earlier: text, changed: text, report: text },
  allowPositionals: true,
})
const root = values.from ?? PROJECT
const changed = values.changed ? readFileSync(values.changed, 'utf8').split(/\r?\n/).filter(Boolean) : null
const EXTENSION = /^extensions\/([^/]+)\//

function wanted() {
  if (positionals.length > 0) return positionals
  if (!changed) return identifiersIn(root)
  const names = changed.map((path) => EXTENSION.exec(path)?.[1]).filter(Boolean)
  return [...new Set(names)].filter((name) => existsSync(join(root, 'extensions', name)))
}

const results = []
for (const identifier of wanted()) results.push(await examine(root, identifier, values.earlier))
const outside = (changed ?? []).filter((path) => !EXTENSION.test(path))
const answer = report(results, outside)
if (values.report) writeFileSync(values.report, answer)
else console.log(answer)
const refused = results.filter((result) => levelOf(result) === 'refused').length
console.log(`${results.length} looked at, ${refused} cannot be taken`)
process.exitCode = refused > 0 ? 1 : 0
