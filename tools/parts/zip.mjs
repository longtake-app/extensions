/** Packs files so that the same files always give the same bytes, and with them one SHA-256. */
import { crc32, deflateRawSync } from 'node:zlib'

const [ENTRY, DIRECTORY, END] = [0x04034b50, 0x02014b50, 0x06054b50]
const VERSION = 20
const DEFLATED = 8
const NAMES_ARE_UTF8 = 0x0800
/** The first of January 1980, where the calendar of the format begins. */
const NO_TIME = 0
const FIRST_DAY = 0x21

function numbers(fields) {
  const bytes = Buffer.alloc(fields.reduce((sum, [size]) => sum + size, 0))
  let place = 0
  for (const [size, value] of fields) place = bytes.writeUIntLE(value, place, size)
  return bytes
}

export function pack(files) {
  const [entries, directory] = [[], []]
  let offset = 0
  for (const { path, content } of files) {
    const [name, packed] = [Buffer.from(path), deflateRawSync(content, { level: 9 })]
    const facts = [
      ...[[2, VERSION], [2, NAMES_ARE_UTF8], [2, DEFLATED], [2, NO_TIME], [2, FIRST_DAY]],
      ...[[4, crc32(content)], [4, packed.length], [4, content.length], [2, name.length], [2, 0]],
    ]
    const entry = Buffer.concat([numbers([[4, ENTRY], ...facts]), name, packed])
    const rest = [[2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]
    directory.push(numbers([[4, DIRECTORY], [2, VERSION], ...facts, ...rest]), name)
    entries.push(entry)
    offset += entry.length
  }
  const list = Buffer.concat(directory)
  const count = files.length
  const end = [[4, END], [2, 0], [2, 0], [2, count], [2, count], [4, list.length], [4, offset], [2, 0]]
  return Buffer.concat([...entries, list, numbers(end)])
}
