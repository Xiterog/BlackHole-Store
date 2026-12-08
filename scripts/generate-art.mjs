import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(root, 'public/images')
mkdirSync(outDir, { recursive: true })

const INK = '#171717'
const ORANGE = '#B95624'
const CREAM = '#EDE2CC'

const bg = (light = '#E5D7BC') => `
  <rect width="800" height="800" fill="${light}"/>
  <g stroke="${INK}" stroke-opacity="0.10" stroke-width="1">
    ${Array.from({ length: 8 }, (_, i) => `<line x1="${i * 100}" y1="0" x2="${i * 100}" y2="800"/>`).join('')}
    ${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${i * 100}" x2="800" y2="${i * 100}"/>`).join('')}
  </g>
  <circle cx="400" cy="400" r="286" fill="none" stroke="${INK}" stroke-opacity="0.14" stroke-width="1"/>
  <circle cx="400" cy="400" r="212" fill="none" stroke="${INK}" stroke-opacity="0.09" stroke-width="1" stroke-dasharray="2 8"/>
`

const grain = `
  <g opacity="0.07" fill="${INK}">
    ${Array.from({ length: 90 }, (_, i) => {
      const x = (i * 97 + 43) % 800
      const y = (i * 173 + 61) % 800
      return `<circle cx="${x}" cy="${y}" r="1.1"/>`
    }).join('')}
  </g>
