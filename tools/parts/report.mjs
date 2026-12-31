/** What the check found, for the person who reads the code after it. */
const SHOWN = 12

/** Handed in by strangers: it is shown as it is and can neither format nor call anybody. */
const quote = (text) => `\`${String(text).replaceAll('`', "'").replace(/[\r\n|]/g, ' ')}\``

const verdicts = {
  refused: '### ⛔ Cannot be taken as it is',
  reading: '### 🔎 Needs a careful reader',
  clear: '### ✅ Nothing noticed',
}

export function levelOf({ problems, findings }) {
  if (problems.length > 0 || findings.some(({ level }) => level === 'refused')) return 'refused'
  return findings.length > 0 ? 'reading' : 'clear'
}

function facts({ submission: { manifest }, earlier, reaches }) {
  const rights = manifest.permissions?.map(quote).join(', ')
  const everything = '**everything a program can do on the PC**'
  const allowed = { panel: rights || 'nothing', effect: 'the picture only', script: everything }
  return [
    ['Kind', quote(manifest.kind)],
    ['Version', `${quote(manifest.version)}${earlier ? `, before ${quote(earlier.manifest?.version)}` : ', new'}`],
    ['Author', quote(manifest.author)],
    ['Is allowed', allowed[manifest.kind] ?? quote('unknown')],
    ...(manifest.addresses?.length ? [['Connects to', manifest.addresses.map(quote).join(', ')]] : []),
    ...(reaches.length ? [['The code reaches', reaches.map(quote).join(', ')]] : []),
  ].map(([name, value]) => `| ${name} | ${value} |`)
}

function lines(findings) {
  const shown = findings.slice(0, SHOWN).map(({ text, path, line, code, detail = code }) => {
    const place = path ? ` (${quote(line ? `${path}:${line}` : path)})` : ''
    return `- ${text}${place}${detail ? `: ${quote(detail)}` : ''}`
  })
  const more = findings.length - SHOWN
  return more > 0 ? [...shown, `- and ${more} more`] : shown
}

export function report(results, outside = []) {
  const parts = results.flatMap((result) => {
    const { submission, problems, findings } = result
    const refused = findings.filter(({ level }) => level === 'refused')
    const reading = findings.filter(({ level }) => level === 'reading')
    return [
      `## ${quote(submission.identifier)}`,
      verdicts[levelOf(result)],
      ...(submission.manifest ? ['', '| | |', '| --- | --- |', ...facts(result)] : []),
      ...(problems.length ? ['', '**To mend**', '', ...problems.map((each) => `- ${quote(each)}`)] : []),
      ...(refused.length ? ['', '**Not allowed**', '', ...lines(refused)] : []),
      ...(reading.length ? ['', '**Read this part with care**', '', ...lines(reading)] : []),
      '',
    ]
  })
  if (outside.length > 0) {
    const changed = outside.slice(0, SHOWN).map((path) => `- ${quote(path)}`)
    parts.push('## ⚠️ Changes more than extensions', '', ...changed, '')
  }
  if (results.length === 0 && outside.length === 0) parts.push('No extension was changed.', '')
  parts.push('_The check finds what is written openly. It cannot prove that code is good, so a person reads it too._')
  return `${parts.join('\n')}\n`
}
