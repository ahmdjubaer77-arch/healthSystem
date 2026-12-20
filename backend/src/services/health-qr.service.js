const crypto = require('node:crypto')
const HealthQr = require('../models/HealthQr')
const TemporaryHealthShare = require('../models/TemporaryHealthShare')
const HealthProfile = require('../models/HealthProfile')
const HealthAccessEvent = require('../models/HealthAccessEvent')
const User = require('../models/User')

const QR_SETTING_KEYS = [
  'showName',
  'showBloodGroup',
  'showAllergies',
  'showExistingConditions',
  'showCurrentMedications',
  'showEmergencyContact',
  'showEmergencyMedicalInfo',
]
const TEMPORARY_CATEGORIES = {
  NAME: 'showName',
  BLOOD_GROUP: 'showBloodGroup',
  ALLERGIES: 'showAllergies',
  EXISTING_CONDITIONS: 'showExistingConditions',
  CURRENT_MEDICATIONS: 'showCurrentMedications',
  EMERGENCY_CONTACT: 'showEmergencyContact',
  EMERGENCY_MEDICAL_INFO: 'showEmergencyMedicalInfo',
}
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/
const DEFAULT_SETTINGS = Object.freeze(Object.fromEntries(QR_SETTING_KEYS.map((key) => [key, false])))

function createError(message, statusCode, code) {
  const error = new Error(message)
  error.statusCode = statusCode
  if (code) error.code = code
  return error
}

function createToken() {
  return crypto.randomBytes(32).toString('base64url')
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function idString(value) {
  return value?._id ? value._id.toString() : value?.toString()
}

function settingsObject(settings = {}) {
  return Object.fromEntries(QR_SETTING_KEYS.map((key) => [key, settings[key] === true]))
}

function qrSummary(qr) {
  return {
    healthId: qr.healthId || null,
    status: qr.status || 'NOT_GENERATED',
    settings: settingsObject(qr.settings),
    generatedAt: qr.generatedAt || null,
  }
}

function getQrSettings(userId) {
  return HealthQr.findOne({ user: userId })
    .select('status settings generatedAt')
    .lean()
    .then((qr) => qrSummary(qr || {}))
}

async function generateQr(userId) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const token = createToken()
    try {
      const currentQr = await HealthQr.findOne({ user: userId }).select('+tokenHash')
      const qr = await HealthQr.findOneAndUpdate(
        { user: userId },
        {
          $set: {
            tokenHash: hashToken(token),
            status: 'ACTIVE',
            generatedAt: new Date(),
            revokedAt: null,
          },
          $setOnInsert: { settings: DEFAULT_SETTINGS },
          ...(currentQr?.tokenHash
            ? { $push: { previousTokenHashes: { $each: [currentQr.tokenHash], $slice: -10 } } }
            : {}),
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      ).select('status settings generatedAt')
      return {
        ...qrSummary(qr),
        token,
      }
    } catch (error) {
      if (error.code !== 11000 || attempt === 2) throw error
    }
  }
  throw createError('Unable to generate a unique health QR code. Please try again.', 503)
}

async function updateQrSettings(userId, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('QR privacy settings are required', 400)
  }
  const allowedKeys = new Set([...QR_SETTING_KEYS, 'enabled'])
  const keys = Object.keys(input)
  if (!keys.length || keys.some((key) => !allowedKeys.has(key))) {
    throw createError('QR privacy settings contain unsupported fields', 400)
  }
  if (keys.some((key) => typeof input[key] !== 'boolean')) {
    throw createError('QR privacy settings must be true or false', 400)
  }

  const qr = await HealthQr.findOne({ user: userId })
  if (!qr) throw createError('Generate your personal health QR code first', 404)
  if (qr.status === 'REVOKED') {
    throw createError('Generate a new QR code before changing its settings', 409, 'QR_REVOKED')
  }

  for (const key of QR_SETTING_KEYS) {
    if (Object.hasOwn(input, key)) qr.settings[key] = input[key]
  }
  if (Object.hasOwn(input, 'enabled')) {
    qr.status = input.enabled ? 'ACTIVE' : 'DISABLED'
  }
  await qr.save()
  return qrSummary(qr)
}

async function revokeQr(userId) {
  const qr = await HealthQr.findOneAndUpdate(
    { user: userId, status: { $ne: 'REVOKED' } },
    { $set: { status: 'REVOKED', revokedAt: new Date() } },
    { new: true },
  ).select('status settings generatedAt')

  if (!qr) {
    const existing = await HealthQr.findOne({ user: userId }).select('status settings generatedAt').lean()
    if (!existing) throw createError('Personal health QR code not found', 404)
    return qrSummary(existing)
  }
  return qrSummary(qr)
}

