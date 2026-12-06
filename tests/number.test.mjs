/* tests/number.test.mjs - очистка хвостов float32/float64 и точность шага для Input/Slider/ProgressBar */
import { test } from "node:test"
import assert from "node:assert/strict"
import { roundToClean, stepDecimals } from "../dist/number.js"

test("roundToClean: убирает хвосты float32/float64 и поддерживает 0..10 знаков", () => {
  assert.equal(roundToClean(0.1 + 0.2, 5), 0.3)
  assert.equal(roundToClean(11.920000076293945, 5), 11.92)
  assert.equal(roundToClean(11.923415184020996, 2), 11.92)
  assert.equal(roundToClean(17.969696044921875, 2), 17.97)
  assert.equal(roundToClean(17.969696044921875, 4), 17.9697)
  assert.equal(roundToClean(11.923415, 0), 12)
  assert.equal(Object.is(roundToClean(-0.0001, 2), 0), true)
  assert.equal(Object.is(roundToClean(-0, 2), 0), true)
  assert.equal(roundToClean(0.00023446442442946136, 6), 0.000234)
})

test("stepDecimals: считает знаки после запятой для обычных и экспоненциальных шагов", () => {
  assert.equal(stepDecimals(undefined), 0)
  assert.equal(stepDecimals(1), 0)
  assert.equal(stepDecimals(10), 0)
  assert.equal(stepDecimals(0.1), 1)
  assert.equal(stepDecimals(0.01), 2)
  assert.equal(stepDecimals(0.25), 2)
  assert.equal(stepDecimals(0.0001), 4)
  assert.equal(stepDecimals(1e-6), 6)
  assert.equal(stepDecimals(2.5e-5), 6)
  assert.equal(stepDecimals(-0.1), 0)
})
