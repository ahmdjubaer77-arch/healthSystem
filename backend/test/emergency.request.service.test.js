const { after, test } = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const EmergencyRequest = require('../src/models/EmergencyRequest')
const User = require('../src/models/User')
const AdminAuditLog = require('../src/models/AdminAuditLog')
const emergencyRequestService = require('../src/services/emergency.request.service')

const requests = []
const auditEntries = []
const originalMethods = {
  create: EmergencyRequest.create,
  find: EmergencyRequest.find,
  userFindById: User.findById,
  auditCreate: AdminAuditLog.create,
}

EmergencyRequest.create = async (data) => {
  const request = {
    _id: new mongoose.Types.ObjectId(),
    ...data,
    createdAt: new Date(),
    updatedAt: new Date(),
  }
  requests.push(request)
  return request
}

EmergencyRequest.find = (filter) => {
  let matches = requests.filter((request) => request.requesterId.toString() === filter.requesterId.toString())
  return {
    sort() { return this },
    limit(count) { matches = matches.slice(0, count); return this },
    lean() { return Promise.resolve(matches.map((request) => ({ ...request }))) },
  }
}

User.findById = () => ({
  select() { return this },
  lean() { return Promise.resolve({ name: 'Test Patient', accountStatus: 'ACTIVE', role: 'PATIENT' }) },
})

AdminAuditLog.create = async (entry) => {
  auditEntries.push(entry)
  return entry
}

after(() => {
  EmergencyRequest.create = originalMethods.create
  EmergencyRequest.find = originalMethods.find
  User.findById = originalMethods.userFindById
  AdminAuditLog.create = originalMethods.auditCreate
})

test('patient can submit a consented, broad-location request and retrieve only their own status', async () => {
  const requesterId = new mongoose.Types.ObjectId().toString()
  const otherRequesterId = new mongoose.Types.ObjectId()
  const created = await emergencyRequestService.createEmergencyRequest(requesterId, {
    requestType: 'AMBULANCE',
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Savar',
    area: 'Sector 4',
    locationType: 'HOME',
    contactPhone: '+880 1700-000000',
    contactPhoneConsent: true,
  })

  assert.equal(created.requesterName, 'Test Patient')
  assert.equal(created.status, 'PENDING')
  assert.equal(created.area, 'Sector 4')
  assert.equal(Object.hasOwn(created, 'contactPhone'), false)
  assert.equal(auditEntries[0].action, 'EMERGENCY_REQUEST_CREATED')
  assert.equal(JSON.stringify(auditEntries[0].details).includes('+880'), false)

  requests.push({
    _id: new mongoose.Types.ObjectId(),
    requesterId: otherRequesterId,
    requesterName: 'Another Patient',
    requestType: 'HOSPITAL',
    status: 'PENDING',
    createdAt: new Date(),
  })
  const mine = await emergencyRequestService.getMyEmergencyRequests(requesterId)
  assert.deepEqual(mine.requests.map((request) => request.id), [created.id])
})

test('emergency intake rejects unknown precise-location fields and missing consent or location', async () => {
  const requesterId = new mongoose.Types.ObjectId().toString()
  const baseInput = {
    requestType: 'AMBULANCE',
    district: 'Dhaka',
    locationType: 'HOME',
    contactPhone: '01700000000',
    contactPhoneConsent: true,
  }

  await assert.rejects(
    emergencyRequestService.createEmergencyRequest(requesterId, { ...baseInput, latitude: 23.8 }),
    { statusCode: 400 },
  )
  await assert.rejects(
    emergencyRequestService.createEmergencyRequest(requesterId, { ...baseInput, contactPhoneConsent: false }),
    { statusCode: 400 },
  )
  await assert.rejects(
    emergencyRequestService.createEmergencyRequest(requesterId, { ...baseInput, district: '' }),
    { statusCode: 400 },
  )
  await assert.rejects(
    emergencyRequestService.createEmergencyRequest(requesterId, {
      ...baseInput,
      division: 'Chattogram',
      district: 'Dhaka',
      upazila: 'Savar',
    }),
    { statusCode: 400 },
  )
  await assert.rejects(
    emergencyRequestService.createEmergencyRequest(requesterId, { ...baseInput, requestType: 'DISPATCH_NOW' }),
    { statusCode: 400 },
  )
})
