/** The size of a picture is read from its first bytes, so that no picture has to be opened. */
import { endingOf, rules } from './files.mjs'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const START_OF_FRAME = [0xc0, 0xc1, 0xc2, 0xc3]

export function sizeOfPicture(content) {
  if (content.length >= 24 && content.subarray(0, 8).equals(PNG)) {
    return [content.readUInt32BE(16), content.readUInt32BE(20)]
  }
  if (content.length < 4 || content.readUInt16BE(0) !== 0xffd8) return null
  for (let place = 2; place + 9 < content.length; ) {
    if (content[place] !== 0xff) return null
    if (START_OF_FRAME.includes(content[place + 1])) {
      return [content.readUInt16BE(place + 7), content.readUInt16BE(place + 5)]
    }
    place += 2 + content.readUInt16BE(place + 2)
  }
  return null
}

const isOfSize = (content, wanted) => sizeOfPicture(content)?.join() === wanted.join()

export function* pictureProblems({ icon, pictures }) {
  const { iconSize, pictureSize, largestBytes, mostPictures } = rules
  if (icon && !isOfSize(icon, iconSize)) yield `icon.png is a PNG of ${iconSize.join(' by ')}`
  if (icon && icon.length > largestBytes.icon) yield 'icon.png is too large'
  if (pictures.length > mostPictures) yield `there may be ${mostPictures} pictures`
  for (const { path, content } of pictures) {
    const isPicture = ['png', 'jpg'].includes(endingOf(path)) && isOfSize(content, pictureSize)
    if (!isPicture) yield `pictures/${path} is a PNG or JPG of ${pictureSize.join(' by ')}`
    if (content.length > largestBytes.picture) yield `pictures/${path} is too large`
  }
}
