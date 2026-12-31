/** Builds what the program and the website fetch into `output/`: `npm run build`. */
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { examine } from './parts/examine.mjs'
import { checksum, endingOf, identifiersIn, PROJECT, readData, rules } from './parts/files.mjs'
import { levelOf } from './parts/report.mjs'
import { pack } from './parts/zip.mjs'

const OUTPUT = join(PROJECT, 'output')
const SHORT_SUM = 12

function write(path, content) {
  const file = join(OUTPUT, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
  return rules.storeAddress + path
}

/** The name holds a part of the sum: a changed picture has another address and is fetched anew. */
const writePicture = (identifier, name, content, ending) =>
  write(`pictures/${identifier}/${name}-${checksum(content).slice(0, SHORT_SUM)}.${ending}`, content)

function entryOf({ submission, reaches }) {
  const { identifier, manifest, listing, files, pictures, icon, others } = submission
  const { licence, downloads = [] } = listing
  const entry = { manifest, licence, reaches, downloads, package: null }
  if (downloads.length === 0) {
    const licences = others.filter(({ path }) => rules.filesWithoutEnding.includes(path))
    const packed = pack([...files, ...licences])
    const address = write(`packages/${identifier}-${manifest.version}.zip`, packed)
    entry.package = { address, checksum: checksum(packed) }
  }
  entry.icon = icon && writePicture(identifier, 'icon', icon, 'png')
  entry.pictures = pictures.map(({ path, content }, position) =>
    writePicture(identifier, position + 1, content, endingOf(path)),
  )
  return entry
}

/** When the last change was made here, so that nobody is taken back to an older list. */
function madeAt() {
  const answer = execFileSync('git', ['log', '-1', '--format=%cI'], { cwd: PROJECT })
  return new Date(answer.toString().trim()).toISOString()
}

rmSync(OUTPUT, { recursive: true, force: true })
const withdrawn = readData(join(PROJECT, 'withdrawn.json'))
const isWithdrawn = (name) => withdrawn.some(({ identifier }) => identifier === name)
const entries = []
for (const identifier of identifiersIn(PROJECT).filter((name) => !isWithdrawn(name))) {
  const result = await examine(PROJECT, identifier)
  if (levelOf(result) === 'refused') throw new Error(`${identifier} does not pass: npm run check`)
  entries.push(entryOf(result))
  // As they are, for the demonstration on the website.
  if (result.submission.manifest.kind === 'panel') {
    const place = join('extensions', identifier, 'files')
    cpSync(join(PROJECT, place), join(OUTPUT, 'files', identifier), { recursive: true })
  }
}
const { moreSources } = readData(join(PROJECT, 'more-sources.json'))
const catalogue = { format: rules.format, madeAt: madeAt(), moreSources, entries, withdrawn }
write('catalogue.json', `${JSON.stringify(catalogue, null, 2)}\n`)
console.log(`${entries.length} extensions in output/`)
