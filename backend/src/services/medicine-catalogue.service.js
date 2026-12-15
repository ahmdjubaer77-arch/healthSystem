const { Readable } = require('stream')
const mongoose = require('mongoose')
const MedicineCatalogue = require('../models/MedicineCatalogue')
const AdminAuditLog = require('../models/AdminAuditLog')
const { cloudinary, ensureCloudinaryConfigured } = require('../config/cloudinary')
const { validateAroggaProductUrl, validateImageUrl } = require('../utils/arogga-url')

const EDITABLE_FIELDS = new Set([
  'name',
  'genericName',
  'brand',
  'manufacturer',
  'category',
  'strength',
  'dosageForm',
  'description',
  'imageUrl',
  'imageZoom',
  'imagePositionX',
  'imagePositionY',
  'aroggaProductUrl',
  'externalProductId',
  'displayedPrice',
  'originalPrice',
  'availabilityStatus',
  'prescriptionRequired',
  'dataSource',
  'dataVerifiedAt',
  'isActive',
])
const PUBLIC_QUERY_FIELDS = new Set([
  'q',
  'genericName',
  'category',
  'brand',
  'manufacturer',
  'strength',
  'dosageForm',
  'availabilityStatus',
  'prescriptionRequired',
  'sort',
  'page',
  'limit',
])
const ADMIN_QUERY_FIELDS = new Set([...PUBLIC_QUERY_FIELDS, 'isActive'])
const AVAILABILITY_VALUES = new Set(['AVAILABLE', 'UNAVAILABLE', 'UNKNOWN'])
const DATA_SOURCES = new Set(['ADMIN_MANAGED', 'AROGGA_FEED'])
const SORT_VALUES = new Set(['name', 'priceAsc', 'priceDesc', 'newest'])

function createError(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function normalizeText(value, field, maxLength, required = false) {
  if (value === undefined && !required) return undefined
  if (typeof value !== 'string') throw createError(`${field} must be a string`)
  const normalized = value.trim()
  if (required && !normalized) throw createError(`${field} is required`)
  if (normalized.length > maxLength) throw createError(`${field} is too long`)
  return normalized
}

function normalizePrice(value, field) {
  if (value === null || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) throw createError(`${field} must be a valid non-negative number`)
  return Math.round(parsed * 100) / 100
}

function normalizeDate(value, field) {
  if (value === null || value === '') return null
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw createError(`${field} must be a valid date`)
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) throw createError(`${field} must be a valid date`)
  return parsed
}

function normalizeBoolean(value, field) {
  if (typeof value !== 'boolean') throw createError(`${field} must be a boolean`)
  return value
}

function normalizeNumber(value, field, min, max) {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw createError(`${field} must be between ${min} and ${max}`)
  }
  return Math.round(parsed * 100) / 100
}

