/* tests/theme.test.mjs - проверка матрицы контраста мастер-цветов и цвета текста --on-* в обеих темах (WCAG 2.1 >= 4.6 и APCA |Lc| >= 60) */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { ACCENT_COLORS } from "../dist/accent.js"

const css = fs.readFileSync(new URL("../src/lib/theme.css", import.meta.url), "utf8")

const parseBlock = (selector) => {
  const match = css.match(new RegExp(`${selector.replace(".", "\\.")}\\s*\\{([\\s\\S]*?)\\n\\}`))
  assert.ok(match, `Блок ${selector} не найден в theme.css`)
  const vars = {}
  for (const [, name, value] of match[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) vars[name] = value.trim()
  return vars
}

const hexToRgb = (hex) => {
  assert.match(hex, /^#[0-9a-f]{6}$/i, `Ожидался #rrggbb, получено: ${hex}`)
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}
const srgbToLin = (c) => {
  const n = c / 255
  return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4)
}
const lum = (hex) => {
  const [r, g, b] = hexToRgb(hex).map(srgbToLin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const wcag = (a, b) => {
  const la = lum(a)
  const lb = lum(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
const apcaY = (hex) => {
  const [r, g, b] = hexToRgb(hex).map((c) => Math.pow(c / 255, 2.4))
  return 0.2126729 * r + 0.7151522 * g + 0.072175 * b
}
const apcaLc = (txt, bg) => {
  let yt = apcaY(txt)
  let yb = apcaY(bg)
  if (yt < 0.022) yt += Math.pow(0.022 - yt, 1.414)
  if (yb < 0.022) yb += Math.pow(0.022 - yb, 1.414)
  if (yb > yt) {
    const s = (Math.pow(yb, 0.56) - Math.pow(yt, 0.57)) * 1.14
    return s < 0.1 ? 0 : (s - 0.027) * 100
  }
  const s = (Math.pow(yb, 0.65) - Math.pow(yt, 0.62)) * 1.14
  return Math.abs(s > -0.1 ? 0 : (s + 0.027) * 100)
}

for (const theme of [".light", ".dark"]) {
  test(`Матрица --on-* и контраст заливок в теме ${theme}`, () => {
    const vars = parseBlock(theme)
    for (const color of ACCENT_COLORS) {
      const fill = vars[`--${color}-accent`] ?? vars[`--${color}-color`]
      const on = vars[`--on-${color}`]
      assert.ok(fill, `${theme}: отсутствует заливка для ${color}`)
      assert.ok(on, `${theme}: отсутствует --on-${color}`)

      const ratio = wcag(on, fill)
      const lc = apcaLc(on, fill)
      assert.ok(ratio >= 4.6, `${theme} ${color}: WCAG ${ratio.toFixed(2)} < 4.6 (${on} на ${fill})`)
      assert.ok(lc >= 60, `${theme} ${color}: APCA Lc ${lc.toFixed(1)} < 60 (${on} на ${fill})`)
    }
    /* Голубой, синий, зелёный, красный, фиолетовый, серый - белый текст; тёмный только у светлых тёплых (orange, yellow) */
    assert.equal(vars["--on-cyan"], "#ffffff")
    assert.equal(vars["--on-orange"], "#10141a")
    assert.equal(vars["--on-yellow"], "#10141a")
  })
}
