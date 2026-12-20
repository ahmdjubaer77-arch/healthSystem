const mongoose = require('mongoose')
const EmergencyRequest = require('../models/EmergencyRequest')
const User = require('../models/User')
const AdminAuditLog = require('../models/AdminAuditLog')
const bangladeshAdminLocationsService = require('./bangladesh-admin-locations.service')
const notificationService = require('./notification.service')

const REQUEST_TYPES = new Set(['AMBULANCE', 'HOSPITAL', 'MEDICAL_ADVICE', 'BLOOD_SUPPORT', 'OTHER'])
const LOCATION_TYPES = new Set(['HOME', 'HOSPITAL', 'PUBLIC_PLACE', 'OTHER'])
const INPUT_FIELDS = new Set([
  'requestType', 'division', 'district', 'upazila', 'area', 'locationType',
  'contactPhone', 'contactPhoneConsent',
])
const LOCATION_FIELDS = ['division', 'district', 'upazila', 'area']

function createError(message, statusCode) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function validateText(value, field, maxLength, { required = false } = {}) {
  if (typeof value !== 'string') throw createError(`${field} must be a string`, 400)
  const normalized = value.trim()
  if (required && !normalized) throw createError(`${field} is required`, 400)
  if (normalized.length > maxLength) throw createError(`${field} is too long`, 400)
  return normalized
}

function sanitizeOwnerRequest(request) {
  return {
    id: request._id.toString(),
    requesterName: request.requesterName,
    requestType: request.requestType,
    division: request.division || '',
    district: request.district || '',
    upazila: request.upazila || '',
    area: request.area || '',
    locationType: request.locationType || '',
    status: request.status,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  }
}

async function createEmergencyRequest(requesterId, input) {
  if (!mongoose.isValidObjectId(requesterId)) {
    throw createError('Please sign in again to submit an emergency support request', 401)
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('An emergency support request object is required', 400)
  }
  for (const field of Object.keys(input)) {
    if (!INPUT_FIELDS.has(field)) throw createError(`Emergency request field cannot be set: ${field}`, 400)
  }

  const user = await User.findById(requesterId).select('name accountStatus role').lean()
  if (!user || user.accountStatus !== 'ACTIVE' || user.role !== 'PATIENT') {
    throw createError('An active patient account is required', 403)
  }

  if (typeof input.requestType !== 'string' || !REQUEST_TYPES.has(input.requestType)) {
    throw createError('Choose a valid type of emergency support', 400)
  }

  const location = Object.fromEntries(LOCATION_FIELDS.map((field) => [
    field,
    input[field] === undefined ? '' : validateText(input[field], field, 120),
  ]))
  if (!LOCATION_FIELDS.some((field) => location[field])) {
    throw createError('Select at least one broad location area', 400)
  }
  if (!bangladeshAdminLocationsService.isValidLocationHierarchy(location)) {
    throw createError('Choose a valid division, district, and upazila combination', 400)
  }

  const locationType = input.locationType === undefined ? '' : input.locationType
  if (typeof locationType !== 'string' || (locationType && !LOCATION_TYPES.has(locationType))) {
    throw createError('Choose a valid location type', 400)
  }

  if (input.contactPhoneConsent !== true) {
    throw createError('Consent to be contacted is required to submit this request', 400)
  }
  const contactPhone = validateText(input.contactPhone, 'Contact phone', 30, { required: true })
  if (!/^\+?[0-9\s().-]{7,30}$/.test(contactPhone)) {
    throw createError('Enter a valid contact phone number', 400)
  }

  const request = await EmergencyRequest.create({
    requesterId,
    requesterName: user.name,
    requestType: input.requestType,
    ...location,
    locationType,
    contactPhone,
    contactPhoneConsent: true,
    status: 'PENDING',
    verificationStatus: 'PENDING',
  })

  await AdminAuditLog.create({
    actorId: requesterId,
    actorRole: 'PATIENT',
    action: 'EMERGENCY_REQUEST_CREATED',
    entityType: 'EmergencyRequest',
    entityId: request._id,
    result: 'SUCCESS',
    details: { requestType: request.requestType, ...location },
  })

  await notificationService.createNotificationSafely(requesterId, {
    category: 'bloodEmergency',
    title: 'Emergency request received',
    message: `Your ${request.requestType.toLowerCase().replaceAll('_', ' ')} support request was submitted.`,
    link: '/emergency',
  })

  return sanitizeOwnerRequest(request)
}

async function getMyEmergencyRequests(requesterId) {
  if (!mongoose.isValidObjectId(requesterId)) {
    throw createError('Please sign in again to view your emergency support requests', 401)
  }
  const requests = await EmergencyRequest.find({ requesterId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean()
  return { requests: requests.map(sanitizeOwnerRequest) }
}

module.exports = { createEmergencyRequest, getMyEmergencyRequests }
