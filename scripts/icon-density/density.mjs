/* Плотность служебных иконок: аудит, нормализация, доводка, контрольный лист.
   Порядок: audit -> normalize -> audit -> refine -> audit -> sheet <png> */
import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import { createRequire } from "node:module"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..")
const STACK = resolve(ROOT, "..")
const require = createRequire(path.join(STACK, "DevCloud", "package.json"))
const sharp = require("sharp")
const DIRS = [path.join(ROOT, "src/lib/libIcons"), path.join(STACK, "DevCloud/src/lib/icons")]
const JSON_PATH = path.join(os.tmpdir(), "icon-audit.json")
/* Метки: крест, плюс, стрелки, точки, грипы, галочки, гамбургер, стоп-квадрат */
const B = new Set([
  "CrossIcon",
  "PlusIcon",
  "ArrowIcon",
  "MoreIcon",
  "Dots",
  "IconGripVerticalLeft",
  "IconGripVerticalDual",
  "MoveVerticalIcon",
  "MessageSent",
  "MenuOpen",
  "StopIcon",
])
/* Logo - бренд, MessageRead - неквадратный viewBox, правится вручную */
const SKIP = new Set(["Logo", "MessageRead"])
const mode = process.argv[2]

const readRows = () => JSON.parse(fs.readFileSync(JSON_PATH, "utf8"))

async function audit() {
  const rows = []
  for (const dir of DIRS) {
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".svelte"))) {
      const src = fs.readFileSync(path.join(dir, f), "utf8")
      const m = src.match(/<svg[\s\S]*<\/svg>/)
      if (!m) continue
      let svg = m[0]
        .replace(/currentColor/g, "#000")
        .replace(/\{\.\.\.props\}/g, "")
        .replace(/\{[^}]*\}/g, "")
      const vb = (svg.match(/viewBox="([^"]+)"/) || [])[1] || "?"
      const sw = (svg.match(/stroke-width="([^"]+)"/) || [])[1] || "-"
      svg = svg.replace(/width="[^"]*"/, 'width="96"').replace(/height="[^"]*"/, 'height="96"')
      if (!/width="96"/.test(svg)) svg = svg.replace("<svg", '<svg width="96" height="96"')
      try {
        const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        let minX = 99,
          minY = 99,
          maxX = -1,
          maxY = -1,
          ink = 0
        for (let y = 0; y < info.height; y++) {
          for (let x = 0; x < info.width; x++) {
            const a = data[(y * info.width + x) * info.channels + 3]
            if (a > 8) {
              ink++
              if (x < minX) minX = x
              if (x > maxX) maxX = x
              if (y < minY) minY = y
              if (y > maxY) maxY = y
            }
          }
        }
        const w = maxX - minX + 1,
          h = maxY - minY + 1
        rows.push({
          icon: f.replace(".svelte", ""),
          src: dir.includes("libIcons") ? "lib" : "app",
          file: path.join(dir, f),
          vb,
          sw,
          bbox: [minX, minY, maxX, maxY],
          box: +(((w + h) / 2 / 96) * 100).toFixed(1),
          cov: +((ink / (96 * 96)) * 100).toFixed(1),
        })
      } catch (e) {
        rows.push({ icon: f.replace(".svelte", ""), src: dir.includes("libIcons") ? "lib" : "app", vb, sw, box: -1, cov: -1, err: e.message.slice(0, 60) })
      }
    }
  }
  rows.sort((a, b) => a.box - b.box)
  fs.writeFileSync(JSON_PATH, JSON.stringify(rows, null, 1))
  for (const r of rows) console.log(`${r.box}%\t${r.cov}%\t${r.vb}\tsw=${r.sw}\t${r.src}\t${r.icon}${r.err ? " ERR " + r.err : ""}`)
}

/* Обёртка transform вписывает глиф в коробку класса, viewBox 24, stroke 1.7 с компенсацией */
function normalize() {
  for (const r of readRows()) {
    if (r.err || SKIP.has(r.icon)) continue
    const m = (r.vb || "").split(/[\s,]+/).map(Number)
    if (m.length !== 4 || m[2] !== m[3]) {
      console.log(`${r.icon}: пропуск (viewBox ${r.vb} не квадратный)`)
      continue
    }
    const vb = m[2]
    const target = B.has(r.icon) ? 14 : 20
    const raw = fs.readFileSync(r.file, "utf8")
    const open = raw.indexOf(">", raw.indexOf("<svg")) + 1
    const close = raw.lastIndexOf("</svg>")
    let inner = raw.slice(open, close)
    const head = raw.slice(0, open)
    const tail = raw.slice(close)
    const r96 = 96 / vb
    const [px0, py0, px1, py1] = r.bbox
    const x0 = px0 / r96,
      y0 = py0 / r96,
      x1 = (px1 + 1) / r96,
      y1 = (py1 + 1) / r96
    const s = (vb * target) / 24 / Math.max(x1 - x0, y1 - y0)
    const outer = 24 / vb
    const k = outer * s
    const tx = outer * (vb / 2 - (s * (x0 + x1)) / 2)
    const ty = outer * (vb / 2 - (s * (y0 + y1)) / 2)
    const hasStroke = /stroke="(?!none)/.test(inner) || /stroke="(?!none)/.test(head)
    if (hasStroke) inner = inner.replace(/stroke-width="([\d.]+)"/g, () => `stroke-width="${(1.7 / k).toFixed(4)}"`)
    const newHead = head.replace(/viewBox="[^"]*"/, 'viewBox="0 0 24 24"')
    const swAttr = hasStroke ? ` stroke-width="${(1.7 / k).toFixed(4)}"` : ""
    fs.writeFileSync(r.file, `${newHead}\n  <g transform="translate(${tx.toFixed(4)} ${ty.toFixed(4)}) scale(${k.toFixed(4)})"${swAttr}>${inner}</g>\n${tail}`)
    console.log(`${r.icon}: класс ${B.has(r.icon) ? "B" : "A"}, vb ${vb}->24, scale ${k.toFixed(3)}`)
  }
}

