const { after, test } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const mongoose = require('mongoose')
const HealthQr = require('../src/models/HealthQr')
const TemporaryHealthShare = require('../src/models/TemporaryHealthShare')
const HealthProfile = require('../src/models/HealthProfile')
const HealthAccessEvent = require('../src/models/HealthAccessEvent')
const User = require('../src/models/User')
const healthQrService = require('../src/services/health-qr.service')

const originalMethods = {
  qrFindOne: HealthQr.findOne,
  qrFindOneAndUpdate: HealthQr.findOneAndUpdate,
  temporaryFindOne: TemporaryHealthShare.findOne,
  temporaryCreate: TemporaryHealthShare.create,
  accessEventCreate: HealthAccessEvent.create,
  healthProfileFindOne: HealthProfile.findOne,
  userFindOne: User.findOne,
}

after(() => {
  HealthQr.findOne = originalMethods.qrFindOne
  HealthQr.findOneAndUpdate = originalMethods.qrFindOneAndUpdate
  TemporaryHealthShare.findOne = originalMethods.temporaryFindOne
  TemporaryHealthShare.create = originalMethods.temporaryCreate
  HealthAccessEvent.create = originalMethods.accessEventCreate
  HealthProfile.findOne = originalMethods.healthProfileFindOne
  User.findOne = originalMethods.userFindOne
})

function queryResult(value) {
  return {
    select() { return this },
    lean: async () => value,
  }
}

test('generates distinct random QR tokens while storing only SHA-256 hashes', async () => {
  const savedHashes = []
  HealthQr.findOne = () => ({
    select: async () => null,
  })
  HealthQr.findOneAndUpdate = (_filter, update) => {
    savedHashes.push(update.$set.tokenHash)
    return {
      select: async () => ({
        status: 'ACTIVE',
        settings: {},
        generatedAt: new Date(),
      }),
    }
  }

  const first = await healthQrService.generateQr('65a000000000000000000001')
  const second = await healthQrService.generateQr('65a000000000000000000002')

  assert.match(first.token, /^[A-Za-z0-9_-]{43}$/)
  assert.match(second.token, /^[A-Za-z0-9_-]{43}$/)
  assert.notEqual(first.token, second.token)
  assert.deepEqual(savedHashes, [
    crypto.createHash('sha256').update(first.token).digest('hex'),
    crypto.createHash('sha256').update(second.token).digest('hex'),
  ])
  assert.equal(first.token.includes(savedHashes[0]), false)
})

test('regeneration retains only old token hashes so previous QR codes are denied and auditable', async () => {
  const previousHash = crypto.createHash('sha256').update('c'.repeat(43)).digest('hex')
  let update
  HealthQr.findOne = () => ({
    select: async () => ({ tokenHash: previousHash }),
  })
  HealthQr.findOneAndUpdate = (_filter, values) => {
    update = values
    return {
      select: async () => ({
        tokenHash: values.$set.tokenHash,
        status: 'ACTIVE',
        settings: {},
        generatedAt: new Date(),
      }),
    }
  }

  const generated = await healthQrService.generateQr('65a000000000000000000001')
  assert.deepEqual(update.$push.previousTokenHashes, { $each: [previousHash], $slice: -10 })
  const events = []
  HealthQr.findOne = () => queryResult({
    user: new mongoose.Types.ObjectId('65a000000000000000000001'),
    tokenHash: crypto.createHash('sha256').update(generated.token).digest('hex'),
    previousTokenHashes: [previousHash],
    status: 'ACTIVE',
    settings: {},
  })
  HealthAccessEvent.create = async (event) => events.push(event)
  await assert.rejects(
    healthQrService.getPublicQrOverview('c'.repeat(43)),
    (error) => error.statusCode === 404,
  )
  assert.equal(events[0].action, 'ACCESS_DENIED')
  assert.equal(events[0].result, 'DENIED')
})

test('QR settings are private by default and reject unsupported fields', async () => {
  HealthQr.findOne = () => queryResult(null)
  const defaults = await healthQrService.getQrSettings('65a000000000000000000001')
  assert.equal(defaults.status, 'NOT_GENERATED')
  assert.ok(Object.values(defaults.settings).every((value) => value === false))

  await assert.rejects(
    healthQrService.updateQrSettings('65a000000000000000000001', { showName: true, userId: 'another-user' }),
    (error) => error.statusCode === 400,
  )
})