function validateInput(input, { partial = false, existing = {} } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('A medicine catalogue object is required')
  }

  for (const field of Object.keys(input)) {
    if (!EDITABLE_FIELDS.has(field)) throw createError(`Medicine field cannot be changed: ${field}`)
  }

  const normalized = {}
  const textDefinitions = {
    name: [160, !partial],
    genericName: [160, false],
    brand: [160, false],
    manufacturer: [160, false],
    category: [120, !partial],
    strength: [80, false],
    dosageForm: [80, false],
    description: [4000, false],
    externalProductId: [160, false],
  }

  for (const [field, [maxLength, required]] of Object.entries(textDefinitions)) {
    if (input[field] !== undefined || required) {
      normalized[field] = normalizeText(input[field], field, maxLength, required)
    }
  }

  if (input.imageUrl !== undefined) normalized.imageUrl = validateImageUrl(input.imageUrl)
  if (input.imageZoom !== undefined) normalized.imageZoom = normalizeNumber(input.imageZoom, 'Image zoom', 1, 3)
  if (input.imagePositionX !== undefined) normalized.imagePositionX = normalizeNumber(input.imagePositionX, 'Image horizontal position', -50, 50)
  if (input.imagePositionY !== undefined) normalized.imagePositionY = normalizeNumber(input.imagePositionY, 'Image vertical position', -50, 50)
  if (input.aroggaProductUrl !== undefined) normalized.aroggaProductUrl = validateAroggaProductUrl(input.aroggaProductUrl)
  if (input.displayedPrice !== undefined) normalized.displayedPrice = normalizePrice(input.displayedPrice, 'Displayed price')
  if (input.originalPrice !== undefined) normalized.originalPrice = normalizePrice(input.originalPrice, 'Original price')
  if (input.dataVerifiedAt !== undefined) normalized.dataVerifiedAt = normalizeDate(input.dataVerifiedAt, 'Data verified at')

  if (input.availabilityStatus !== undefined) {
    if (!AVAILABILITY_VALUES.has(input.availabilityStatus)) throw createError('Invalid availability status')
    normalized.availabilityStatus = input.availabilityStatus
  }
  if (input.dataSource !== undefined) {
    if (!DATA_SOURCES.has(input.dataSource)) throw createError('Invalid data source')
    normalized.dataSource = input.dataSource
  }
  if (input.prescriptionRequired !== undefined) {
    normalized.prescriptionRequired = normalizeBoolean(input.prescriptionRequired, 'Prescription required')
  }
  if (input.isActive !== undefined) normalized.isActive = normalizeBoolean(input.isActive, 'Active status')

  if (partial && Object.keys(normalized).length === 0) {
    throw createError('At least one medicine field is required')
  }

  const merged = { ...existing, ...normalized }
  if ((merged.displayedPrice !== null && merged.displayedPrice !== undefined)
    || (merged.originalPrice !== null && merged.originalPrice !== undefined)) {
    if (!merged.dataVerifiedAt) throw createError('Price information requires a data verification date')
  }
  if (merged.availabilityStatus && merged.availabilityStatus !== 'UNKNOWN' && !merged.dataVerifiedAt) {
    throw createError('Availability information requires a data verification date')
  }

  return normalized
}

function validateId(value, message = 'Medicine not found') {
  if (!mongoose.isValidObjectId(value)) throw createError(message, 404)
}

function parseQuery(query = {}, { admin = false } = {}) {
  if (!query || typeof query !== 'object' || Array.isArray(query)) {
    throw createError('A medicine query is required')
  }

  const allowedFields = admin ? ADMIN_QUERY_FIELDS : PUBLIC_QUERY_FIELDS
  for (const field of Object.keys(query)) {
    if (!allowedFields.has(field)) throw createError(`Unsupported medicine query field: ${field}`)
  }

  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 20 : Number(query.limit)
  if (!Number.isInteger(page) || page < 1) throw createError('Page must be a positive integer')
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw createError('Limit must be an integer between 1 and 100')
  }

  const filters = {}
  for (const field of ['q', 'genericName', 'category', 'brand', 'manufacturer', 'strength', 'dosageForm']) {
    if (query[field] === undefined || query[field] === '') continue
    if (typeof query[field] !== 'string') throw createError(`${field} must be a string`)
    filters[field] = query[field].trim()
    if (!filters[field]) continue
    if (filters[field].length > 120) throw createError(`${field} is too long`)
  }

  if (query.availabilityStatus !== undefined && query.availabilityStatus !== '') {
    if (!AVAILABILITY_VALUES.has(query.availabilityStatus)) throw createError('Invalid availability status')
    filters.availabilityStatus = query.availabilityStatus
  }

  if (query.prescriptionRequired !== undefined && query.prescriptionRequired !== '') {
    if (!['true', 'false', true, false].includes(query.prescriptionRequired)) {
      throw createError('Prescription required must be true or false')
    }
    filters.prescriptionRequired = query.prescriptionRequired === true || query.prescriptionRequired === 'true'
  }

  if (admin && query.isActive !== undefined && query.isActive !== '') {
    if (!['true', 'false', true, false].includes(query.isActive)) {
      throw createError('Active status must be true or false')
    }
    filters.isActive = query.isActive === true || query.isActive === 'true'
  }

  const sort = query.sort || 'newest'
  if (!SORT_VALUES.has(sort)) throw createError('Invalid sort option')

  return { page, limit, filters, sort }
}