/* Доводка: точная коробка с учётом итогового stroke 1.7, width 1em, единый stroke-width */
function refine() {
  for (const r of readRows()) {
    if (r.err || SKIP.has(r.icon)) continue
    const raw = fs.readFileSync(r.file, "utf8")
    const m = raw.match(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)"([^>]*)>/)
    if (!m) {
      console.log(`${r.icon}: нет обёртки, пропуск`)
      continue
    }
    const tx = +m[1],
      ty = +m[2],
      k = +m[3]
    const hasStroke = /stroke-width="/.test(m[4])
    const target = B.has(r.icon) ? 14 : 20
    const [px0, py0, px1, py1] = r.bbox
    const maxdim = Math.max(px1 + 1 - px0, py1 + 1 - py0) / 4
    const sw = hasStroke ? 1.7 : 0
    const f = (target - sw) / (maxdim - sw)
    const k2 = k * f
    const tx2 = 12 - f * (12 - tx)
    const ty2 = 12 - f * (12 - ty)
    let out = raw.replace(
      m[0],
      `<g transform="translate(${tx2.toFixed(4)} ${ty2.toFixed(4)}) scale(${k2.toFixed(4)})"${hasStroke ? ` stroke-width="${(1.7 / k2).toFixed(4)}"` : ""}>`,
    )
    if (hasStroke) out = out.replace(/stroke-width="[\d.]+"/g, `stroke-width="${(1.7 / k2).toFixed(4)}"`)
    const open = out.indexOf(">", out.indexOf("<svg")) + 1
    let head = out.slice(0, open)
    head = head.replace(/width="[^"]*"/, 'width="1em"').replace(/height="[^"]*"/, 'height="1em"')
    if (!head.includes('width="1em"')) head = head.replace("<svg", '<svg width="1em" height="1em"')
    fs.writeFileSync(r.file, head + out.slice(open))
    console.log(`${r.icon}: max ${maxdim.toFixed(2)}->${target}, k ${k.toFixed(3)}->${k2.toFixed(3)}`)
  }
}

async function sheet(out) {
  const rows = readRows().filter((r) => !r.err && r.icon !== "Logo")
  const CELL = 76,
    COLS = 8,
    ICON = 40
  const cells = []
  for (const r of rows) {
    let svg = (fs.readFileSync(r.file, "utf8").match(/<svg[\s\S]*<\/svg>/) || [""])[0]
    svg = svg
      .replace(/currentColor/g, "#111")
      .replace(/\{\.\.\.props\}/g, "")
      .replace(/\{[^}]*\}/g, "")
    svg = svg.replace(/width="[^"]*"/, `width="${ICON}"`).replace(/height="[^"]*"/, `height="${ICON}"`)
    if (!svg.includes(`width="${ICON}"`)) svg = svg.replace("<svg", `<svg width="${ICON}" height="${ICON}"`)
    const buf = await sharp(Buffer.from(svg)).resize(ICON, ICON, { fit: "contain", background: "#fff" }).png().toBuffer()
    const label = Buffer.from(
      `<svg width="${CELL}" height="20"><text x="${CELL / 2}" y="14" font-family="Segoe UI,Arial" font-size="10" fill="#333" text-anchor="middle">${r.icon}</text></svg>`,
    )
    cells.push(
      await sharp({ create: { width: CELL, height: CELL, channels: 3, background: "#ffffff" } })
        .composite([
          { input: buf, left: (CELL - ICON) / 2, top: 6 },
          { input: label, left: 0, top: CELL - 22 },
        ])
        .png()
        .toBuffer(),
    )
  }
  const rowsN = Math.ceil(cells.length / COLS)
  await sharp({ create: { width: COLS * CELL, height: rowsN * CELL, channels: 3, background: "#ffffff" } })
    .composite(cells.map((input, i) => ({ input, left: (i % COLS) * CELL, top: Math.floor(i / COLS) * CELL })))
    .png()
    .toFile(out)
  console.log(out, cells.length, "icons")
}

if (mode === "audit") await audit()
else if (mode === "normalize") normalize()
else if (mode === "refine") refine()
else if (mode === "sheet") await sheet(process.argv[3] || path.join(os.tmpdir(), "icons.png"))
else console.log("Режимы: audit | normalize | refine | sheet <png>")
