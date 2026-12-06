/* Число без хвоста плавающей точки (0.1 + 0.2 -> 0.3): кратчайшая запись до maxDigits знаков после запятой, иначе округление до maxDigits */
export const roundToClean = (num: number, maxDigits = 2): number => {
  if (Number.isInteger(num)) return num === 0 ? 0 : num
  const cap = Math.max(0, Math.min(10, Math.trunc(maxDigits)))
  for (let digits = 1; digits < cap; digits++) {
    const rounded = Number(num.toFixed(digits))
    if (Math.abs(rounded - num) < 1e-10) return rounded === 0 ? 0 : rounded
  }
  const rounded = Number(num.toFixed(cap))
  return rounded === 0 ? 0 : rounded
}

/* Количество знаков после запятой у шага (0.01 -> 2, 1e-4 -> 4, целое -> 0) */
export const stepDecimals = (step?: number): number => {
  if (typeof step !== "number" || !Number.isFinite(step) || step <= 0 || Number.isInteger(step)) return 0
  const [mantissa, expStr] = step.toExponential().split("e")
  const frac = mantissa.includes(".") ? mantissa.split(".")[1].length : 0
  return Math.max(0, frac - Number(expStr))
}
