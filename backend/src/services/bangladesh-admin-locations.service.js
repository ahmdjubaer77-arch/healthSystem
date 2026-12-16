const { divisions } = require('../data/bangladesh-admin-locations.json')

function normalize(value) {
  return typeof value === 'string' ? value.trim().toLocaleLowerCase('en') : ''
}

function isValidLocationHierarchy({ division = '', district = '', upazila = '' } = {}) {
  const divisionKey = normalize(division)
  const districtKey = normalize(district)
  const upazilaKey = normalize(upazila)
  const divisionMatch = divisionKey
    ? divisions.find((item) => normalize(item.name) === divisionKey)
    : null

  if (divisionKey && !divisionMatch) return false

  const availableDistricts = divisionMatch
    ? divisionMatch.districts
    : divisions.flatMap((item) => item.districts)
  const districtMatches = districtKey
    ? availableDistricts.filter((item) => normalize(item.name) === districtKey)
    : availableDistricts

  if (districtKey && districtMatches.length === 0) return false
  if (upazilaKey && !districtMatches.some((item) => (
    item.upazilas.some((name) => normalize(name) === upazilaKey)
  ))) return false

  return true
}

module.exports = {
  getBangladeshAdministrativeLocations: () => divisions,
  isValidLocationHierarchy,
}