function appendAccessEvent({
  ownerUserId,
  action,
  result,
  accessType,
  categories = [],
  resourceId = null,
  resourceType = 'HEALTH_QR',
}) {
  return HealthAccessEvent.create({
    ownerUserId,
    actorUserId: null,
    action,
    resourceType,
    resourceId,
    accessType,
    categories,
    result,
    timestamp: new Date(),
  })
}

function validateToken(token) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) {
    throw createError('Health overview is unavailable', 404)
  }
}

function nonEmptyValue(value) {
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'string') return value.trim().length > 0
  return value !== undefined && value !== null
}

function buildOverview(user, profile, categories) {
  const categorySet = new Set(categories)
  const overview = {}
  const values = {
    NAME: user?.name,
    BLOOD_GROUP: profile?.bloodGroup,
    ALLERGIES: profile?.allergies,
    EXISTING_CONDITIONS: profile?.existingConditions,
    CURRENT_MEDICATIONS: profile?.currentMedications,
    EMERGENCY_MEDICAL_INFO: profile?.emergencyMedicalInfo,
  }

  for (const [category, value] of Object.entries(values)) {
    if (categorySet.has(category) && nonEmptyValue(value)) overview[category] = value
  }

  if (categorySet.has('EMERGENCY_CONTACT') && profile?.emergencyContact) {
    const contact = {}
    for (const key of ['name', 'relationship', 'phone']) {
      if (nonEmptyValue(profile.emergencyContact[key])) contact[key] = profile.emergencyContact[key]
    }
    if (Object.keys(contact).length) overview.EMERGENCY_CONTACT = contact
  }
  return overview
}

function qrCategories(settings) {
  const categoryBySetting = Object.fromEntries(
    Object.entries(TEMPORARY_CATEGORIES).map(([category, setting]) => [setting, category]),
  )
  return QR_SETTING_KEYS
    .filter((key) => settings?.[key] === true)
    .map((key) => categoryBySetting[key])
}

async function getPublicQrOverview(token) {
  validateToken(token)
  const tokenHash = hashToken(token)
  const qr = await HealthQr.findOne({
    $or: [{ tokenHash }, { previousTokenHashes: tokenHash }],
  }).select('+tokenHash +previousTokenHashes').lean()
  if (!qr) throw createError('Health overview is unavailable', 404)

  const categories = qrCategories(qr.settings)
  const isCurrentToken = qr.tokenHash === tokenHash
  if (!isCurrentToken || qr.status !== 'ACTIVE') {
    await appendAccessEvent({
      ownerUserId: qr.user,
      action: 'ACCESS_DENIED',
      result: 'DENIED',
      accessType: 'EMERGENCY_QR',
      categories,
      resourceId: qr._id,
    })
    throw createError('Health overview is unavailable', 404)
  }

  const [user, profile] = await Promise.all([
    User.findOne({ _id: qr.user, accountStatus: 'ACTIVE' }).select('name').lean(),
    HealthProfile.findOne({ user: qr.user })
      .select('bloodGroup emergencyContact allergies existingConditions currentMedications emergencyMedicalInfo')
      .lean(),
  ])
  if (!user) {
    await appendAccessEvent({
      ownerUserId: qr.user,
      action: 'ACCESS_DENIED',
      result: 'DENIED',
      accessType: 'EMERGENCY_QR',
      categories,
      resourceId: qr._id,
    })
    throw createError('Health overview is unavailable', 404)
  }

  const data = buildOverview(user, profile, categories)
  await appendAccessEvent({
    ownerUserId: qr.user,
    action: 'VIEW',
    result: 'SUCCESS',
    accessType: 'EMERGENCY_QR',
    categories: Object.keys(data),
    resourceId: qr._id,
  })
  return { overview: data }
}

function validateTemporaryInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('Temporary sharing details are required', 400)
  }
  const allowedKeys = new Set(['categories', 'expiresAt', 'consentConfirmed'])
  if (Object.keys(input).some((key) => !allowedKeys.has(key))) {
    throw createError('Temporary sharing request contains unsupported fields', 400)
  }
  if (input.consentConfirmed !== true) throw createError('Explicit consent is required before sharing', 400)
  if (!Array.isArray(input.categories) || !input.categories.length || input.categories.length > 7) {
    throw createError('Choose at least one information category', 400)
  }
  const categories = input.categories
  if (categories.some((category) => typeof category !== 'string' || !Object.hasOwn(TEMPORARY_CATEGORIES, category))) {
    throw createError('A temporary sharing category is invalid', 400)
  }
  if (new Set(categories).size !== categories.length) {
    throw createError('Duplicate temporary sharing categories are not allowed', 400)
  }
  if (typeof input.expiresAt !== 'string') throw createError('An expiry time is required', 400)
  const expiresAt = new Date(input.expiresAt)
  const now = Date.now()
  if (
    Number.isNaN(expiresAt.getTime())
    || expiresAt.getTime() <= now
    || expiresAt.getTime() > now + 7 * 24 * 60 * 60 * 1000
  ) {
    throw createError('Expiry must be within the next seven days', 400)
  }
  return { categories, expiresAt }
}

