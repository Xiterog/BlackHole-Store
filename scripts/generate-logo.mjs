import sharp from 'sharp'

const SRC = 'public/images/logo-source.webp'
const OUT = 'public/images/logo-mark.png'
const INK = [23, 23, 23]
const ORANGE = [185, 86, 36]

const { data, info } = await sharp(SRC)
  .removeAlpha()
  .greyscale()
  .raw()
  .toBuffer({ resolveWithObject: true })

const pixels = info.width * info.height
const rgb = Buffer.alloc(pixels * 3)
const histogram = new Array(256).fill(0)

for (let i = 0; i < pixels; i++) {
  const luminance = data[i]
  histogram[luminance]++

  // Isolate the mark from the studio backdrop: everything below the cut is
  // ink, everything above ramps into burnt orange so bevels stay readable.
  let t = (luminance - 88) / 62
  t = Math.min(1, Math.max(0, t))
  t = t * t * (3 - 2 * t)

  rgb[i * 3] = Math.round(INK[0] + (ORANGE[0] - INK[0]) * t)
  rgb[i * 3 + 1] = Math.round(INK[1] + (ORANGE[1] - INK[1]) * t)
  rgb[i * 3 + 2] = Math.round(INK[2] + (ORANGE[2] - INK[2]) * t)
}

// Percentile read-out helps tune the curve if the source artwork changes.
let cumulative = 0
const percentiles = {}
for (let value = 0; value < 256; value++) {
  cumulative += histogram[value]
  for (const p of [10, 50, 80, 95]) {
    if (percentiles[p] === undefined && cumulative >= pixels * (p / 100)) percentiles[p] = value
  }
}

const size = info.width
const mask = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${Math.round(
    size * 0.2,
  )}" fill="#fff"/></svg>`,
)

await sharp(rgb, { raw: { width: size, height: size, channels: 3 } })
  .png()
  .ensureAlpha()
  .composite([{ input: mask, blend: 'dest-in' }])
  .toFile(OUT)

await sharp(OUT).resize(64, 64).png().toFile('public/images/favicon.png')
await sharp(OUT)
  .resize(180, 180)
  .flatten({ background: '#171717' })
  .png()
  .toFile('public/images/apple-touch-icon.png')

console.log('logo generated', { size, percentiles })
