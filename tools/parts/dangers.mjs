/**
 * Looks for what an extension could do to a person or their PC. It finds what is written openly and
 * refuses what cannot be read; it cannot prove that code is good. A person reads it as well.
 */
import { join } from 'node:path'

import { endingOf, PROJECT, readData, rules } from './files.mjs'

const dangers = readData(join(PROJECT, 'dangers.json')).map((danger) => ({
  ...danger,
  pattern: new RegExp(danger.pattern, 'i'),
}))
const SHOWN_LETTERS = 120

/** A remark does nothing. What is refused is refused in a remark too: it has no reason to be there. */
const REMARKS = { lua: /^\s*--(?!\[)/, js: /^\s*\/\// }
const isRemark = (line, path) => REMARKS[endingOf(path)]?.test(line) ?? false

const finding = (name, level, text, more = {}) => ({ name, level, text, ...more })
const strange = (text, path) => finding('strange-file', 'refused', text, { path })

function* fileFindings({ manifest, files, others, listing }) {
  const allowed = rules.endings[manifest.kind] ?? []
  for (const { path, isLink, content } of files) {
    const name = path.split('/').at(-1)
    const isKnown = allowed.includes(endingOf(name)) || rules.filesWithoutEnding.includes(name)
    if (isLink) yield strange('is a link to another place', path)
    else if (!isKnown) yield strange('is of a kind that does not belong here', path)
    else if (rules.codeEndings.includes(endingOf(name)) && content.includes(0)) {
      yield strange('says it is text and is not', path)
    }
  }
  const expected = ['listing.json', 'icon.png', ...rules.filesWithoutEnding]
  for (const { path } of others) {
    if (!expected.includes(path)) yield strange('does not belong here', path)
  }
  const bytes = files.reduce((sum, { content }) => sum + content.length, 0)
  if (bytes > rules.largestBytes.extension) yield finding('size', 'refused', 'it is too large')
  if (files.length > rules.mostFiles) yield finding('size', 'refused', 'it has too many files')
  if (listing.downloads?.length) {
    yield finding('elsewhere', 'reading', 'its files lie with another project, at one version')
  }
}

function* codeFindings({ manifest, files }) {
  for (const { path, content } of files) {
    if (!rules.codeEndings.includes(endingOf(path))) continue
    for (const [number, line] of content.toString('utf8').split(/\r?\n/).entries()) {
      const place = { path, line: number + 1, code: line.trim().slice(0, SHOWN_LETTERS) }
      // Shaders of trained networks have long rows of numbers, and can do nothing but draw.
      if (line.length > rules.longest.codeLine && manifest.kind !== 'effect') {
        yield finding('unreadable', 'refused', 'is packed into lines nobody can read', place)
      }
      for (const { name, level, reach, kinds, pattern, text } of dangers) {
        if (!kinds.includes(manifest.kind) || !pattern.test(line)) continue
        if (level === 'refused' || !isRemark(line, path)) {
          yield finding(name, level, text, { ...place, reach })
        }
      }
    }
  }
}

/** A right that is asked for and not used is one too many. */
function* permissionFindings({ manifest, files }) {
  if (manifest.kind !== 'panel') return
  const isCode = ({ path }) => ['js', 'html'].includes(endingOf(path))
  const code = files
    .filter(isCode)
    .map(({ content }) => content.toString('utf8'))
    .join('\n')
  const { permissions = [], addresses = [] } = manifest
  const uses = (permission) => new RegExp(rules.permissions[permission]).test(code)
  // Offering subtitles can be done with either of two rights, and one of them is enough.
  const isCovered = (permission) => permission === 'readPlayback' && uses('subtitles')
  for (const permission of Object.keys(rules.permissions)) {
    if (!rules.permissions[permission]) continue
    const [isAsked, isUsed] = [permissions.includes(permission), uses(permission)]
    if (isAsked && !isUsed) {
      yield finding('too-much', 'refused', 'asks for a right it never uses', { detail: permission })
    }
    if (!isAsked && isUsed && !isCovered(permission)) {
      yield finding('not-asked', 'refused', 'uses a right it does not ask for', { detail: permission })
    }
  }
  for (const permission of permissions.filter((each) => rules.gravePermissions.includes(each))) {
    const detail = [permission, ...(permission === 'network' ? addresses : [])].join(' ')
    yield finding('grave-permission', 'reading', 'asks for a right that reaches far', { detail })
  }
}

/** What was agreed to for the last version does not hold for more. */
function* growthFindings({ manifest }, earlier, reaches) {
  if (!earlier?.manifest) return
  const reachedBefore = reachesOf([...codeFindings(earlier)])
  const grown = (name) =>
    (manifest[name] ?? []).filter((each) => !(earlier.manifest[name] ?? []).includes(each))
  const news = [
    ...grown('permissions'),
    ...grown('addresses'),
    ...reaches.filter((reach) => !reachedBefore.includes(reach)),
    ...(manifest.kind === earlier.manifest.kind ? [] : [manifest.kind]),
  ]
  if (news.length > 0) {
    const detail = news.join(', ')
    yield finding('grown', 'reading', 'can do more than the version before', { detail })
  }
}

const reachesOf = (findings) =>
  [...new Set(findings.map(({ reach }) => reach).filter(Boolean))].sort()

/** `accepted` are names of findings a maintainer has read and let pass. */
export function findDangers(submission, earlier = null, accepted = []) {
  if (!submission.manifest || !submission.listing) return { findings: [], reaches: [] }
  const all = [
    ...fileFindings(submission),
    ...codeFindings(submission),
    ...permissionFindings(submission),
  ]
  const reaches = reachesOf(all)
  all.push(...growthFindings(submission, earlier, reaches))
  const findings = all.map((each) =>
    each.level === 'refused' && accepted.includes(each.name) ? { ...each, level: 'reading' } : each,
  )
  return { findings, reaches }
}
