import { mkdirSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const currentDir = dirname(fileURLToPath(import.meta.url))
const outputDir = join(currentDir, '..', 'public', 'book-covers')

mkdirSync(outputDir, { recursive: true })

const books = [
  { id: 'b001', titleLines: ['Izinganekwane', 'Tales from the Zulu Heartland'], author: 'Nomvula Dlamini', subtitle: 'FOLK TALES', palette: ['#8B4513', '#5A3825', '#D9B67C', '#FFF7ED'], animal: 'bird', earth: 'hills', mood: 'story' },
  { id: 'b002', titleLines: ['Umthombo Wezibongo', 'Praise Poetry of the Xhosa Nation'], author: 'Sipho Mthembu', subtitle: 'POETRY', palette: ['#2C5F2E', '#183A20', '#D9B67C', '#FFF7ED'], animal: 'bird', earth: 'waves', mood: 'poetry' },
  { id: 'b003', titleLines: ['Die Stilte van', 'die Karoo'], author: 'Elna van der Berg', subtitle: 'FICTION', palette: ['#C4622D', '#8E4320', '#F7E7CF', '#FFF7ED'], animal: 'antelope', earth: 'dunes', mood: 'desert' },
  { id: 'b004', titleLines: ['Moriti wa Motse', 'Shadow of the Village'], author: 'Dineo Khumalo', subtitle: 'HISTORY', palette: ['#4A235A', '#281430', '#D9B67C', '#FFF7ED'], animal: 'goat', earth: 'mountains', mood: 'village' },
  { id: 'b005', titleLines: ['Bagale ba Lefase', 'Warriors of the Earth'], author: 'Kelebogile Setlhare', subtitle: 'FOLK TALES', palette: ['#1B4F72', '#0F2E42', '#D9B67C', '#FFF7ED'], animal: 'lion', earth: 'fire', mood: 'warrior' },
  { id: 'b006', titleLines: ['Vhu Ḽa Vhathu', 'The Humanity of People'], author: 'Murendeni Tshivhase', subtitle: 'PHILOSOPHY', palette: ['#117A65', '#0D4A3F', '#D9B67C', '#FFF7ED'], animal: 'elephant', earth: 'circle', mood: 'ubuntu' },
  { id: 'b007', titleLines: ['Ku Famba hi Ntlawa', 'Walking Together'], author: 'Hlanani Baloyi', subtitle: 'BIOGRAPHY', palette: ['#6E2C00', '#422000', '#D9B67C', '#FFF7ED'], animal: 'cow', earth: 'road', mood: 'journey' },
  { id: 'b008', titleLines: ['Timhaka ta Vito', 'Stories of the Name'], author: 'Ntsakisi Chauke', subtitle: 'FOLK TALES', palette: ['#784212', '#4A2A0D', '#D9B67C', '#FFF7ED'], animal: 'hare', earth: 'stars', mood: 'name' },
  { id: 'b009', titleLines: ['Impepho', 'Sacred Smoke'], author: 'Zanele Mokoena', subtitle: 'HERITAGE', palette: ['#6C3483', '#3D1D4F', '#D9B67C', '#FFF7ED'], animal: 'bird', earth: 'smoke', mood: 'healing' },
  { id: 'b010', titleLines: ['Maatla a Basadi', 'Power of Women'], author: 'Boipelo Ramotswe', subtitle: 'BIOGRAPHY', palette: ['#922B21', '#5E1C16', '#D9B67C', '#FFF7ED'], animal: 'bird', earth: 'sunrise', mood: 'women' },
  { id: 'b011', titleLines: ['The Ndebele Murals', 'Art as Language'], author: 'Thandi Mahlangu', subtitle: 'HERITAGE', palette: ['#F39C12', '#C97A06', '#FFF1D0', '#FFF7ED'], animal: 'bird', earth: 'geometry', mood: 'art' },
  { id: 'b012', titleLines: ['Sibeko sa Sesotho', 'The Taste of Sesotho'], author: 'Palesa Moshoeshoe', subtitle: 'CHILDREN', palette: ['#28B463', '#1E7E44', '#D9B67C', '#FFF7ED'], animal: 'goat', earth: 'garden', mood: 'family' },
  { id: 'b013', titleLines: ['Umuntu Ngumuntu', 'I Am Because We Are'], author: 'Dr. Thabo Nkosi', subtitle: 'PHILOSOPHY', palette: ['#1A5276', '#12354C', '#D9B67C', '#FFF7ED'], animal: 'elephant', earth: 'circle', mood: 'ubuntu' },
  { id: 'b014', titleLines: ['Likhuba la Siswati', 'Sweet Stories in Swati'], author: 'Ntombi Nkambule', subtitle: 'FOLK TALES', palette: ['#7D6608', '#5B4806', '#D9B67C', '#FFF7ED'], animal: 'hare', earth: 'hills', mood: 'story' },
  { id: 'b015', titleLines: ['Mmako wa Pele', 'First Business'], author: 'Kabelo Sithole', subtitle: 'BUSINESS', palette: ['#145A32', '#0E3B21', '#D9B67C', '#FFF7ED'], animal: 'cow', earth: 'fields', mood: 'growth' },
  { id: 'b016', titleLines: ['Inganekwane yeMpumalanga', 'Eastern Stories'], author: 'Sifiso Zwane', subtitle: 'FOLK TALES', palette: ['#784212', '#4D2A0B', '#D9B67C', '#FFF7ED'], animal: 'zebra', earth: 'weave', mood: 'journey' },
  { id: 'b017', titleLines: ['Bua Setswana', 'Speak Tswana'], author: 'Ontlametse Segoe', subtitle: 'ACADEMIC', palette: ['#1F618D', '#133B54', '#D9B67C', '#FFF7ED'], animal: 'bird', earth: 'grid', mood: 'learning' },
  { id: 'b018', titleLines: ['Kuyabuswa', 'Stories of Governance'], author: 'Lungisa Dube', subtitle: 'HISTORY', palette: ['#1A5276', '#103247', '#D9B67C', '#FFF7ED'], animal: 'ox', earth: 'mountains', mood: 'governance' },
  { id: 'b019', titleLines: ['Isizwe Sikhona', 'The Nation Endures'], author: 'Prof. Nokwanda Cele', subtitle: 'HISTORY', palette: ['#6E2C00', '#442000', '#D9B67C', '#FFF7ED'], animal: 'lion', earth: 'sunrise', mood: 'nation' },
  { id: 'b020', titleLines: ['Thito ya Afrika', 'The African Hearth'], author: 'Malesela Ramphele', subtitle: 'HERITAGE', palette: ['#7D3C98', '#4C2461', '#D9B67C', '#FFF7ED'], animal: 'goat', earth: 'fire', mood: 'hearth' },
]

const escapeXml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')

function human(color, x, y, scale = 1, pose = 'stand') {
  const arm =
    pose === 'raise'
      ? `<path d="M-8 8 C-28 -6 -42 -12 -58 -22" /> <path d="M-8 12 C14 4 28 -10 42 -22" />`
      : pose === 'carry'
        ? `<path d="M-8 10 C-26 18 -38 28 -48 42" /> <path d="M-8 12 C8 20 26 24 42 20" />`
        : `<path d="M-8 10 C-26 12 -38 22 -48 32" /> <path d="M-8 12 C12 18 26 28 42 36" />`

  return `
    <g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="0" cy="-48" r="16" fill="${color}" stroke="none" />
      <path d="M0 -30 C-8 -6 -10 14 -8 38" />
      ${arm}
      <path d="M-8 38 C-20 60 -24 82 -32 106" />
      <path d="M-8 38 C4 62 10 84 20 108" />
    </g>
  `
}

function animal(type, color, x, y, scale = 1) {
  const parts = {
    bird: `<path d="M0 10 C18 -8 36 -8 54 10" /><path d="M54 10 C70 -6 88 -6 106 10" /><path d="M16 22 C34 28 48 30 60 22" />`,
    hare: `<ellipse cx="46" cy="40" rx="28" ry="20" fill="${color}" stroke="none" /><ellipse cx="28" cy="14" rx="7" ry="24" fill="${color}" stroke="none" /><ellipse cx="50" cy="12" rx="7" ry="24" fill="${color}" stroke="none" /><circle cx="70" cy="38" r="4" fill="#FFF7ED" stroke="none" />`,
    antelope: `<path d="M0 42 C10 16 30 4 58 6 C82 8 102 22 112 42 C92 48 74 52 56 52 C34 52 16 48 0 42Z" fill="${color}" stroke="none" /><path d="M42 6 L28 -20" /><path d="M66 6 L82 -20" /><path d="M20 42 L10 76" /><path d="M44 44 L40 80" /><path d="M74 44 L78 82" /><path d="M98 42 L102 76" />`,
    elephant: `<ellipse cx="58" cy="38" rx="36" ry="26" fill="${color}" stroke="none" /><circle cx="18" cy="34" r="18" fill="${color}" stroke="none" /><path d="M2 36 C-6 50 -8 66 0 84 C12 78 18 68 20 56" /><path d="M38 56 C48 78 52 94 48 110" /><path d="M68 56 C78 78 82 94 78 110" /><path d="M88 34 C104 34 112 42 112 54" />`,
    cow: `<path d="M6 34 C18 12 42 4 64 6 C86 8 104 20 112 40 C102 48 86 54 62 56 C38 58 18 52 6 34Z" fill="${color}" stroke="none" /><path d="M18 10 L4 -6" /><path d="M96 10 L110 -6" /><path d="M24 50 L18 84" /><path d="M44 52 L42 88" /><path d="M72 52 L76 88" /><path d="M94 48 L98 82" />`,
    goat: `<path d="M8 38 C20 14 40 4 62 6 C82 8 100 20 110 38 C98 46 84 52 62 54 C38 56 18 50 8 38Z" fill="${color}" stroke="none" /><path d="M20 12 L8 -10" /><path d="M92 12 L104 -10" /><path d="M30 48 L22 82" /><path d="M50 50 L48 84" /><path d="M74 50 L78 86" /><path d="M96 46 L100 80" />`,
    lion: `<circle cx="56" cy="38" r="28" fill="${color}" stroke="none" /><circle cx="56" cy="38" r="18" fill="#FFF7ED" fill-opacity="0.18" stroke="none" /><path d="M28 54 C14 68 10 84 14 98" /><path d="M84 54 C100 68 106 84 102 98" /><path d="M22 30 C8 28 0 34 0 46" /><path d="M90 30 C106 28 114 34 114 46" />`,
    fish: `<ellipse cx="50" cy="40" rx="34" ry="18" fill="${color}" stroke="none" /><path d="M82 40 L116 16 L108 40 L116 64 Z" fill="${color}" stroke="none" /><circle cx="34" cy="36" r="3" fill="#FFF7ED" stroke="none" />`,
    zebra: `<path d="M10 40 C20 18 40 8 64 10 C88 12 104 24 112 42 C98 48 82 52 62 54 C38 56 20 50 10 40Z" fill="${color}" stroke="none" /><path d="M16 14 L8 -6" /><path d="M92 14 L100 -6" /><path d="M22 28 L42 56" stroke="#FFF7ED" stroke-opacity="0.25" /><path d="M46 18 L60 58" stroke="#FFF7ED" stroke-opacity="0.25" /><path d="M74 16 L76 58" stroke="#FFF7ED" stroke-opacity="0.25" />`,
    ox: `<path d="M8 34 C18 12 38 4 62 6 C84 8 100 18 112 38 C100 46 84 52 62 54 C38 56 18 50 8 34Z" fill="${color}" stroke="none" /><path d="M24 10 L10 -6" /><path d="M88 10 L102 -6" /><path d="M18 48 L12 82" /><path d="M40 50 L38 86" /><path d="M70 50 L74 86" /><path d="M92 46 L96 82" />`,
  }

  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${parts[type] || parts.bird}</g>`
}

function earth(type, accent, x, y, scale = 1) {
  const shapes = {
    hills: `<path d="M0 120 C80 48 160 48 240 120 S400 192 480 120" fill="none" stroke="${accent}" stroke-width="10" opacity="0.35" /><path d="M36 122 C110 80 162 82 238 122 S360 162 438 122" fill="none" stroke="#FFF7ED" stroke-width="4" opacity="0.18" />`,
    waves: `<path d="M0 90 C40 60 80 60 120 90 S200 120 240 90 S320 60 360 90" fill="none" stroke="${accent}" stroke-width="8" opacity="0.35" /><path d="M20 136 C64 104 106 104 150 136 S240 168 284 136 S360 104 404 136" fill="none" stroke="#FFF7ED" stroke-width="4" opacity="0.2" />`,
    dunes: `<path d="M0 130 C60 104 120 100 180 130 S300 160 360 132 S480 102 540 130" fill="none" stroke="${accent}" stroke-width="10" opacity="0.35" /><path d="M18 166 C90 144 158 144 228 166 S348 188 418 166 S510 142 580 166" fill="none" stroke="#FFF7ED" stroke-width="4" opacity="0.18" />`,
    mountains: `<path d="M0 156 L84 84 L160 156 L240 60 L326 156 L420 96 L504 156" fill="none" stroke="${accent}" stroke-width="10" opacity="0.32" />`,
    fire: `<path d="M54 150 C34 126 36 94 60 74 C74 90 88 102 98 124 C108 92 126 72 144 50 C166 82 170 126 150 150 C134 172 84 176 54 150Z" fill="${accent}" fill-opacity="0.26" stroke="none" /><circle cx="102" cy="88" r="10" fill="#FFF7ED" fill-opacity="0.4" />`,
    circle: `<circle cx="120" cy="112" r="92" fill="none" stroke="${accent}" stroke-width="10" opacity="0.32" /><circle cx="120" cy="112" r="42" fill="#FFF7ED" fill-opacity="0.12" stroke="none" />`,
    road: `<path d="M60 168 C84 120 112 88 140 52 C168 20 194 20 220 52 C246 88 274 120 298 168" fill="none" stroke="${accent}" stroke-width="10" opacity="0.32" /><path d="M150 168 L150 40" stroke="#FFF7ED" stroke-width="4" stroke-dasharray="10 18" opacity="0.28" />`,
    stars: `<path d="M38 28 L44 48 L64 54 L44 60 L38 80 L32 60 L12 54 L32 48 Z" fill="${accent}" fill-opacity="0.5" /><path d="M172 18 L178 38 L198 44 L178 50 L172 70 L166 50 L146 44 L166 38 Z" fill="#FFF7ED" fill-opacity="0.34" />`,
    smoke: `<path d="M48 160 C52 126 76 124 78 94 C82 62 64 54 64 28" fill="none" stroke="${accent}" stroke-width="10" opacity="0.28" /><path d="M118 160 C128 122 150 122 152 92 C154 66 136 58 136 30" fill="none" stroke="#FFF7ED" stroke-width="6" opacity="0.22" />`,
    sunrise: `<circle cx="120" cy="96" r="50" fill="${accent}" fill-opacity="0.24" stroke="none" /><path d="M12 132 C72 86 168 86 228 132" fill="none" stroke="${accent}" stroke-width="10" opacity="0.36" />`,
    geometry: `<path d="M0 42 L60 0 L120 42 L180 0 L240 42 L300 0 L360 42" fill="none" stroke="${accent}" stroke-width="8" opacity="0.34" /><path d="M20 98 L80 58 L140 98 L200 58 L260 98 L320 58 L380 98" fill="none" stroke="#FFF7ED" stroke-width="4" opacity="0.18" />`,
    garden: `<path d="M30 150 C50 110 58 84 60 40" stroke="${accent}" stroke-width="8" opacity="0.28" /><path d="M58 80 C74 66 90 66 104 80" /><path d="M92 76 C104 60 118 60 130 76" /><path d="M120 104 C138 86 154 86 170 104" />`,
    grid: `<path d="M0 30 H240 M0 78 H240 M0 126 H240" stroke="${accent}" stroke-width="6" opacity="0.24" /><path d="M20 0 V160 M84 0 V160 M148 0 V160 M212 0 V160" stroke="#FFF7ED" stroke-width="3" opacity="0.16" />`,
    weave: `<path d="M0 100 C40 72 80 72 120 100 S200 128 240 100 S320 72 360 100" fill="none" stroke="${accent}" stroke-width="8" opacity="0.28" /><path d="M0 48 C40 20 80 20 120 48 S200 76 240 48 S320 20 360 48" fill="none" stroke="#FFF7ED" stroke-width="4" opacity="0.18" />`,
    fields: `<path d="M0 44 C60 24 120 24 180 44 S300 64 360 44" fill="none" stroke="${accent}" stroke-width="8" opacity="0.3" /><path d="M0 88 C60 68 120 68 180 88 S300 108 360 88" fill="none" stroke="#FFF7ED" stroke-width="4" opacity="0.2" /><path d="M0 132 C60 112 120 112 180 132 S300 152 360 132" fill="none" stroke="${accent}" stroke-width="8" opacity="0.18" />`,
  }

  return `<g transform="translate(${x} ${y}) scale(${scale})">${shapes[type] || shapes.hills}</g>`
}

function coverArt(book) {
  const [bg1, bg2, accent, soft] = book.palette
  const titleMarkup = book.titleLines
    .map((line, index) => (index === 0 ? `<tspan x="110" dy="0">${escapeXml(line)}</tspan>` : `<tspan x="110" dy="72">${escapeXml(line)}</tspan>`))
    .join('')

  const illustration = {
    b001: `${human(soft, 160, 760, 1.35, 'raise')}${animal('bird', accent, 500, 520, 1.1)}${earth('hills', accent, 70, 860, 1.15)}`,
    b002: `${human(soft, 190, 770, 1.25, 'carry')}${animal('bird', accent, 490, 500, 1.05)}${earth('waves', accent, 80, 860, 1.15)}`,
    b003: `${human(soft, 180, 770, 1.35, 'stand')}${animal('antelope', accent, 470, 548, 0.9)}${earth('dunes', accent, 60, 860, 1.1)}`,
    b004: `${human(soft, 165, 760, 1.32, 'carry')}${animal('goat', accent, 488, 560, 0.95)}${earth('mountains', accent, 80, 860, 1.1)}`,
    b005: `${human(soft, 164, 752, 1.3, 'raise')}${animal('lion', accent, 466, 540, 0.95)}${earth('fire', accent, 96, 862, 1.15)}`,
    b006: `${human(soft, 140, 748, 1.24, 'stand')}${human(accent, 250, 740, 1.12, 'carry')}${animal('elephant', accent, 452, 532, 0.85)}${earth('circle', accent, 84, 848, 1.12)}`,
    b007: `${human(soft, 130, 752, 1.18, 'carry')}${human(accent, 240, 748, 1.12, 'stand')}${animal('cow', accent, 480, 546, 0.88)}${earth('road', accent, 78, 852, 1.1)}`,
    b008: `${human(soft, 160, 760, 1.2, 'raise')}${animal('hare', accent, 482, 548, 1.0)}${earth('stars', accent, 84, 846, 1.08)}`,
    b009: `${human(soft, 180, 766, 1.18, 'carry')}${animal('bird', accent, 492, 530, 1.0)}${earth('smoke', accent, 84, 846, 1.08)}`,
    b010: `${human(soft, 162, 752, 1.2, 'raise')}${animal('bird', accent, 492, 522, 1.0)}${earth('sunrise', accent, 86, 850, 1.12)}`,
    b011: `${human(soft, 164, 750, 1.18, 'stand')}${animal('bird', accent, 496, 516, 0.98)}${earth('geometry', accent, 86, 848, 1.06)}`,
    b012: `${human(soft, 148, 756, 1.12, 'carry')}${animal('goat', accent, 476, 556, 0.9)}${earth('garden', accent, 88, 848, 1.12)}`,
    b013: `${human(soft, 126, 748, 1.08, 'stand')}${human(accent, 234, 748, 1.08, 'carry')}${human(soft, 344, 748, 1.08, 'raise')}${animal('elephant', accent, 452, 532, 0.82)}${earth('circle', accent, 88, 850, 1.12)}`,
    b014: `${human(soft, 168, 760, 1.2, 'raise')}${animal('hare', accent, 486, 542, 0.98)}${earth('hills', accent, 80, 856, 1.08)}`,
    b015: `${human(soft, 150, 754, 1.16, 'carry')}${animal('cow', accent, 474, 552, 0.88)}${earth('fields', accent, 92, 850, 1.1)}`,
    b016: `${human(soft, 162, 754, 1.18, 'stand')}${animal('zebra', accent, 478, 544, 0.92)}${earth('weave', accent, 82, 848, 1.08)}`,
    b017: `${human(soft, 164, 754, 1.16, 'raise')}${animal('bird', accent, 490, 528, 0.98)}${earth('grid', accent, 82, 848, 1.08)}`,
    b018: `${human(soft, 150, 748, 1.16, 'carry')}${animal('ox', accent, 474, 548, 0.88)}${earth('mountains', accent, 84, 852, 1.08)}`,
    b019: `${human(soft, 164, 752, 1.2, 'raise')}${animal('lion', accent, 470, 536, 0.95)}${earth('sunrise', accent, 84, 850, 1.1)}`,
    b020: `${human(soft, 156, 754, 1.14, 'carry')}${animal('goat', accent, 476, 554, 0.9)}${earth('fire', accent, 88, 856, 1.1)}`,
  }[book.id] || ''

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" role="img" aria-labelledby="title desc">
  <title id="title">${escapeXml(book.titleLines.join(' '))}</title>
  <desc id="desc">Illustrated cover art for ${escapeXml(book.titleLines.join(' '))}</desc>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}" />
      <stop offset="100%" stop-color="${bg2}" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="15%" r="75%">
      <stop offset="0%" stop-color="#FFF7ED" stop-opacity="0.9" />
      <stop offset="68%" stop-color="#FFF7ED" stop-opacity="0.1" />
      <stop offset="100%" stop-color="#FFF7ED" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="panel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFDF8" stop-opacity="0.94" />
      <stop offset="100%" stop-color="#FFFDF8" stop-opacity="0.76" />
    </linearGradient>
  </defs>

  <rect width="800" height="1200" fill="url(#bg)" />
  <rect width="800" height="1200" fill="url(#glow)" />
  <circle cx="634" cy="186" r="170" fill="#FFF7ED" fill-opacity="0.08" />
  <circle cx="150" cy="980" r="220" fill="${accent}" fill-opacity="0.08" />
  <path d="M0 870 C120 790 210 790 318 850 S560 940 800 844 L800 1200 L0 1200 Z" fill="#FFF7ED" fill-opacity="0.06" />
  <path d="M0 920 C160 852 288 862 392 918 S600 994 800 914" fill="none" stroke="#FFF7ED" stroke-opacity="0.12" stroke-width="3" />

  <rect x="60" y="76" width="680" height="1048" rx="42" fill="none" stroke="#FFF7ED" stroke-opacity="0.24" stroke-width="2" />
  <rect x="92" y="92" width="300" height="210" rx="26" fill="url(#panel)" />
  <rect x="92" y="92" width="300" height="8" rx="4" fill="${accent}" />
  <text x="110" y="150" fill="#3B2418" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="700">${titleMarkup}</text>
  <text x="110" y="260" fill="${bg2}" font-family="Inter, Arial, sans-serif" font-size="19" font-weight="600" letter-spacing="3">${escapeXml(book.author.toUpperCase())}</text>
  <text x="110" y="294" fill="${bg2}" font-family="Inter, Arial, sans-serif" font-size="16" letter-spacing="4">${escapeXml(book.subtitle)}</text>

  <g opacity="0.95">${illustration}</g>

  <path d="M92 332 H274" stroke="${accent}" stroke-width="4" stroke-linecap="round" opacity="0.9" />
  <path d="M92 338 H228" stroke="#FFF7ED" stroke-width="2" stroke-linecap="round" opacity="0.5" />
  <text x="92" y="1088" fill="#FFFDF8" font-family="Georgia, 'Times New Roman', serif" font-size="28" letter-spacing="1.8">AMAGOSO DIGITAL LIBRARY</text>
  <text x="92" y="1118" fill="#FFF7ED" font-family="Inter, Arial, sans-serif" font-size="14" letter-spacing="3.5">ILLUSTRATED EDITION</text>
</svg>
  `.trim()
}

for (const book of books) {
  const filePath = join(outputDir, `${book.id}.svg`)
  writeFileSync(filePath, coverArt(book), 'utf8')
}

console.log(`Generated ${books.length} illustrated covers in ${outputDir}`)