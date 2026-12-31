/** Reads what somebody handed in as data. Nothing of it is ever run here. */
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const PROJECT = join(import.meta.dirname, '../..')
export const readData = (file) => JSON.parse(readFileSync(file, 'utf8'))
export const rules = readData(join(PROJECT, 'rules.json'))
export const checksum = (content) => createHash('sha256').update(content).digest('hex')
export const endingOf = (name) => (/\.([^./]+)$/.exec(name)?.[1] ?? '').toLowerCase()

/** Every file below a folder with its path in it, in one order everywhere. */
export function filesIn(folder, inside = '') {
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .sort()
    .flatMap((name) => {
      const [file, path] = [join(folder, name), inside + name]
      const facts = lstatSync(file)
      // A link could lead out of the folder and bring something else in.
      if (facts.isSymbolicLink()) return [{ path, isLink: true, content: Buffer.alloc(0) }]
      if (facts.isDirectory()) return filesIn(file, `${path}/`)
      return [{ path, content: readFileSync(file) }]
    })
}

/** One extension as it was handed in, and why it could not be read when it could not. */
export function readSubmission(root, identifier) {
  const all = filesIn(join(root, 'extensions', identifier))
  const below = (folder) =>
    all
      .filter(({ path }) => path.startsWith(`${folder}/`))
      .map((each) => ({ ...each, path: each.path.slice(folder.length + 1) }))
  const unread = []
  const read = (file) => {
    const held = all.find(({ path }) => path === file)
    if (!held) return void unread.push(`${file} is missing`)
    try {
      return JSON.parse(held.content.toString('utf8'))
    } catch (problem) {
      unread.push(`${file} is not valid JSON: ${problem.message}`)
    }
  }
  return {
    identifier,
    manifest: read('files/extension.json') ?? null,
    listing: read('listing.json') ?? null,
    unread,
    files: below('files'),
    pictures: below('pictures'),
    others: all.filter(({ path }) => !/^(files|pictures)\//.test(path)),
    icon: all.find(({ path }) => path === 'icon.png')?.content ?? null,
  }
}

export function identifiersIn(root) {
  const folder = join(root, 'extensions')
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .filter((name) => lstatSync(join(folder, name)).isDirectory())
    .sort()
}

/** What lies elsewhere at one fixed version, for shaders and scripts of other projects. */
export async function fetchDownloads(submission) {
  for (const { file, address } of submission.listing?.downloads ?? []) {
    if (!isDownloadAddress(address)) continue
    const answer = await fetch(address, { redirect: 'error' }).catch(() => null)
    const content = answer?.ok ? Buffer.from(await answer.arrayBuffer()) : Buffer.alloc(0)
    submission.files.push({ path: file, content, isFetched: true, isMissing: !answer?.ok })
  }
  return submission
}

export function isDownloadAddress(address) {
  if (!URL.canParse(address)) return false
  const { protocol, host, search, hash } = new URL(address)
  return protocol === 'https:' && rules.downloadHosts.includes(host) && !search && !hash
}