`

function accountArt() {
  return `
  <defs>
    <linearGradient id="portal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${ORANGE}" stop-opacity="0.95"/>
      <stop offset="1" stop-color="${INK}" stop-opacity="0.9"/>
    </linearGradient>
    <linearGradient id="blockTop" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${CREAM}"/>
      <stop offset="1" stop-color="${ORANGE}" stop-opacity="0.55"/>
    </linearGradient>
  </defs>
  <g transform="translate(400 405)">
    <rect x="-118" y="-196" width="236" height="392" rx="118" fill="url(#portal)"/>
    <rect x="-96" y="-174" width="192" height="348" rx="96" fill="${INK}" opacity="0.55"/>
    <g fill="${CREAM}" opacity="0.88">
      <rect x="-52" y="-70" width="18" height="18"/>
      <rect x="-26" y="-96" width="14" height="14"/>
      <rect x="8" y="-118" width="20" height="20"/>
      <rect x="34" y="-58" width="14" height="14"/>
      <rect x="-12" y="-32" width="16" height="16"/>
      <rect x="18" y="4" width="22" height="22"/>
      <rect x="-46" y="18" width="14" height="14"/>
      <rect x="-20" y="52" width="18" height="18"/>
      <rect x="40" y="62" width="12" height="12"/>
    </g>
    <g stroke="${CREAM}" stroke-opacity="0.5" stroke-width="2" fill="none">
      <rect x="-118" y="-196" width="236" height="392" rx="118"/>
    </g>
  </g>
  <g>
    <g transform="translate(214 574)">
      <path d="M0 18 L52 0 L104 18 L104 74 L52 92 L0 74 Z" fill="${INK}"/>
      <path d="M0 18 L52 36 L104 18 M52 36 L52 92" stroke="${CREAM}" stroke-opacity="0.55" stroke-width="2" fill="none"/>
      <path d="M0 18 L52 0 L104 18 L52 36 Z" fill="url(#blockTop)"/>
    </g>
    <g transform="translate(536 208) scale(0.72)">
      <path d="M0 18 L52 0 L104 18 L104 74 L52 92 L0 74 Z" fill="${ORANGE}"/>
      <path d="M0 18 L52 36 L104 18 M52 36 L52 92" stroke="${INK}" stroke-opacity="0.45" stroke-width="2" fill="none"/>
      <path d="M0 18 L52 0 L104 18 L52 36 Z" fill="${CREAM}" opacity="0.65"/>
    </g>
  </g>`
}

function capeArt(p) {
  const { field, emblem, emblemColor, accent, fold } = p
  const wave = p.wave ?? 26
  return `
  <defs>
    <linearGradient id="cloth-${p.slug}" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="${field}"/>
      <stop offset="0.55" stop-color="${field}"/>
      <stop offset="1" stop-color="${INK}" stop-opacity="${p.deep ?? 0.35}"/>
    </linearGradient>
    <clipPath id="clip-${p.slug}">
      <path d="M258 196 Q400 168 542 196 L566 596 Q512 ${616 + wave} 400 ${606 - wave / 2} Q288 ${616 + wave} 234 596 Z"/>
    </clipPath>
  </defs>
  <g>
    <path d="M258 196 Q400 168 542 196 L566 596 Q512 ${616 + wave} 400 ${606 - wave / 2} Q288 ${616 + wave} 234 596 Z"
      fill="url(#cloth-${p.slug})" stroke="${INK}" stroke-width="4"/>
    <g clip-path="url(#clip-${p.slug})" stroke="${fold}" stroke-opacity="0.35" stroke-width="3" fill="none">
      <path d="M320 200 C 300 340 296 470 312 640"/>
      <path d="M400 186 C 392 350 404 500 400 650"/>
      <path d="M480 200 C 502 340 506 480 486 640"/>
      <path d="M370 200 C 358 350 360 500 366 650"/>
      <path d="M440 192 C 446 360 444 500 436 650"/>
    </g>
    <g clip-path="url(#clip-${p.slug})" opacity="0.22" fill="${accent}">
      <path d="M234 520 L566 430 L566 470 L234 566 Z"/>
      <path d="M234 400 L566 320 L566 344 L234 430 Z"/>
    </g>
    <g transform="translate(400 400)">
      ${emblem === 'heart'
        ? `<path d="M0 52 C -62 4 -44 -52 0 -22 C 44 -52 62 4 0 52 Z" fill="${emblemColor}" stroke="${INK}" stroke-width="4"/>`
        : emblem === 'diamond'
        ? `<path d="M0 -62 L54 0 L0 62 L-54 0 Z" fill="${emblemColor}" stroke="${INK}" stroke-width="4"/>
           <path d="M0 -22 L22 0 L0 22 L-22 0 Z" fill="${INK}" opacity="0.55"/>`
        : emblem === 'star'
        ? `<path d="M0 -64 L18 -18 L66 -18 L28 12 L42 60 L0 32 L-42 60 L-28 12 L-66 -18 L-18 -18 Z" fill="${emblemColor}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
        : emblem === 'bolt'
        ? `<path d="M8 -66 L-42 8 L-4 8 L-16 66 L44 -10 L6 -10 Z" fill="${emblemColor}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
        : emblem === 'home'
        ? `<path d="M-58 8 L0 -50 L58 8" fill="none" stroke="${emblemColor}" stroke-width="12" stroke-linecap="round"/>
           <rect x="-38" y="10" width="76" height="52" fill="none" stroke="${emblemColor}" stroke-width="10"/>
           <circle cx="0" cy="36" r="7" fill="${emblemColor}"/>`
        : `<circle cx="0" cy="0" r="62" fill="none" stroke="${emblemColor}" stroke-width="10"/>
           <circle cx="0" cy="0" r="26" fill="${emblemColor}"/>`}
    </g>
    <g fill="none" stroke="${INK}" stroke-width="4">
      <path d="M258 196 Q400 168 542 196"/>
    </g>
    <circle cx="258" cy="196" r="9" fill="${accent}" stroke="${INK}" stroke-width="3"/>
    <circle cx="542" cy="196" r="9" fill="${accent}" stroke="${INK}" stroke-width="3"/>
  </g>`
}

function nitroArt(p) {
  const { variant } = p
  return `
  <defs>
    <linearGradient id="card-${variant}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${INK}"/>
      <stop offset="1" stop-color="#2B2926"/>
    </linearGradient>
  </defs>
  <g transform="rotate(${variant === 2 ? -8 : 6} 400 400)">
    <rect x="196" y="252" width="408" height="296" rx="28" fill="url(#card-${variant})" stroke="${INK}" stroke-width="4"/>
    <rect x="196" y="252" width="408" height="296" rx="28" fill="none" stroke="${CREAM}" stroke-opacity="0.16"/>
    <g fill="${ORANGE}">
      <circle cx="196" cy="548" r="0"/>
    </g>
    <circle cx="512" cy="330" r="72" fill="${ORANGE}" opacity="0.18"/>
    <circle cx="512" cy="330" r="44" fill="${ORANGE}" opacity="0.4"/>
    <path d="M488 366 L536 318 M536 366 L488 318" stroke="${CREAM}" stroke-opacity="0.25" stroke-width="2"/>
    <g transform="translate(280 400)">
      ${variant === 3
        ? `<path d="M-8 -64 L-58 10 L-20 10 L-32 66 L20 -10 L-18 -10 Z" fill="${ORANGE}" stroke="${CREAM}" stroke-width="3" stroke-linejoin="round"/>`
        : `<path d="M-26 -62 L26 -62 L26 -22 L66 -22 L66 26 L26 26 L26 66 L-26 66 L-26 26 L-66 26 L-66 -22 L-26 -22 Z" fill="${ORANGE}" stroke="${CREAM}" stroke-width="3" stroke-linejoin="round"/>`}
    </g>
    <g transform="translate(420 448)">
      <rect x="0" y="0" width="132" height="12" rx="6" fill="${CREAM}" opacity="0.75"/>
      <rect x="0" y="34" width="86" height="12" rx="6" fill="${CREAM}" opacity="0.4"/>
      <rect x="0" y="72" width="108" height="12" rx="6" fill="${CREAM}" opacity="0.22"/>
    </g>
    <g fill="${ORANGE}">
      <circle cx="222" cy="288" r="7"/>
      <circle cx="240" cy="288" r="7" opacity="0.6"/>
      <circle cx="258" cy="288" r="7" opacity="0.3"/>
    </g>
  </g>
  <g stroke="${ORANGE}" stroke-width="5" stroke-linecap="round" opacity="0.9">
    <path d="M170 200 L198 172"/>
    <path d="M640 594 L612 622"/>
    <path d="M624 214 L652 242"/>
  </g>
  ${grain}`
}

const capes = [
  {
    slug: 'copper-cape',
    field: ORANGE,
    emblem: 'diamond',
    emblemColor: CREAM,
    accent: CREAM,
    fold: INK,
    deep: 0.45,
    wave: 18,
    bg: '#E3D4B7',
  },
  {
    slug: 'aurora-cape',
    field: INK,
    emblem: 'circle',
    emblemColor: ORANGE,
    accent: ORANGE,
    fold: ORANGE,
    deep: 0.55,
    wave: 34,
    bg: '#E7DCC7',
  },
  {
    slug: 'home-cape',
    field: CREAM,
    emblem: 'home',
    emblemColor: INK,
    accent: ORANGE,
    fold: INK,
    deep: 0.18,
    wave: 22,
    bg: '#DCCCB0',
  },
  {
    slug: 'builder-cape',
    field: INK,
    emblem: 'diamond',
    emblemColor: ORANGE,
    accent: CREAM,
    fold: CREAM,
    deep: 0.5,
    wave: 12,
    bg: '#E9DFC9',
  },
  {
    slug: 'optifine-cape',
    field: ORANGE,
    emblem: 'star',
    emblemColor: INK,
    accent: INK,
    fold: CREAM,
    deep: 0.4,
    wave: 26,
    bg: '#E2D3B6',
  },
  {
    slug: 'menace-cape',
    field: INK,
    emblem: 'bolt',
    emblemColor: ORANGE,
    accent: ORANGE,
    fold: ORANGE,
    deep: 0.7,
    wave: 40,
    bg: '#E6DAC4',
  },
  {
    slug: 'purple-heart-cape',
    field: '#2B2926',
    emblem: 'heart',
    emblemColor: ORANGE,
    accent: CREAM,
    fold: CREAM,
    deep: 0.6,
    wave: 30,
    bg: '#EADFC9',
  },
]

const svg = (inner, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800" role="img" aria-label="${label}">
  ${inner}
</svg>
`

