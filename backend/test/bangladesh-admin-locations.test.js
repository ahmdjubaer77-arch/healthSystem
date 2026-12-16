const { test } = require('node:test')
const assert = require('node:assert/strict')
const locations = require('../src/data/bangladesh-admin-locations.json')
const locationsService = require('../src/services/bangladesh-admin-locations.service')
const hospitalController = require('../src/controllers/hospital.controller')

function invokeController(handler) {
  let statusCode
  let body
  const res = {
    status(code) { statusCode = code; return this },
    json(value) { body = value; return this },
  }
  handler({}, res)
  return { statusCode, body }
}

test('public Bangladesh hierarchy contains all divisions, districts, and upazilas', () => {
  const districts = locations.divisions.flatMap((division) => division.districts)
  const upazilas = districts.flatMap((district) => district.upazilas)

  assert.equal(locations.divisions.length, 8)
  assert.equal(districts.length, 64)
  assert.equal(upazilas.length, 495)
  assert.ok(districts.every((district) => district.upazilas.length > 0))
})

test('administrative hierarchy validates parent-child location combinations', () => {
  assert.equal(locationsService.isValidLocationHierarchy({
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Savar',
  }), true)
  assert.equal(locationsService.isValidLocationHierarchy({
    division: 'Chattogram',
    district: 'Dhaka',
    upazila: 'Savar',
  }), false)
  assert.equal(locationsService.isValidLocationHierarchy({
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Uttara',
  }), false)
  assert.equal(locationsService.isValidLocationHierarchy({ district: 'Dhaka' }), true)
})

test('public hierarchy endpoint returns the nested divisions data', () => {
  const { statusCode, body } = invokeController(hospitalController.getPublicBangladeshAdministrativeLocations)

  assert.equal(statusCode, 200)
  assert.equal(body.success, true)
  assert.equal(body.data.divisions.length, 8)
  assert.equal(body.data.divisions.find((division) => division.name === 'Dhaka')
    .districts.find((district) => district.name === 'Dhaka').upazilas.includes('Savar'), true)
})
