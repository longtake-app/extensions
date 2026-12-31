import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { examineRead } from '../tools/parts/examine.mjs'
import { sizeOfPicture } from '../tools/parts/pictures.mjs'
import { pack } from '../tools/parts/zip.mjs'
import { panel, script } from './samples.mjs'

const problemsOf = (submission, earlier) => examineRead(submission, earlier).problems

describe('extension.json', () => {
  it('passes when it is whole', () => assert.deepEqual(problemsOf(panel()), []))

  const wrong = {
    'a name of ours': { identifier: 'longtake.clock' },
    'no English words': { name: { th: 'Clock' } },
    'letters nobody sees': { name: { en: 'Clo\u202eck' } },
    'an icon that is not there': { icon: 'skull' },
    'a version of another form': { version: 'latest' },
    'a website elsewhere': { website: 'https://example.com' },
    'a file that is not there': { files: ['other.html'] },
    'a field nobody knows': { autorun: true },
    'an address without its right': { addresses: ['https://example.com'] },
  }
  for (const [name, more] of Object.entries(wrong)) {
    it(`does not pass with ${name}`, () => assert.notDeepEqual(problemsOf(panel('', more)), []))
  }

  it('goes up in its version when something changes', () => {
    assert.equal(problemsOf(panel('draw()'), panel()).length, 1)
    assert.deepEqual(problemsOf(panel('draw()', { version: '1.0.1' }), panel()), [])
    assert.deepEqual(problemsOf(panel(), panel()), [])
  })

  it('is refused for a script that asks for the rights of a panel', () => {
    const submission = script()
    submission.manifest.permissions = ['engine']
    assert.equal(problemsOf(submission).length, 1)
  })

  it('takes files from elsewhere only as they were looked through', () => {
    const submission = script()
    const address = 'https://raw.githubusercontent.com/one/two/1.0.0/main.lua'
    submission.listing.downloads = [{ file: 'main.lua', address, checksum: '0'.repeat(64) }]
    submission.files = [{ path: 'main.lua', content: Buffer.from('other'), isFetched: true }]
    assert.equal(problemsOf(submission).length, 1)
  })
})

describe('pictures', () => {
  it('are of one size', () => {
    const picture = Buffer.alloc(30)
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(picture)
    picture.writeUInt32BE(1280, 16)
    picture.writeUInt32BE(720, 20)
    assert.deepEqual(sizeOfPicture(picture), [1280, 720])
    assert.equal(sizeOfPicture(Buffer.from('<svg>')), null)
    const wrong = { ...panel(), icon: picture, pictures: [{ path: '1.png', content: picture }] }
    assert.deepEqual(problemsOf(wrong), ['icon.png is a PNG of 256 by 256'])
  })
})

describe('a package', () => {
  it('is the same every time', () => {
    const files = [{ path: 'one.txt', content: Buffer.from('one') }]
    assert.ok(pack(files).equals(pack(files)))
  })
})
