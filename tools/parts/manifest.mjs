/** Whether `extension.json` and `listing.json` say everything, and say it in the agreed form. */
import { checksum, isDownloadAddress, rules } from './files.mjs'

const IDENTIFIER = /^[A-Za-z0-9][\w.-]*$/
const VERSION = /^\d+\.\d+\.\d+$/
const ADDRESS = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$|^http:\/\/127\.0\.0\.1:\d+$/
const SHORTCUT = /^((Ctrl|Alt|Shift|Meta)\+)*[A-Z][A-Za-z0-9]+$/
/** Letters that nobody sees, or that turn a line round, make one name look like another. */
const HIDDEN_LETTERS = /[\p{Cc}\p{Cf}]/u
const LISTING_NAMES = ['licence', 'downloads']
const COMMAND_NAMES = ['identifier', 'name', 'icon', 'key']
const MANIFEST_NAMES = [
  ...['identifier', 'version', 'kind', 'name', 'description', 'author', 'icon', 'website'],
  ...['permissions', 'addresses', 'files', 'overlay', 'commands'],
]

const isText = (value) => typeof value === 'string' && value.trim() !== ''

function* unknownNames(what, value, known) {
  for (const name of Object.keys(value)) {
    if (!known.includes(name)) yield `${what} has "${name}", which nobody knows`
  }
}

function* wordProblems(what, words, longest) {
  if (!words || typeof words !== 'object') return yield `${what} is missing`
  if (!isText(words.en)) yield `${what} needs English words ("en")`
  for (const [language, text] of Object.entries(words)) {
    const where = `${what} in "${language}"`
    if (!isText(text)) yield `${where} is empty`
    else if (text.length > longest) yield `${where} is longer than ${longest} letters`
    else if (HIDDEN_LETTERS.test(text.replace(/[\u200c\u200d]/g, ''))) {
      yield `${where} holds letters nobody can see`
    }
  }
}

function* fileProblems({ manifest, files }) {
  const { kind, overlay } = manifest
  const named = Array.isArray(manifest.files) ? manifest.files : []
  if (named.length === 0) yield 'extension.json names no files'
  const held = files.map(({ path }) => path)
  for (const file of [...named, ...(overlay ? [overlay] : [])]) {
    if (!held.includes(file)) yield `extension.json names ${file}, which is not there`
  }
  if (kind === 'panel' && named.length !== 1) yield 'a panel names one page in "files"'
  if (kind !== 'panel' && (manifest.permissions?.length || overlay || manifest.commands?.length)) {
    yield `permissions, an overlay and commands are for panels, and this is "${kind}"`
  }
}

function* panelProblems({ permissions = [], addresses = [], overlay, commands = [] }) {
  for (const permission of permissions) {
    if (!(permission in rules.permissions)) yield `there is no permission "${permission}"`
  }
  const pairs = { network: ['addresses', addresses.length > 0], overlay: ['overlay', !!overlay] }
  pairs.commands = ['commands', commands.length > 0]
  for (const [permission, [name, isUsed]] of Object.entries(pairs)) {
    if (permissions.includes(permission) !== isUsed) {
      yield `the permission "${permission}" and "${name}" belong together`
    }
  }
  for (const address of addresses) {
    if (!ADDRESS.test(address)) yield `"${address}" is not an address such as https://example.com`
  }
  for (const command of commands) {
    const { identifier, name, icon, key: shortcut } = command
    yield* unknownNames('a command', command, COMMAND_NAMES)
    yield* wordProblems(`the command "${identifier}"`, name, rules.longest.name)
    if (!rules.icons.includes(icon)) yield `there is no icon "${icon}"`
    if (shortcut && !SHORTCUT.test(shortcut)) yield `"${shortcut}" is not a shortcut like Ctrl+KeyK`
  }
}

function* listingProblems({ listing, manifest, files }) {
  yield* unknownNames('listing.json', listing, LISTING_NAMES)
  if (!rules.licences.includes(listing.licence)) {
    yield `"${listing.licence}" is not a licence of rules.json`
  }
  const { downloads = [] } = listing
  if (downloads.length > 0 && manifest.kind === 'panel') yield 'a panel brings its files itself'
  for (const { file, address, checksum: expected } of downloads) {
    if (!isDownloadAddress(address)) yield `${address} is not on ${rules.downloadHosts.join(', ')}`
    else if (!address.includes(manifest.version)) yield `${address} does not stand at one version`
    const fetched = files.find((each) => each.path === file && each.isFetched)
    if (fetched?.isMissing) yield `${address} cannot be fetched`
    else if (fetched && checksum(fetched.content) !== expected) {
      yield `${file} is another file than listing.json says: ${checksum(fetched.content)}`
    }
  }
}

function* identityProblems({ identifier, manifest, listing }, reserved) {
  const own = String(manifest.identifier)
  const isReserved = rules.reservedPrefixes.some((prefix) => own.startsWith(prefix))
  if (own !== identifier) yield `the folder is "${identifier}" and the identifier "${own}"`
  if (!IDENTIFIER.test(own) || own.length > rules.longest.identifier) {
    yield `"${own}" is not a usable identifier`
  }
  if (isReserved && !reserved.includes(own)) {
    yield `names that begin with ${rules.reservedPrefixes.join(' or ')} are kept for Longtake`
  }
  // Another project counts its versions as it likes; ours have one form.
  const isElsewhere = (listing.downloads ?? []).length > 0
  if (!isText(manifest.version)) yield 'the version is missing'
  else if (!isElsewhere && !VERSION.test(manifest.version)) yield 'a version looks like 1.2.3'
  if (!isText(manifest.author) || manifest.author.length > rules.longest.author) {
    yield 'the author is missing or too long'
  }
  if (manifest.website && !/^https:\/\/github\.com\/[\w./-]+$/.test(manifest.website)) {
    yield 'the website is the page of a project on github.com'
  }
}

export function* formProblems(submission, reserved) {
  const { manifest, unread } = submission
  if (unread.length > 0) return yield* unread
  yield* unknownNames('extension.json', manifest, MANIFEST_NAMES)
  if (!rules.kinds.includes(manifest.kind)) return yield `there is no kind "${manifest.kind}"`
  yield* identityProblems(submission, reserved)
  yield* wordProblems('the name', manifest.name, rules.longest.name)
  yield* wordProblems('the description', manifest.description, rules.longest.description)
  if (!rules.icons.includes(manifest.icon)) yield `there is no icon "${manifest.icon}"`
  yield* fileProblems(submission)
  if (manifest.kind === 'panel') yield* panelProblems(manifest)
  yield* listingProblems(submission)
}
