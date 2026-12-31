const words = { en: 'Clock' }

function submission(manifest, files, listing = { licence: 'MIT' }) {
  const { identifier } = manifest
  const all = [{ path: 'extension.json', content: Buffer.from(JSON.stringify(manifest)) }, ...files]
  const empty = { unread: [], pictures: [], others: [], icon: null }
  return { identifier, manifest, listing, files: all, ...empty }
}

const common = { version: '1.0.0', name: words, description: words, author: 'Somebody', icon: 'clock' }

export function panel(code = '', more = {}) {
  const identifier = 'example.clock'
  const permissions = ['readPlayback']
  const manifest = { identifier, kind: 'panel', ...common, permissions, files: ['index.html'], ...more }
  return submission(manifest, [
    { path: 'index.html', content: Buffer.from('<script src="panel.js"></script>') },
    { path: 'panel.js', content: Buffer.from(`longtake.onPlayback(draw)\n${code}`) },
  ])
}

export function script(code = '') {
  const manifest = { identifier: 'example.script', kind: 'script', ...common, files: ['main.lua'] }
  return submission(manifest, [{ path: 'main.lua', content: Buffer.from(code) }])
}
