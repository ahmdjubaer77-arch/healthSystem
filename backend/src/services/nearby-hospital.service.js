const NearbyHospital = require('../models/NearbyHospital')
const NearbyHospitalSearchCache = require('../models/NearbyHospitalSearchCache')

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter'
const CACHE_DURATION_MS = 6 * 60 * 60 * 1000
const FAILURE_CACHE_DURATION_MS = 60 * 1000
const refreshesInFlight = new Map()

function calculateDistanceKm(latitudeOne, longitudeOne, latitudeTwo, longitudeTwo) {
  const toRadians = (degrees) => degrees * Math.PI / 180
  const latitudeDifference = toRadians(latitudeTwo - latitudeOne)
  const longitudeDifference = toRadians(longitudeTwo - longitudeOne)
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(latitudeOne)) * Math.cos(toRadians(latitudeTwo)) *
    Math.sin(longitudeDifference / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}

function sortNearbyHospitalsByDistance(hospitals) {
  return [...hospitals].sort((first, second) => first.distanceKm - second.distanceKm)
}

function normalizeOsmElement(element) {
  const tags = element.tags || {}
  const coordinates = element.lat !== undefined && element.lon !== undefined
    ? [Number(element.lon), Number(element.lat)]
    : [Number(element.center?.lon), Number(element.center?.lat)]
  if (
    !['node', 'way', 'relation'].includes(element.type) ||
    !Number.isSafeInteger(Number(element.id)) ||
    !Number.isFinite(coordinates[0]) || coordinates[0] < -180 || coordinates[0] > 180 ||
    !Number.isFinite(coordinates[1]) || coordinates[1] < -90 || coordinates[1] > 90
  ) return null

  const amenity = tags.amenity
  const healthcare = tags.healthcare
  const facilityCategory = amenity === 'hospital' || healthcare === 'hospital'
    ? 'hospital'
    : amenity === 'clinic' || healthcare === 'clinic'
      ? 'clinic'
      : ''
  if (!facilityCategory) return null

  const name = String(tags.name || tags['name:en'] || tags['name:bn'] || '').trim() || 'Not available'

  const addressParts = [
    tags['addr:housename'],
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'],
    tags['addr:district'],
    tags['addr:city'],
    tags['addr:state'],
    tags['addr:postcode'],
  ].filter(Boolean)

  const ownership = String(tags.ownership || tags['operator:type'] || '').toLowerCase()
  const type = ownership === 'government' || ownership === 'public'
    ? 'Government'
    : ownership === 'private'
      ? 'Private'
      : 'Unknown'
  const emergencyTag = String(tags.emergency || '').toLowerCase()
  const emergencyStatusKnown = ['yes', 'no'].includes(emergencyTag)
  const services = String(tags['healthcare:speciality'] || tags['healthcare:specialty'] || '')
    .split(/[;,]/)
    .map((service) => service.trim())
    .filter(Boolean)
  const sourceTags = {}
  for (const key of [
    'amenity',
    'healthcare',
    'ownership',
    'operator',
    'operator:type',
    'emergency',
    'building',
    'wheelchair',
    'beds',
    'capacity',
    'healthcare:level',
    'healthcare:operator',
    'healthcare:speciality',
    'healthcare:specialty',
  ]) {
    if (typeof tags[key] === 'string') sourceTags[key] = tags[key]
  }

  return {
    source: 'OSM',
    sourceId: `${element.type}/${element.id}`,
    name,
    nameBn: String(tags['name:bn'] || '').trim(),
    address: String(tags['addr:full'] || addressParts.join(', ')).trim(),
    area: String(tags['addr:suburb'] || tags['addr:district'] || '').trim(),
    phone: String(tags.phone || tags['contact:phone'] || '').trim(),
    website: String(tags.website || tags['contact:website'] || '').trim(),
    openingHours: String(tags.opening_hours || '').trim(),
    facilityCategory,
    type,
    services,
    emergencyAvailable: emergencyTag === 'yes',
    emergencyStatusKnown,
    operatingStatus: 'Unknown',
    verificationStatus: 'UNVERIFIED',
    sourceTags,
    location: { type: 'Point', coordinates },
    lastUpdated: new Date(),
  }
}

function buildOverpassQuery(latitude, longitude, radiusKm) {
  const radiusMeters = Math.round(radiusKm * 1000)
  return `[out:json][timeout:20];(nwr["amenity"="hospital"](around:${radiusMeters},${latitude},${longitude});nwr["healthcare"="hospital"](around:${radiusMeters},${latitude},${longitude});nwr["amenity"="clinic"](around:${radiusMeters},${latitude},${longitude});nwr["healthcare"="clinic"](around:${radiusMeters},${latitude},${longitude}););out center tags;`
}

function getCacheKey(latitude, longitude, radiusKm) {
  return `${latitude.toFixed(3)}:${longitude.toFixed(3)}:${radiusKm}`
}

