const { after, test } = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const MedicineCatalogue = require('../src/models/MedicineCatalogue')
const AdminAuditLog = require('../src/models/AdminAuditLog')
const medicineCatalogueService = require('../src/services/medicine-catalogue.service')

const medicines = []
const auditEntries = []
const originalMethods = {
  find: MedicineCatalogue.find,
  findOne: MedicineCatalogue.findOne,
  findById: MedicineCatalogue.findById,
  create: MedicineCatalogue.create,
  countDocuments: MedicineCatalogue.countDocuments,
  deleteOne: MedicineCatalogue.deleteOne,
  distinct: MedicineCatalogue.distinct,
  auditCreate: AdminAuditLog.create,
}

function matches(record, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === '$or') return expected.some((condition) => matches(record, condition))
    const value = record[key]
    if (expected?.$regex) return new RegExp(expected.$regex, expected.$options).test(value || '')
    return value?.toString() === expected?.toString()
  })
}

function createMedicine(data) {
  return {
    _id: new mongoose.Types.ObjectId(),
    genericName: '',
    brand: '',
    manufacturer: '',
    strength: '',
    dosageForm: '',
    description: '',
    imageUrl: '',
    imageZoom: 1,
    imagePositionX: 0,
    imagePositionY: 0,
    aroggaProductUrl: '',
    externalProductId: '',
    displayedPrice: null,
    originalPrice: null,
    availabilityStatus: 'UNKNOWN',
    prescriptionRequired: false,
    dataSource: 'ADMIN_MANAGED',
    dataVerifiedAt: null,
    lastSyncedAt: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...data,
    set(field, value) { this[field] = value },
    async save() { this.updatedAt = new Date(); return this },
  }
}

function findQuery(items) {
  let result = items
  return {
    sort() { return this },
    skip(count) { result = result.slice(count); return this },
    limit(count) { result = result.slice(0, count); return this },
    lean() { return Promise.resolve(result.map((item) => ({ ...item }))) },
  }
}

MedicineCatalogue.find = (filter) => findQuery(medicines.filter((medicine) => matches(medicine, filter)))
MedicineCatalogue.findOne = (filter) => {
  const medicine = medicines.find((entry) => matches(entry, filter)) || null
  return { lean: () => Promise.resolve(medicine ? { ...medicine } : null) }
}
MedicineCatalogue.findById = (id) => {
  const medicine = medicines.find((entry) => entry._id.toString() === id.toString()) || null
  return {
    lean: () => Promise.resolve(medicine ? { ...medicine } : null),
    then(resolve, reject) { return Promise.resolve(medicine).then(resolve, reject) },
  }
}
MedicineCatalogue.create = async (data) => {
  const medicine = createMedicine(data)
  medicines.push(medicine)
  return medicine
}
MedicineCatalogue.countDocuments = async (filter) => medicines.filter((medicine) => matches(medicine, filter)).length
MedicineCatalogue.deleteOne = async (filter) => {
  const index = medicines.findIndex((medicine) => matches(medicine, filter))
  if (index >= 0) medicines.splice(index, 1)
  return { deletedCount: index >= 0 ? 1 : 0 }
}
MedicineCatalogue.distinct = async (field, filter) => (
  [...new Set(medicines.filter((medicine) => matches(medicine, filter)).map((medicine) => medicine[field]))]
)
AdminAuditLog.create = async (entry) => { auditEntries.push(entry); return entry }

after(() => {
  MedicineCatalogue.find = originalMethods.find
  MedicineCatalogue.findOne = originalMethods.findOne
  MedicineCatalogue.findById = originalMethods.findById
  MedicineCatalogue.create = originalMethods.create
  MedicineCatalogue.countDocuments = originalMethods.countDocuments
  MedicineCatalogue.deleteOne = originalMethods.deleteOne
  MedicineCatalogue.distinct = originalMethods.distinct
  AdminAuditLog.create = originalMethods.auditCreate
})

test('admin-managed catalogue validates safe Arogga URLs and verified price data', async () => {
  const actor = { userId: new mongoose.Types.ObjectId(), role: 'ADMIN' }
  const created = await medicineCatalogueService.createAdminMedicine({
    name: 'Napa Extend',
    genericName: 'Paracetamol',
    brand: 'Napa',
    manufacturer: 'Beximco',
    category: 'Pain Relief',
    strength: '665 mg',
    dosageForm: 'Tablet',
    aroggaProductUrl: 'https://www.arogga.com/product/123/napa-extend',
  }, actor)

  assert.equal(created.dataSource, 'ADMIN_MANAGED')
  assert.equal(created.availabilityStatus, 'UNKNOWN')
  assert.equal(created.displayedPrice, null)

  await assert.rejects(
    medicineCatalogueService.updateAdminMedicine(created.id, { displayedPrice: 15 }, actor),
    { statusCode: 400 },
  )
  await assert.rejects(
    medicineCatalogueService.updateAdminMedicine(created.id, {
      aroggaProductUrl: 'https://example.com/product/123',
    }, actor),
    { statusCode: 400 },
  )

  const updated = await medicineCatalogueService.updateAdminMedicine(created.id, {
    displayedPrice: 15,
    originalPrice: 18,
    availabilityStatus: 'AVAILABLE',
    dataVerifiedAt: '2026-12-14T00:00:00.000Z',
    imageZoom: 1.35,
    imagePositionX: 10,
    imagePositionY: -5,
  }, actor)
  assert.equal(updated.displayedPrice, 15)
  assert.equal(updated.availabilityStatus, 'AVAILABLE')
  assert.equal(updated.imageZoom, 1.35)
  assert.equal(updated.imagePositionX, 10)
  assert.equal(updated.imagePositionY, -5)
  assert.equal(auditEntries.length, 2)
})

test('public catalogue returns only active products and hides unverified price data', async () => {
  medicines.length = 0
  medicines.push(
    createMedicine({
      name: 'Active Medicine',
      genericName: 'Active Generic',
      category: 'Tablet',
      dataVerifiedAt: null,
      displayedPrice: 99,
      availabilityStatus: 'AVAILABLE',
      isActive: true,
    }),
    createMedicine({
      name: 'Inactive Medicine',
      category: 'Tablet',
      isActive: false,
    }),
  )

  const result = await medicineCatalogueService.listMedicines({ q: 'Active', category: 'Tablet' })
  assert.equal(result.pagination.total, 1)
  assert.equal(result.medicines[0].name, 'Active Medicine')
  assert.equal(result.medicines[0].displayedPrice, null)
  assert.equal(result.medicines[0].availabilityStatus, 'UNKNOWN')
  assert.deepEqual(await medicineCatalogueService.listCategories(), ['Tablet'])
  await assert.rejects(medicineCatalogueService.listMedicines({ unexpected: 'field' }), { statusCode: 400 })
})
