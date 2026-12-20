// Hand-rolled minimal PDF writer (no external deps) — produces original, non-infringing
// placeholder reading content generated from each book's own seed metadata.
import { mkdirSync, writeFileSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const currentDir = dirname(fileURLToPath(import.meta.url))
const seedPath = join(currentDir, '..', 'src', 'data', 'seed.ts')
const outputDir = join(currentDir, '..', 'public', 'book-pdfs')
mkdirSync(outputDir, { recursive: true })

// Parse the BOOKS array out of seed.ts without needing a TS toolchain.
const seedSource = readFileSync(seedPath, 'utf8').replace(/\r\n/g, '\n')
const booksBlockMatch = seedSource.match(/export const BOOKS: Book\[\] = (\[[\s\S]*?\n\])\n/)
if (!booksBlockMatch) throw new Error('Could not locate BOOKS array in seed.ts')

function extractField(objSrc, field) {
  const re = new RegExp(`${field}:\\s*'((?:[^'\\\\]|\\\\.)*)'`)
  const m = objSrc.match(re)
  return m ? m[1].replace(/\\'/g, "'") : null
}

function extractTags(objSrc) {
  const m = objSrc.match(/tags:\s*\[([^\]]*)\]/)
  if (!m) return []
  return m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean)
}

const objectSources = booksBlockMatch[1].split(/\n  \{/).slice(1).map((s) => '{' + s)

const books = objectSources.map((src) => ({
  id: extractField(src, 'id'),
  title: extractField(src, 'title'),
  author: extractField(src, 'author'),
  language: extractField(src, 'language'),
  genre: extractField(src, 'genre'),
  description: extractField(src, 'description'),
  publisher: extractField(src, 'publisher'),
  tags: extractTags(src),
}))

const escapePdfText = (text) => text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')

function wrapText(text, maxChars) {
  const words = text.split(/\s+/)
  const lines = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length > maxChars) {
      if (current) lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  return lines
}

function chapterParagraphs(book, chapterIndex) {
  const themes = book.tags.length ? book.tags.join(', ') : book.genre.toLowerCase()
  return [
    `Chapter ${chapterIndex}`,
    book.description,
    `Throughout this chapter, ${book.author} returns to the themes of ${themes}, ` +
      `drawing on the ${book.language} storytelling tradition that defines ${book.title}. ` +
      `Readers are invited to sit with these ideas as they unfold across the pages that follow.`,
    `Published by ${book.publisher}, this ${book.genre.toLowerCase()} work continues to resonate ` +
      `with readers seeking stories rooted in community, memory, and place.`,
  ]
}

// Build a simple text-only PDF (Helvetica/Courier base-14 fonts, no embedding needed).
function buildPdf(pages) {
  const objects = []
  const fontObjNum = 1
  objects[fontObjNum] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'

  const pageObjNums = []
  const contentObjNums = []
  let nextObjNum = 2

  for (const page of pages) {
    let stream = 'BT\n'
    let firstLine = true
    for (const line of page) {
      stream += `/F1 ${line.size} Tf\n`
      if (firstLine) {
        stream += `50 742 Td\n`
        firstLine = false
      } else {
        stream += `0 ${-line.leading} Td\n`
      }
      stream += `(${escapePdfText(line.text)}) Tj\n`
    }
    stream += 'ET'

    const contentObjNum = nextObjNum++
    objects[contentObjNum] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    contentObjNums.push(contentObjNum)

    const pageObjNum = nextObjNum++
    pageObjNums.push(pageObjNum)
  }

  const pagesObjNum = nextObjNum++
  pageObjNums.forEach((pageObjNum, i) => {
    objects[pageObjNum] =
      `<< /Type /Page /Parent ${pagesObjNum} 0 R /MediaBox [0 0 612 792] ` +
      `/Resources << /Font << /F1 ${fontObjNum} 0 R >> >> /Contents ${contentObjNums[i]} 0 R >>`
  })
  objects[pagesObjNum] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>`

  const catalogObjNum = nextObjNum++
  objects[catalogObjNum] = `<< /Type /Catalog /Pages ${pagesObjNum} 0 R >>`

  const totalObjects = nextObjNum - 1
  let pdf = '%PDF-1.4\n'
  const offsets = new Array(totalObjects + 1).fill(0)
  for (let n = 1; n <= totalObjects; n++) {
    offsets[n] = Buffer.byteLength(pdf, 'latin1')
    pdf += `${n} 0 obj\n${objects[n]}\nendobj\n`
  }
  const xrefStart = Buffer.byteLength(pdf, 'latin1')
  pdf += `xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`
  for (let n = 1; n <= totalObjects; n++) {
    pdf += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${totalObjects + 1} /Root ${catalogObjNum} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  return pdf
}

const MAX_CHARS = 78
const BODY_LEADING = 15
const TITLE_LEADING = 26

for (const book of books) {
  if (!book.id) continue

  const pages = []

  // Cover / title page
  const coverLines = []
  coverLines.push(...wrapText(book.title, 40).map((t, i) => ({ text: t, size: 22, leading: i === 0 ? 0 : TITLE_LEADING })))
  coverLines.push({ text: `by ${book.author}`, size: 14, leading: 34 })
  coverLines.push({ text: `${book.genre} · ${book.language}`, size: 11, leading: 24 })
  coverLines.push({ text: `${book.publisher}`, size: 11, leading: 18 })
  pages.push(coverLines)

  // Chapters
  for (let c = 1; c <= 6; c++) {
    const paragraphs = chapterParagraphs(book, c)
    const lines = []
    paragraphs.forEach((para, pi) => {
      const isHeading = pi === 0
      const wrapped = wrapText(para, MAX_CHARS)
      wrapped.forEach((text, li) => {
        lines.push({
          text,
          size: isHeading ? 16 : 11,
          leading: lines.length === 0 ? 0 : isHeading ? TITLE_LEADING : li === 0 ? BODY_LEADING + 6 : BODY_LEADING,
        })
      })
    })
    pages.push(lines)
  }

  const pdf = buildPdf(pages)
  writeFileSync(join(outputDir, `${book.id}.pdf`), pdf, 'latin1')
}

console.log(`Generated ${books.length} book PDFs in ${outputDir}`)