async function createTemporaryShare(ownerUserId, input) {
  const { categories, expiresAt } = validateTemporaryInput(input)
  const owner = await User.findOne({ _id: ownerUserId, accountStatus: 'ACTIVE' }).select('_id')
  if (!owner) throw createError('Active account not found', 404)

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const token = createToken()
    try {
      const share = await TemporaryHealthShare.create({
        ownerUserId,
        tokenHash: hashToken(token),
        categories,
        expiresAt,
      })
      await appendAccessEvent({
        ownerUserId,
        action: 'SHARE_GRANTED',
        result: 'SUCCESS',
        accessType: 'TEMPORARY_LINK',
        categories,
        resourceId: share._id,
        resourceType: 'SHARE',
      })
      return {
        id: idString(share._id),
        token,
        categories,
        status: share.status,
        createdAt: share.createdAt,
        expiresAt: share.expiresAt,
      }
    } catch (error) {
      if (error.code !== 11000 || attempt === 2) throw error
    }
  }
  throw createError('Unable to create a unique temporary sharing link. Please try again.', 503)
}

async function listTemporaryShares(ownerUserId) {
  const shares = await TemporaryHealthShare.find({ ownerUserId }).sort({ createdAt: -1 }).limit(50).lean()
  return shares.map((share) => ({
    id: idString(share._id),
    categories: share.categories,
    status: share.status === 'REVOKED'
      ? 'REVOKED'
      : new Date(share.expiresAt) <= new Date() ? 'EXPIRED' : 'ACTIVE',
    createdAt: share.createdAt,
    expiresAt: share.expiresAt,
    revokedAt: share.revokedAt,
  }))
}

async function revokeTemporaryShare(ownerUserId, shareId) {
  if (typeof shareId !== 'string' || !/^[a-f\d]{24}$/i.test(shareId)) {
    throw createError('Temporary share ID is invalid', 400)
  }
  const share = await TemporaryHealthShare.findOneAndUpdate(
    { _id: shareId, ownerUserId, status: 'ACTIVE' },
    { $set: { status: 'REVOKED', revokedAt: new Date() } },
    { new: true },
  )
  if (!share) throw createError('Active temporary share not found', 404)
  await appendAccessEvent({
    ownerUserId,
    action: 'SHARE_REVOKED',
    result: 'SUCCESS',
    accessType: 'TEMPORARY_LINK',
    categories: share.categories,
    resourceId: share._id,
    resourceType: 'SHARE',
  })
  return { id: idString(share._id), status: share.status, revokedAt: share.revokedAt }
}

async function getPublicTemporaryOverview(token) {
  validateToken(token)
  const share = await TemporaryHealthShare.findOne({ tokenHash: hashToken(token) })
    .select('+tokenHash')
    .lean()
  if (!share) throw createError('Shared health information is unavailable', 404)

  const expired = new Date(share.expiresAt) <= new Date()
  const categories = share.categories || []
  if (share.status !== 'ACTIVE' || expired) {
    await appendAccessEvent({
      ownerUserId: share.ownerUserId,
      action: 'ACCESS_DENIED',
      result: 'DENIED',
      accessType: 'TEMPORARY_LINK',
      categories,
      resourceId: share._id,
      resourceType: 'SHARE',
    })
    throw createError(
      expired ? 'This temporary health link has expired' : 'Shared health information is unavailable',
      expired ? 410 : 404,
      expired ? 'SHARE_EXPIRED' : undefined,
    )
  }

  const [user, profile] = await Promise.all([
    User.findOne({ _id: share.ownerUserId, accountStatus: 'ACTIVE' }).select('name').lean(),
    HealthProfile.findOne({ user: share.ownerUserId })
      .select('bloodGroup emergencyContact allergies existingConditions currentMedications emergencyMedicalInfo')
      .lean(),
  ])
  if (!user) {
    await appendAccessEvent({
      ownerUserId: share.ownerUserId,
      action: 'ACCESS_DENIED',
      result: 'DENIED',
      accessType: 'TEMPORARY_LINK',
      categories,
      resourceId: share._id,
      resourceType: 'SHARE',
    })
    throw createError('Shared health information is unavailable', 404)
  }

  const overview = buildOverview(user, profile, categories)
  await appendAccessEvent({
    ownerUserId: share.ownerUserId,
    action: 'VIEW',
    result: 'SUCCESS',
    accessType: 'TEMPORARY_LINK',
    categories: Object.keys(overview),
    resourceId: share._id,
    resourceType: 'SHARE',
  })
  return { overview, expiresAt: share.expiresAt }
}

module.exports = {
  createTemporaryShare,
  generateQr,
  getPublicQrOverview,
  getPublicTemporaryOverview,
  getQrSettings,
  listTemporaryShares,
  revokeQr,
  revokeTemporaryShare,
  updateQrSettings,
}