function buildFilter(filters, { admin = false } = {}) {
  const filter = admin ? {} : { isActive: true }
  if (filters.isActive !== undefined) filter.isActive = filters.isActive
  if (filters.availabilityStatus) filter.availabilityStatus = filters.availabilityStatus
  if (filters.prescriptionRequired !== undefined) filter.prescriptionRequired = filters.prescriptionRequired

  for (const field of ['genericName', 'category', 'brand', 'manufacturer', 'strength', 'dosageForm']) {
    if (!filters[field]) continue
    filter[field] = { $regex: escapeRegex(filters[field]), $options: 'i' }
  }

  if (filters.q) {
    const pattern = { $regex: escapeRegex(filters.q), $options: 'i' }
    filter.$or = [
      { name: pattern },
      { genericName: pattern },
      { brand: pattern },
      { manufacturer: pattern },
      { category: pattern },
    ]
  }

  return filter
}

function buildSort(sort) {
  if (sort === 'name') return { name: 1 }
  if (sort === 'priceAsc') return { displayedPrice: 1, name: 1 }
  if (sort === 'priceDesc') return { displayedPrice: -1, name: 1 }
  return { createdAt: -1, name: 1 }
}

function buildMedicineResponse(medicine) {
  const hasVerifiedData = Boolean(medicine.dataVerifiedAt)
  return {
    id: medicine._id.toString(),
    name: medicine.name,
    genericName: medicine.genericName || '',
    brand: medicine.brand || '',
    manufacturer: medicine.manufacturer || '',
    category: medicine.category,
    strength: medicine.strength || '',
    dosageForm: medicine.dosageForm || '',
    description: medicine.description || '',
    imageUrl: medicine.imageUrl || '',
    imageZoom: medicine.imageZoom ?? 1,
    imagePositionX: medicine.imagePositionX ?? 0,
    imagePositionY: medicine.imagePositionY ?? 0,
    aroggaProductUrl: medicine.aroggaProductUrl || '',
    externalProductId: medicine.externalProductId || '',
    displayedPrice: hasVerifiedData ? medicine.displayedPrice ?? null : null,
    originalPrice: hasVerifiedData ? medicine.originalPrice ?? null : null,
    availabilityStatus: hasVerifiedData ? medicine.availabilityStatus : 'UNKNOWN',
    prescriptionRequired: Boolean(medicine.prescriptionRequired),
    dataSource: medicine.dataSource,
    dataVerifiedAt: medicine.dataVerifiedAt || null,
    lastSyncedAt: medicine.lastSyncedAt || null,
    isActive: Boolean(medicine.isActive),
    createdAt: medicine.createdAt,
    updatedAt: medicine.updatedAt,
  }
}

async function writeAudit(actor, medicine, action, fields = []) {
  await AdminAuditLog.create({
    actorId: actor.userId,
    actorRole: actor.role,
    action: `medicine.catalogue.${action}`,
    entityType: 'MedicineCatalogue',
    entityId: medicine._id,
    result: 'SUCCESS',
    details: { medicineName: medicine.name, fields },
    ipAddress: actor.ipAddress || null,
    userAgent: actor.userAgent || null,
  })
}