writeFileSync(resolve(outDir, 'minecraft-account.svg'), svg(`${bg()}<g>${accountArt()}</g>${grain}`, 'Minecraft account'))
writeFileSync(
  resolve(outDir, 'placeholder.svg'),
  svg(`${bg()}<g transform="translate(400 400)" stroke="${INK}" stroke-width="4" fill="none"><rect x="-120" y="-120" width="240" height="240" rx="18"/><path d="M-120 -120 L120 120 M120 -120 L-120 120" opacity="0.25"/></g>`, 'Product image'),
)

for (const cape of capes) {
  writeFileSync(
    resolve(outDir, `${cape.slug}.svg`),
    svg(`${bg(cape.bg)}<g>${capeArt(cape)}</g>${grain}`, `${cape.slug.replace(/-/g, ' ')} illustration`),
  )
}

const nitro = [
  { slug: 'nitro-1-month-gift', variant: 1, bg: '#E6D9C1' },
  { slug: 'nitro-3-month-promo', variant: 2, bg: '#E4D6BC' },
  { slug: 'nitro-3-month-link', variant: 3, bg: '#E9DECA' },
]

for (const item of nitro) {
  writeFileSync(
    resolve(outDir, `${item.slug}.svg`),
    svg(`${bg(item.bg)}<g>${nitroArt(item)}</g>${grain}`, 'Discord Nitro item illustration'),
  )
}

writeFileSync(
  resolve(outDir, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="14" fill="${INK}"/>
  <circle cx="32" cy="32" r="17" fill="none" stroke="${CREAM}" stroke-width="3"/>
  <circle cx="32" cy="32" r="9" fill="${ORANGE}"/>
</svg>
`,
)

console.log('Generated brand artwork in public/images')
