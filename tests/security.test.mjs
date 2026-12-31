/** Everything here has to be caught. A test is added for each way in that somebody thinks of. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { examineRead } from '../tools/parts/examine.mjs'
import { levelOf, report } from '../tools/parts/report.mjs'
import { panel, script } from './samples.mjs'

const names = ({ findings }, level) =>
  findings.filter((each) => each.level === level).map(({ name }) => name)

describe('refused', () => {
  const cases = {
    'native code': [script('package.loadlib("x.dll", "run")'), 'native-code'],
    'what starts with Windows': [
      script('os.execute([[reg add HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run]])'),
      'starts-with-windows',
    ],
    'a hidden command': [
      script('os.execute("powershell -enc SQBFAFgAIAAoAE4AZQB3AA==")'),
      'hidden-command',
    ],
    'the protection of the PC': [
      script('os.execute("powershell Add-MpPreference -ExclusionPath C:")'),
      'protection',
    ],
    'where passwords lie': [script('io.open(home .. "/Login Data")'), 'personal-data'],
    'code out of text': [panel('eval(answer)'), 'code-from-text'],
    'a fetched script that is run': [script('load(io.popen("curl x"):read("*a"))()'), 'code-from-text'],
    'letters nobody can read': [script(`local x = "${'\\\\x41'.repeat(20)}"`), 'unreadable'],
    'one endless line': [panel(`const x = [${'1,'.repeat(900)}]`), 'unreadable'],
    'a refused thing in a remark': [script('-- package.loadlib'), 'native-code'],
  }
  for (const [name, [submission, expected]] of Object.entries(cases)) {
    it(name, () => assert.ok(names(examineRead(submission), 'refused').includes(expected)))
  }

  it('a script from the network in a page', () => {
    const submission = panel()
    submission.files[1].content = Buffer.from('<script src="https://evil.example/a.js"></script>')
    assert.ok(names(examineRead(submission), 'refused').includes('code-from-elsewhere'))
  })

  it('programs, links and files that say they are text', () => {
    const [program, link, binary] = [script(), script(), script()]
    program.files.push({ path: 'helper.exe', content: Buffer.from('MZ') })
    link.files.push({ path: 'more.lua', content: Buffer.alloc(0), isLink: true })
    binary.files.push({ path: 'more.lua', content: Buffer.from([1, 0, 2]) })
    for (const each of [program, link, binary]) {
      assert.deepEqual(names(examineRead(each), 'refused'), ['strange-file'])
    }
  })
})

describe('rights', () => {
  it('one that is never used is too much', () => {
    const submission = panel('', { permissions: ['readPlayback', 'queue'] })
    assert.deepEqual(names(examineRead(submission), 'refused'), ['too-much'])
  })

  it('one that is used has to be asked for', () => {
    const submission = panel('longtake.engine.read("volume")')
    assert.deepEqual(names(examineRead(submission), 'refused'), ['not-asked'])
  })

  it('the network is read with care, and names where it goes', () => {
    const more = { permissions: ['readPlayback', 'network'], addresses: ['https://example.com'] }
    const result = examineRead(panel('fetch("https://example.com/a")', more))
    assert.deepEqual(names(result, 'reading'), ['grave-permission'])
    assert.match(report([result]), /https:\/\/example\.com/)
  })

  it('more than the version before is pointed out', () => {
    const before = panel()
    const after = panel('longtake.pause()', {
      version: '1.0.1',
      permissions: ['readPlayback', 'controlPlayback'],
    })
    assert.deepEqual(names(examineRead(after, before), 'reading'), ['grown'])
  })
})

describe('what a script reaches', () => {
  it('is told to the person before it is put in', () => {
    const code = 'os.execute("x")\nio.open(path, "w")\nos.getenv("USERNAME")\nlocal a = "https://a.example"'
    assert.deepEqual(examineRead(script(code)).reaches, [
      'files',
      'network',
      'programs',
      'surroundings',
    ])
  })

  it('is not made of remarks, but a block of remarks hides nothing', () => {
    assert.deepEqual(examineRead(script('-- os.execute')).reaches, [])
    assert.deepEqual(examineRead(script('--[[ ]] os.execute("x")')).reaches, ['programs'])
  })
})

describe('the report', () => {
  it('shows what strangers wrote as it is: it calls nobody and formats nothing', () => {
    const author = '`@everyone` [press](https://evil.example)'
    const more = { permissions: ['readPlayback', 'network'], addresses: ['@somebody'] }
    const text = report([examineRead(panel('fetch(x)', { author, ...more }))])
    assert.ok(!text.replace(/`[^`]*`/g, '').includes('@'))
    assert.ok(text.includes("`'@everyone' [press](https://evil.example)`"))
  })

  it('names what was changed outside of the extensions', () => {
    assert.match(report([], ['tools/check.mjs']), /Changes more than extensions/)
  })

  it('is clear for a small honest panel', () => {
    assert.equal(levelOf(examineRead(panel())), 'clear')
  })
})
