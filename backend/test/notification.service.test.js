const { after, test } = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const Notification = require('../src/models/Notification')
const User = require('../src/models/User')
const notificationService = require('../src/services/notification.service')

const originalFindById = User.findById
const originalCreate = Notification.create

after(() => {
  User.findById = originalFindById
  Notification.create = originalCreate
})

test('notification preferences retain explicit opt-outs and default missing categories on', () => {
  assert.deepEqual(notificationService.normalizePreferences({ bloodEmergency: false }), {
    bloodEmergency: false,
    healthReminders: true,
    accountSecurity: true,
    announcements: true,
  })
})

test('notification content accepts internal links and rejects external destinations', () => {
  assert.deepEqual(notificationService.validateNotificationContent({
    category: 'bloodEmergency',
    title: '  Request received  ',
    message: '  We received your request.  ',
    link: '/blood/requests',
  }), {
    category: 'bloodEmergency',
    title: 'Request received',
    message: 'We received your request.',
    link: '/blood/requests',
  })

  assert.throws(() => notificationService.validateNotificationContent({
    category: 'bloodEmergency',
    title: 'Request received',
    message: 'We received your request.',
    link: 'https://example.com',
  }), { statusCode: 400 })
  assert.throws(() => notificationService.validateNotificationContent({
    category: 'bloodEmergency',
    title: 'Request received',
    message: 'We received your request.',
    user: new mongoose.Types.ObjectId(),
  }), { statusCode: 400 })
})

test('notification inbox query enforces pagination bounds', () => {
  assert.deepEqual(notificationService.parseInboxQuery({}), { page: 1, limit: 20, unread: false })
  assert.deepEqual(notificationService.parseInboxQuery({ page: '2', limit: '10', unread: 'true' }), {
    page: 2,
    limit: 10,
    unread: true,
  })
  assert.throws(() => notificationService.parseInboxQuery({ limit: '51' }), { statusCode: 400 })
  assert.throws(() => notificationService.parseInboxQuery({ unread: 'yes' }), { statusCode: 400 })
})

test('creating a notification honors the recipient category preference', async () => {
  const userId = new mongoose.Types.ObjectId()
  const preferences = { bloodEmergency: false }
  const createdNotifications = []
  User.findById = () => ({
    select() { return this },
    async lean() {
      return { accountStatus: 'ACTIVE', notificationPreferences: preferences }
    },
  })
  Notification.create = async (input) => {
    const notification = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(), ...input }
    createdNotifications.push(notification)
    return notification
  }

  const input = {
    category: 'bloodEmergency',
    title: 'Request received',
    message: 'We received your request.',
  }
  assert.equal(await notificationService.createNotification(userId, input), null)
  assert.equal(createdNotifications.length, 0)

  preferences.bloodEmergency = true
  const created = await notificationService.createNotification(userId, input)
  assert.equal(created.category, 'bloodEmergency')
  assert.equal(created.title, input.title)
  assert.equal(createdNotifications.length, 1)
})
