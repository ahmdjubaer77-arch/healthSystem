import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getSafeAroggaProductUrl } from '../src/utils/arogga-url.js'

test('accepts only approved Arogga product URLs', () => {
  assert.equal(
    getSafeAroggaProductUrl('https://www.arogga.com/product/123/napa'),
    'https://www.arogga.com/product/123/napa',
  )
  assert.equal(getSafeAroggaProductUrl('https://arogga.com/product/123/napa'), 'https://arogga.com/product/123/napa')
})

test('rejects arbitrary, insecure, and parameterized URLs', () => {
  assert.equal(getSafeAroggaProductUrl('https://example.com/product/123/napa'), '')
  assert.equal(getSafeAroggaProductUrl('http://www.arogga.com/product/123/napa'), '')
  assert.equal(getSafeAroggaProductUrl('https://www.arogga.com/product/123/napa?ref=1'), '')
  assert.equal(getSafeAroggaProductUrl('https://www.arogga.com/category/medicine'), '')
})
