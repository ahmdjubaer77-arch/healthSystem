const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  buildOverpassQuery,
  calculateDistanceKm,
  fetchOsmFacilities,
  normalizeOsmElement,
  sortNearbyHospitalsByDistance,
} = require('../src/services/nearby-hospital.service')
const hospitalController = require('../src/controllers/hospital.controller')

function invokeController(handler, req) {
  let statusCode
  let body
  const res = {
    status(code) { statusCode = code; return this },
    json(value) { body = value; return this },
  }
  return handler(req, res, (error) => { throw error }).then(() => ({ statusCode, body }))
}

test('calculates distance in kilometers using geographic coordinates', () => {
  const distance = calculateDistanceKm(23.8103, 90.4125, 23.8103, 90.4225)
  assert.ok(distance > 1)
  assert.ok(distance < 1.2)
})

test('sorts nearby hospital results by increasing actual distance', () => {
  const sorted = sortNearbyHospitalsByDistance([
    { id: 'far', distanceKm: 8.4 },
    { id: 'near', distanceKm: 0.6 },
    { id: 'middle', distanceKm: 4.1 },
  ])
  assert.deepEqual(sorted.map(({ id }) => id), ['near', 'middle', 'far'])
})

test('normalizes hospital OSM tags and keeps unknown facts unset', () => {
  const hospital = normalizeOsmElement({
    type: 'node',
    id: 4321,
    lat: 23.81,
    lon: 90.41,
    tags: {
      amenity: 'hospital',
      name: 'Community Hospital',
      'name:bn': 'কমিউনিটি হাসপাতাল',
      'addr:district': 'Dhaka',
      phone: '+880 2 1234567',
      website: 'https://hospital.example',
      opening_hours: 'Mo-Fr 09:00-17:00',
      emergency: 'yes',
      'healthcare:speciality': 'cardiology; surgery',
    },
  })

  assert.equal(hospital.sourceId, 'node/4321')
  assert.equal(hospital.source, 'OSM')
  assert.equal(hospital.verificationStatus, 'UNVERIFIED')
  assert.equal(hospital.nameBn, 'কমিউনিটি হাসপাতাল')
  assert.equal(hospital.address, 'Dhaka')
  assert.equal(hospital.phone, '+880 2 1234567')
  assert.equal(hospital.website, 'https://hospital.example')
  assert.equal(hospital.openingHours, 'Mo-Fr 09:00-17:00')
  assert.equal(hospital.emergencyAvailable, true)
  assert.equal(hospital.emergencyStatusKnown, true)
  assert.deepEqual(hospital.services, ['cardiology', 'surgery'])
})

test('does not classify unrelated health facilities and labels missing names accurately', () => {
  assert.equal(normalizeOsmElement({
    type: 'node',
    id: 1,
    lat: 23.8,
    lon: 90.4,
    tags: { amenity: 'doctors', name: 'Doctor office' },
  }), null)

  const unnamedClinic = normalizeOsmElement({
    type: 'node',
    id: 2,
    lat: 23.8,
    lon: 90.4,
    tags: { healthcare: 'clinic' },
  })
  assert.equal(unnamedClinic.name, 'Not available')
  assert.equal(unnamedClinic.facilityCategory, 'clinic')
})

test('queries OSM hospitals and clinics, not unrelated health offices', () => {
  const query = buildOverpassQuery(23.8, 90.4, 10)
  assert.match(query, /\["amenity"="hospital"\]/)
  assert.match(query, /\["healthcare"="hospital"\]/)
  assert.match(query, /\["amenity"="clinic"\]/)
  assert.match(query, /\["healthcare"="clinic"\]/)
  assert.doesNotMatch(query, /amenity"="doctors/)
})

test('handles Overpass rate limiting without throwing or producing mock data', async () => {
  let request
  const result = await fetchOsmFacilities(23.8, 90.4, 5, async (url, options) => {
    request = { url, options }
    return { ok: false, status: 429 }
  })
  assert.equal(result.status, 'RATE_LIMITED')
  assert.deepEqual(result.hospitals, [])
  assert.equal(request.options.method, 'POST')
  assert.match(request.url, /overpass-api\.de/)
})

test('normalizes real-shaped Overpass responses', async () => {
  const result = await fetchOsmFacilities(23.8, 90.4, 5, async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      elements: [{
        type: 'way',
        id: 8,
        center: { lat: 23.81, lon: 90.41 },
        tags: { healthcare: 'clinic', name: 'Local Clinic' },
      }],
    }),
  }))
  assert.equal(result.status, 'OK')
  assert.equal(result.hospitals.length, 1)
  assert.equal(result.hospitals[0].facilityCategory, 'clinic')
  assert.equal(result.hospitals[0].source, 'OSM')
})

test('validates nearby endpoint coordinate and radius query values', async () => {
  const invalidCoordinates = await invokeController(hospitalController.getNearbyHospitals, {
    params: {},
    query: { latitude: 'invalid', longitude: '90.4', radius: '10' },
  })
  assert.equal(invalidCoordinates.statusCode, 400)

  const invalidRadius = await invokeController(hospitalController.getNearbyHospitals, {
    params: {},
    query: { latitude: '23.8', longitude: '90.4', radius: '51' },
  })
  assert.equal(invalidRadius.statusCode, 400)
})