test('creates a temporary link only with consent and stores its token hash', async () => {
  const ownerId = new mongoose.Types.ObjectId('65a000000000000000000001')
  let savedShare
  const events = []
  User.findOne = () => ({
    select: async () => ({ _id: ownerId }),
  })
  TemporaryHealthShare.create = async (input) => {
    savedShare = input
    return {
      ...input,
      _id: new mongoose.Types.ObjectId('65a000000000000000000005'),
      status: 'ACTIVE',
      createdAt: new Date(),
    }
  }
  HealthAccessEvent.create = async (event) => events.push(event)

  const share = await healthQrService.createTemporaryShare(ownerId.toString(), {
    categories: ['NAME', 'ALLERGIES'],
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    consentConfirmed: true,
  })
  assert.match(share.token, /^[A-Za-z0-9_-]{43}$/)
  assert.deepEqual(savedShare.categories, ['NAME', 'ALLERGIES'])
  assert.equal(
    savedShare.tokenHash,
    crypto.createHash('sha256').update(share.token).digest('hex'),
  )
  assert.equal(JSON.stringify(events).includes(share.token), false)
  assert.equal(events[0].action, 'SHARE_GRANTED')
  assert.equal(events[0].accessType, 'TEMPORARY_LINK')

  await assert.rejects(
    healthQrService.createTemporaryShare(ownerId.toString(), {
      categories: ['NAME'],
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      consentConfirmed: false,
    }),
    (error) => error.statusCode === 400,
  )
})

test('public QR overview includes only enabled, non-empty profile fields and records access', async () => {
  const ownerId = new mongoose.Types.ObjectId('65a000000000000000000001')
  const qrId = new mongoose.Types.ObjectId('65a000000000000000000003')
  const events = []
  HealthQr.findOne = () => queryResult({
    _id: qrId,
    user: ownerId,
    tokenHash: crypto.createHash('sha256').update('a'.repeat(43)).digest('hex'),
    status: 'ACTIVE',
    settings: { showName: true, showAllergies: true, showBloodGroup: false },
  })
  User.findOne = (filter) => {
    assert.deepEqual(filter, { _id: ownerId, accountStatus: 'ACTIVE' })
    return queryResult({ _id: ownerId, name: 'Example Patient', email: 'private@example.test' })
  }
  HealthProfile.findOne = (filter) => {
    assert.deepEqual(filter, { user: ownerId })
    return queryResult({
      user: ownerId,
      bloodGroup: 'A+',
      allergies: ['Peanuts'],
      existingConditions: ['Hidden condition'],
      emergencyMedicalInfo: 'Hidden emergency note',
    })
  }
  HealthAccessEvent.create = async (event) => events.push(event)

  const result = await healthQrService.getPublicQrOverview('a'.repeat(43))
  assert.deepEqual(result.overview, {
    NAME: 'Example Patient',
    ALLERGIES: ['Peanuts'],
  })
  assert.equal(JSON.stringify(result).includes('private@example.test'), false)
  assert.equal(JSON.stringify(result).includes(ownerId.toString()), false)
  assert.equal(JSON.stringify(result).includes('Hidden condition'), false)
  assert.equal(events.length, 1)
  assert.equal(events[0].accessType, 'EMERGENCY_QR')
  assert.equal(events[0].action, 'VIEW')
  assert.deepEqual(events[0].categories, ['NAME', 'ALLERGIES'])
  assert.equal(events[0].actorUserId, null)
})

test('expired temporary health links are denied and access is logged', async () => {
  const ownerId = new mongoose.Types.ObjectId('65a000000000000000000001')
  const events = []
  TemporaryHealthShare.findOne = () => queryResult({
    _id: new mongoose.Types.ObjectId('65a000000000000000000004'),
    ownerUserId: ownerId,
    categories: ['NAME'],
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() - 1000),
  })
  HealthAccessEvent.create = async (event) => events.push(event)

  await assert.rejects(
    healthQrService.getPublicTemporaryOverview('b'.repeat(43)),
    (error) => error.statusCode === 410 && error.code === 'SHARE_EXPIRED',
  )
  assert.equal(events.length, 1)
  assert.equal(events[0].accessType, 'TEMPORARY_LINK')
  assert.equal(events[0].action, 'ACCESS_DENIED')
  assert.equal(events[0].result, 'DENIED')
})
