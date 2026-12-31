const MINUTE = 60
const JUMPS = [-5, -1, 1, 5]
const PARTS = [0, 0.25, 0.5, 0.75]
const TIME = /^\d{1,3}(:\d{1,2}){0,2}$/

const element = (identifier) => document.getElementById(identifier)
const twoDigits = (number) => String(number).padStart(2, '0')

let book = words.en
let playback = { position: 0, duration: 0 }

function asTime(seconds) {
  const whole = Math.floor(seconds)
  const [hours, minutes] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60]
  const rest = twoDigits(whole % 60)
  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${rest}` : `${minutes}:${rest}`
}

/** `1:02:30` and `62:30` are read as they stand, and `45` is a minute. Null for anything else. */
function readTime(text) {
  const plain = text.trim()
  if (!TIME.test(plain)) return null
  const parts = plain.split(':').map(Number)
  if (parts.slice(1).some((part) => part >= 60)) return null
  if (parts.length === 1) return parts[0] * MINUTE
  return parts.reduce((sum, part) => sum * 60 + part, 0)
}

const goTo = (seconds) => longtake.seek(Math.min(Math.max(0, seconds), playback.duration))

function draw() {
  const wanted = readTime(element('time').value)
  const isTooLate = wanted !== null && wanted >= playback.duration
  const answer = isTooLate
    ? book.tooLate.replace('{time}', asTime(playback.duration))
    : book.goesTo.replace('{time}', asTime(wanted ?? 0))
  element('position').textContent = asTime(playback.position)
  element('duration').textContent = `/ ${asTime(playback.duration)}`
  element('hint').textContent = wanted === null ? book.hint : answer
  element('go').disabled = wanted === null || isTooLate
}

function drawButtons(place, choices) {
  const buttons = choices.map(([text, press]) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = text
    button.onclick = press
    return button
  })
  element(place).replaceChildren(...buttons)
}

function drawWords() {
  element('go').textContent = book.go
  element('time').ariaLabel = book.label
  element('jumpTitle').textContent = book.jump
  element('partTitle').textContent = book.part
  const jumps = JUMPS.map((count) => [
    book.minutes.replace('{count}', count > 0 ? `+${count}` : `−${-count}`),
    () => goTo(playback.position + count * MINUTE),
  ])
  const parts = PARTS.map((part) => [
    part === 0 ? book.begin : `${part * 100}%`,
    () => goTo(playback.duration * part),
  ])
  drawButtons('jumps', jumps)
  drawButtons('parts', parts)
  draw()
}

element('time').oninput = draw
element('form').onsubmit = (event) => {
  event.preventDefault()
  const wanted = readTime(element('time').value)
  if (wanted === null || wanted >= playback.duration) return
  void goTo(wanted)
  element('time').value = ''
  draw()
}
longtake.onPlayback((news) => {
  playback = news
  draw()
})
window.addEventListener('longtake-ready', ({ detail }) => {
  book = words[detail.language] ?? words.en
  drawWords()
})
drawWords()
