/** Begins an extension from a template: `npm run new -- somebody.clock panel`. */
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { PROJECT, rules } from './parts/files.mjs'

const [identifier, kind = 'panel'] = process.argv.slice(2)
const target = join(PROJECT, 'extensions', identifier ?? '')

function refuse(reason) {
  console.error(`${reason}\nUsage: npm run new -- yourname.extension-name ${rules.kinds.join('|')}`)
  process.exit(1)
}

if (!/^[A-Za-z0-9][\w.-]*$/.test(identifier ?? '')) refuse('Give it a name.')
if (!rules.kinds.includes(kind)) refuse(`There is no kind "${kind}".`)
if (existsSync(target)) refuse(`extensions/${identifier} is there already.`)
cpSync(join(PROJECT, 'template', kind), target, { recursive: true })
const file = join(target, 'files/extension.json')
writeFileSync(file, readFileSync(file, 'utf8').replace('yourname.extension-name', identifier))
console.log(`extensions/${identifier} is ready. Next: npm run check -- ${identifier}`)
# trial