async function fetchOsmFacilities(latitude, longitude, radiusKm, fetchImpl = fetch) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 25000)
  try {
    const body = new URLSearchParams({ data: buildOverpassQuery(latitude, longitude, radiusKm) })
    const response = await fetchImpl(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'Accept': 'application/json',
        'User-Agent': 'NirogixNearbyHospitalFinder/1.0',
      },
      body,
      signal: controller.signal,
    })
    if (response.status === 429) return { status: 'RATE_LIMITED', hospitals: [] }
    if (!response.ok) return { status: 'UNAVAILABLE', hospitals: [] }
    const payload = await response.json()
    return {
      status: 'OK',
      hospitals: [...new Map((Array.isArray(payload.elements) ? payload.elements : [])
        .map(normalizeOsmElement)
        .filter(Boolean)
        .map((hospital) => [hospital.sourceId, hospital])).values()],
    }
  } catch {
    return { status: 'UNAVAILABLE', hospitals: [] }
  } finally {
    clearTimeout(timeout)
  }
}

async function cacheOsmFacilities(cacheKey, center, radiusKm, fetched) {
  if (fetched.status === 'OK' && fetched.hospitals.length) {
    await NearbyHospital.bulkWrite(fetched.hospitals.map((hospital) => ({
      updateOne: {
        filter: { source: 'OSM', sourceId: hospital.sourceId },
        update: { $set: hospital },
        upsert: true,
      },
    })), { ordered: false })
  }

  const expiresAt = new Date(Date.now() + (fetched.status === 'OK' ? CACHE_DURATION_MS : FAILURE_CACHE_DURATION_MS))
  await NearbyHospitalSearchCache.findOneAndUpdate(
    { cacheKey },
    { $set: { cacheKey, center, radiusKm, sourceStatus: fetched.status, expiresAt } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
}

async function refreshOsmCache(latitude, longitude, radiusKm, cacheKey) {
  if (refreshesInFlight.has(cacheKey)) return refreshesInFlight.get(cacheKey)
  const refresh = (async () => {
    const fetched = await fetchOsmFacilities(latitude, longitude, radiusKm)
    await cacheOsmFacilities(cacheKey, { latitude, longitude }, radiusKm, fetched)
    return fetched.status
  })()
  refreshesInFlight.set(cacheKey, refresh)
  try {
    return await refresh
  } finally {
    refreshesInFlight.delete(cacheKey)
  }
}

async function findNearbyHospitals({ latitude, longitude, radiusKm, searchTerm = '' }) {
  const cacheKey = getCacheKey(latitude, longitude, radiusKm)
  let cache = await NearbyHospitalSearchCache.findOne({ cacheKey, expiresAt: { $gt: new Date() } }).lean()
  let sourceStatus = cache?.sourceStatus || 'OK'
  if (!cache) {
    sourceStatus = await refreshOsmCache(latitude, longitude, radiusKm, cacheKey)
    cache = { sourceStatus }
  }

  const hospitals = await NearbyHospital.find({
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
        $maxDistance: radiusKm * 1000,
      },
    },
  }, {
    name: 1,
    nameBn: 1,
    address: 1,
    area: 1,
    phone: 1,
    website: 1,
    openingHours: 1,
    facilityCategory: 1,
    type: 1,
    services: 1,
    emergencyAvailable: 1,
    emergencyStatusKnown: 1,
    operatingStatus: 1,
    verificationStatus: 1,
    source: 1,
    sourceId: 1,
    sourceTags: 1,
    location: 1,
    lastUpdated: 1,
  }).lean()

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase()
  const results = hospitals.map((hospital) => {
    const [hospitalLongitude, hospitalLatitude] = hospital.location.coordinates
    return {
      id: hospital._id.toString(),
      name: hospital.name,
      nameBn: hospital.nameBn || '',
      address: hospital.address || '',
      area: hospital.area || '',
      phone: hospital.phone || '',
      website: hospital.website || '',
      openingHours: hospital.openingHours || '',
      facilityCategory: hospital.facilityCategory || 'hospital',
      type: hospital.type || 'Unknown',
      services: hospital.services || [],
      emergencyAvailable: Boolean(hospital.emergencyAvailable),
      emergencyStatusKnown: Boolean(hospital.emergencyStatusKnown),
      operatingStatus: hospital.operatingStatus || 'Unknown',
      verificationStatus: hospital.verificationStatus,
      source: hospital.source || 'PLATFORM',
      sourceId: hospital.sourceId || '',
      sourceTags: hospital.sourceTags || {},
      coordinates: { latitude: hospitalLatitude, longitude: hospitalLongitude },
      distanceKm: calculateDistanceKm(latitude, longitude, hospitalLatitude, hospitalLongitude),
      lastUpdated: hospital.lastUpdated || null,
    }
  }).filter((hospital) => !normalizedSearch || `${hospital.name} ${hospital.nameBn} ${hospital.address}`.toLocaleLowerCase().includes(normalizedSearch))

  return {
    hospitals: sortNearbyHospitalsByDistance(results),
    sourceStatus: sourceStatus === 'OK' ? 'OK' : sourceStatus,
  }
}

module.exports = {
  calculateDistanceKm,
  sortNearbyHospitalsByDistance,
  normalizeOsmElement,
  buildOverpassQuery,
  fetchOsmFacilities,
  findNearbyHospitals,
}
