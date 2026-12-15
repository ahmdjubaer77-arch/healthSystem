import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getMedicineImageStyle } from '../src/utils/medicine-image.js'

test('uses the same image transform for public cards and admin preview', () => {
  assert.deepEqual(getMedicineImageStyle({
    imageZoom: 1.5,
    imagePositionX: 12,
    imagePositionY: -8,
  }), {
    transform: 'translate(12%, -8%) scale(1.5)',
    objectPosition: 'center',
  })
})

test('falls back to centered, non-scaled image values', () => {
  assert.deepEqual(getMedicineImageStyle(), {
    transform: 'translate(0%, 0%) scale(1)',
    objectPosition: 'center',
  })
})