async function listMedicines(query = {}) {
  const { page, limit, filters, sort } = parseQuery(query)
  const filter = buildFilter(filters)
  const [records, total] = await Promise.all([
    MedicineCatalogue.find(filter)
      .sort(buildSort(sort))
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MedicineCatalogue.countDocuments(filter),
  ])
  return {
    medicines: records.map((medicine) => buildMedicineResponse(medicine)),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

async function getMedicineById(id) {
  validateId(id)
  const medicine = await MedicineCatalogue.findOne({ _id: id, isActive: true }).lean()
  if (!medicine) throw createError('Medicine not found', 404)
  return buildMedicineResponse(medicine)
}

async function listCategories() {
  const categories = await MedicineCatalogue.distinct('category', { isActive: true })
  return categories.filter(Boolean).sort((left, right) => left.localeCompare(right))
}

async function listAdminMedicines(query = {}) {
  const { page, limit, filters, sort } = parseQuery(query, { admin: true })
  const filter = buildFilter(filters, { admin: true })
  const [records, total] = await Promise.all([
    MedicineCatalogue.find(filter)
      .sort(buildSort(sort))
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MedicineCatalogue.countDocuments(filter),
  ])
  return {
    medicines: records.map((medicine) => buildMedicineResponse(medicine)),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

async function getAdminMedicineById(id) {
  validateId(id)
  const medicine = await MedicineCatalogue.findById(id).lean()
  if (!medicine) throw createError('Medicine not found', 404)
  return buildMedicineResponse(medicine)
}

async function createAdminMedicine(input, actor) {
  const normalized = validateInput(input)
  const medicine = await MedicineCatalogue.create({
    ...normalized,
    dataSource: normalized.dataSource || 'ADMIN_MANAGED',
    availabilityStatus: normalized.availabilityStatus || 'UNKNOWN',
    isActive: normalized.isActive ?? true,
    prescriptionRequired: normalized.prescriptionRequired ?? false,
  })
  await writeAudit(actor, medicine, 'created', Object.keys(normalized))
  return buildMedicineResponse(medicine)
}

async function updateAdminMedicine(id, input, actor) {
  validateId(id)
  const existing = await MedicineCatalogue.findById(id)
  if (!existing) throw createError('Medicine not found', 404)
  const current = {
    displayedPrice: existing.displayedPrice,
    originalPrice: existing.originalPrice,
    availabilityStatus: existing.availabilityStatus,
    dataVerifiedAt: existing.dataVerifiedAt,
  }
  const updates = validateInput(input, { partial: true, existing: current })
  for (const [field, value] of Object.entries(updates)) existing.set(field, value)
  await existing.save()
  await writeAudit(actor, existing, 'updated', Object.keys(updates))
  return buildMedicineResponse(existing)
}

async function deleteAdminMedicine(id, actor) {
  validateId(id)
  const medicine = await MedicineCatalogue.findById(id)
  if (!medicine) throw createError('Medicine not found', 404)
  if (medicine.imagePublicId) {
    ensureCloudinaryConfigured()
    await cloudinary.uploader.destroy(medicine.imagePublicId, { invalidate: true })
  }
  await MedicineCatalogue.deleteOne({ _id: id })
  await writeAudit(actor, medicine, 'deleted')
  return { id: medicine._id.toString() }
}

async function uploadMedicineImage(id, file, actor) {
  validateId(id)
  if (!file?.buffer) throw createError('A medicine image file is required')
  ensureCloudinaryConfigured()

  const medicine = await MedicineCatalogue.findById(id)
  if (!medicine) throw createError('Medicine not found', 404)

  const upload = await new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream({
      folder: 'medicine-catalogue',
      resource_type: 'image',
      transformation: [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto' }],
    }, (error, result) => {
      if (error) return reject(error)
      resolve(result)
    })
    Readable.from(file.buffer).pipe(uploadStream)
  })

  const previousPublicId = medicine.imagePublicId
  try {
    medicine.imageUrl = upload.secure_url
    medicine.imagePublicId = upload.public_id
    await medicine.save()
    if (previousPublicId) {
      await cloudinary.uploader.destroy(previousPublicId, { invalidate: true })
    }
  } catch (error) {
    await cloudinary.uploader.destroy(upload.public_id, { invalidate: true })
    throw error
  }

  await writeAudit(actor, medicine, 'imageUploaded')
  return buildMedicineResponse(medicine)
}

module.exports = {
  listMedicines,
  getMedicineById,
  listCategories,
  listAdminMedicines,
  getAdminMedicineById,
  createAdminMedicine,
  updateAdminMedicine,
  deleteAdminMedicine,
  uploadMedicineImage,
}
