/** Everything that is looked at in one extension. */
import { join } from 'node:path'

import { findDangers } from './dangers.mjs'
import { fetchDownloads, PROJECT, readData, readSubmission } from './files.mjs'
import { formProblems } from './manifest.mjs'
import { pictureProblems } from './pictures.mjs'

const accepted = readData(join(PROJECT, 'accepted.json'))
const same = (one, other) =>
  JSON.stringify(one.files.map(({ path, content }) => [path, content.toString('base64')])) ===
  JSON.stringify(other.files.map(({ path, content }) => [path, content.toString('base64')]))

const partsOf = (version) => String(version).split('.').map(Number)

function isNewer(version, before) {
  const [one, other] = [partsOf(version), partsOf(before)]
  const place = one.findIndex((part, position) => part !== other[position])
  return place >= 0 && one[place] > other[place]
}

function* versionProblems(submission, earlier) {
  if (!earlier?.manifest || !submission.manifest || same(submission, earlier)) return
  const [version, before] = [submission.manifest.version, earlier.manifest.version]
  if (!isNewer(version, before)) yield `something changed, so the version goes above ${before}`
}

/** What a maintainer let pass holds for the one version they read. */
function acceptedFor({ identifier, manifest }) {
  const { version, names } = accepted.findings[identifier] ?? {}
  return version && version === manifest?.version ? names : []
}

export async function examine(root, identifier, earlierRoot = null) {
  const submission = await fetchDownloads(readSubmission(root, identifier))
  const before = earlierRoot && readSubmission(earlierRoot, identifier)
  const earlier = before?.manifest ? await fetchDownloads(before) : null
  return examineRead(submission, earlier)
}

export function examineRead(submission, earlier = null) {
  const problems = [
    ...formProblems(submission, accepted.reserved),
    ...pictureProblems(submission),
    ...versionProblems(submission, earlier),
  ]
  return { submission, earlier, problems, ...findDangers(submission, earlier, acceptedFor(submission)) }
}
