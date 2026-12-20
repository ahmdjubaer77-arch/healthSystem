const mongoose = require('mongoose')
const Notification = require('../models/Notification')
const User = require('../models/User')
const {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PREFERENCE_DEFAULTS,
} = require('../constants/notifications')

const MAX_PAGE_SIZE = 50
const MAX_REMINDER_DAYS = 365

function createError(message, statusCode) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function normalizePreferences(preferences = {}) {
  return Object.fromEntries(
    Object.entries(NOTIFICATION_PREFERENCE_DEFAULTS).map(([key, defaultValue]) => [
      key,
      typeof preferences[key] === 'boolean' ? preferences[key] : defaultValue,
    ]),
  )
}

function normalizeLink(value = '') {
  if (typeof value !== 'string' || value.length > 200) {
    throw createError('Notification link must be a path within this application.', 400)
  }
  const link = value.trim()
  if (link && (!link.startsWith('/') || link.startsWith('//') || link.includes('\\'))) {
    throw createError('Notification link must be a path within this application.', 400)
  }
  return link
}

function validateNotificationContent(input, { maxMessageLength = 1000 } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('Notification content is required.', 400)
  }
  const allowedFields = new Set(['category', 'title', 'message', 'link'])
  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) throw createError(`Notification field cannot be set: ${field}`, 400)
  }
  if (typeof input.category !== 'string' || !NOTIFICATION_CATEGORIES.includes(input.category)) {
    throw createError('Notification category is invalid.', 400)
  }
  if (typeof input.title !== 'string' || !input.title.trim() || input.title.trim().length > 120) {
    throw createError('Notification title must be between 1 and 120 characters.', 400)
  }
  if (typeof input.message !== 'string' || !input.message.trim() || input.message.trim().length > maxMessageLength) {
    throw createError(`Notification message must be between 1 and ${maxMessageLength} characters.`, 400)
  }
  return {
    category: input.category,
    title: input.title.trim(),
    message: input.message.trim(),
    link: normalizeLink(input.link),
  }
}

function serializeNotification(notification) {
  return {
    id: notification._id.toString(),
    category: notification.category,
    title: notification.title,
    message: notification.message,
    link: notification.link || '',
    readAt: notification.readAt || null,
    createdAt: notification.createdAt,
    scheduledFor: notification.scheduledFor || null,
    deliveredAt: notification.deliveredAt || null,
  }
}

async function createNotification(userId, input) {
  if (!mongoose.isValidObjectId(userId)) throw createError('Notification recipient is invalid.', 400)
  const content = validateNotificationContent(input)
  const user = await User.findById(userId).select('notificationPreferences accountStatus').lean()
  if (!user || user.accountStatus !== 'ACTIVE') return null
  if (!normalizePreferences(user.notificationPreferences)[content.category]) return null

  const notification = await Notification.create({
    user: userId,
    ...content,
    deliveredAt: new Date(),
  })
  return serializeNotification(notification)
}

async function createNotificationSafely(userId, input) {
  try {
    return await createNotification(userId, input)
  } catch (error) {
    console.error(`Unable to create ${input.category} notification:`, error.message)
    return null
  }
}

function parseInboxQuery(query = {}) {
  const allowedFields = new Set(['page', 'limit', 'unread'])
  for (const field of Object.keys(query)) {
    if (!allowedFields.has(field)) throw createError(`Unsupported notification filter: ${field}`, 400)
  }
  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 20 : Number(query.limit)
  if (!Number.isInteger(page) || page < 1) throw createError('Page must be a positive integer.', 400)
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    throw createError(`Limit must be between 1 and ${MAX_PAGE_SIZE}.`, 400)
  }
  if (query.unread !== undefined && !['true', 'false'].includes(String(query.unread))) {
    throw createError('Unread filter must be true or false.', 400)
  }
  return { page, limit, unread: query.unread === 'true' }
}

async function getInbox(userId, query = {}) {
  const { page, limit, unread } = parseInboxQuery(query)
  const filter = { user: userId, deliveredAt: { $ne: null } }
  if (unread) filter.readAt = null

  const [notifications, total, unreadCount, upcomingReminders] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, deliveredAt: { $ne: null }, readAt: null }),
    Notification.find({
      user: userId,
      category: 'healthReminders',
      scheduledFor: { $gt: new Date() },
      deliveredAt: null,
    }).sort({ scheduledFor: 1 }).limit(20).lean(),
  ])
  return {
    notifications: notifications.map(serializeNotification),
    upcomingReminders: upcomingReminders.map(serializeNotification),
    unreadCount,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

async function getPreferences(userId) {
  const user = await User.findById(userId).select('notificationPreferences').lean()
  if (!user) throw createError('User profile not found.', 404)
  return normalizePreferences(user.notificationPreferences)
}

async function updatePreferences(userId, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('Notification preferences are required.', 400)
  }
  const entries = Object.entries(input)
  if (!entries.length) throw createError('At least one notification preference is required.', 400)
  const updates = {}
  for (const [key, value] of entries) {
    if (!Object.hasOwn(NOTIFICATION_PREFERENCE_DEFAULTS, key)) {
      throw createError(`Notification preference cannot be changed: ${key}`, 400)
    }
    if (typeof value !== 'boolean') throw createError(`${key} must be true or false.`, 400)
    updates[key] = value
  }

  const user = await User.findById(userId)
  if (!user) throw createError('User profile not found.', 404)
  for (const [key, value] of Object.entries(updates)) {
    user.set(`notificationPreferences.${key}`, value)
  }
  await user.save()

  if (updates.healthReminders === false) {
    await Notification.deleteMany({ user: userId, category: 'healthReminders', deliveredAt: null })
  }
  return normalizePreferences(user.notificationPreferences)
}

async function markRead(userId, notificationId) {
  if (!mongoose.isValidObjectId(notificationId)) throw createError('Notification not found.', 404)
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId, deliveredAt: { $ne: null } },
    { $set: { readAt: new Date() } },
    { new: true },
  ).lean()
  if (!notification) throw createError('Notification not found.', 404)
  return serializeNotification(notification)
}

async function markAllRead(userId) {
  const result = await Notification.updateMany(
    { user: userId, deliveredAt: { $ne: null }, readAt: null },
    { $set: { readAt: new Date() } },
  )
  return { modifiedCount: result.modifiedCount ?? result.nModified ?? 0 }
}

async function deleteNotification(userId, notificationId) {
  if (!mongoose.isValidObjectId(notificationId)) throw createError('Notification not found.', 404)
  const notification = await Notification.findOneAndDelete({ _id: notificationId, user: userId })
  if (!notification) throw createError('Notification not found.', 404)
  return { deleted: true }
}

async function clearInbox(userId) {
  const result = await Notification.deleteMany({ user: userId, deliveredAt: { $ne: null } })
  return { deletedCount: result.deletedCount ?? result.n ?? 0 }
}

async function createHealthReminder(userId, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('A reminder is required.', 400)
  }
  const allowedFields = new Set(['title', 'message', 'scheduledFor'])
  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) throw createError(`Reminder field cannot be set: ${field}`, 400)
  }
  if (typeof input.title !== 'string' || !input.title.trim() || input.title.trim().length > 120) {
    throw createError('Reminder title must be between 1 and 120 characters.', 400)
  }
  const message = typeof input.message === 'string' ? input.message.trim() : ''
  if (message.length > 500) throw createError('Reminder note must be no more than 500 characters.', 400)
  if (typeof input.scheduledFor !== 'string') throw createError('Choose a reminder date and time.', 400)
  const scheduledFor = new Date(input.scheduledFor)
  const now = new Date()
  if (Number.isNaN(scheduledFor.getTime()) || scheduledFor.getTime() < now.getTime() + 60_000) {
    throw createError('Reminder time must be at least one minute in the future.', 400)
  }
  if (scheduledFor.getTime() > now.getTime() + MAX_REMINDER_DAYS * 24 * 60 * 60 * 1000) {
    throw createError('Reminder time must be within the next year.', 400)
  }

  const preferences = await getPreferences(userId)
  if (!preferences.healthReminders) {
    throw createError('Turn on health reminders before scheduling one.', 409)
  }
  const reminder = await Notification.create({
    user: userId,
    category: 'healthReminders',
    title: input.title.trim(),
    message: message || 'Your scheduled health reminder is due.',
    link: '/health',
    scheduledFor,
    deliveredAt: null,
  })
  return serializeNotification(reminder)
}

async function processDueHealthReminders(now = new Date()) {
  const dueReminders = await Notification.find({
    category: 'healthReminders',
    scheduledFor: { $lte: now },
    deliveredAt: null,
  }).select('_id user').limit(500).lean()

  let deliveredCount = 0
  for (const reminder of dueReminders) {
    const user = await User.findById(reminder.user).select('accountStatus notificationPreferences').lean()
    const preferences = normalizePreferences(user?.notificationPreferences)
    if (!user || user.accountStatus !== 'ACTIVE' || !preferences.healthReminders) {
      await Notification.deleteOne({ _id: reminder._id, deliveredAt: null })
      continue
    }
    const result = await Notification.updateOne(
      { _id: reminder._id, deliveredAt: null, scheduledFor: { $lte: now } },
      { $set: { deliveredAt: now } },
    )
    if (result.modifiedCount || result.nModified) deliveredCount += 1
  }
  return deliveredCount
}

async function createAnnouncement(actorId, input) {
  const content = validateNotificationContent({ ...input, category: 'announcements' }, { maxMessageLength: 500 })
  let sentCount = 0
  let batch = []
  const recipients = User.find({
    accountStatus: 'ACTIVE',
    $or: [
      { 'notificationPreferences.announcements': true },
      { 'notificationPreferences.announcements': { $exists: false } },
    ],
  }).select('_id').lean().cursor()

  for await (const user of recipients) {
    batch.push({
      user: user._id,
      category: 'announcements',
      title: content.title,
      message: content.message,
      link: content.link,
      createdBy: actorId,
      deliveredAt: new Date(),
    })
    if (batch.length >= 500) {
      const created = await Notification.insertMany(batch, { ordered: false })
      sentCount += created.length
      batch = []
    }
  }
  if (batch.length) {
    const created = await Notification.insertMany(batch, { ordered: false })
    sentCount += created.length
  }
  return { sentCount }
}

function startReminderWorker({ intervalMs = 60_000 } = {}) {
  let running = false
  const process = async () => {
    if (running) return
    running = true
    try {
      await processDueHealthReminders()
    } catch (error) {
      console.error('Unable to deliver scheduled health reminders:', error.message)
    } finally {
      running = false
    }
  }
  const timer = setInterval(process, intervalMs)
  timer.unref()
  void process()
  return () => clearInterval(timer)
}

module.exports = {
  createNotification,
  createNotificationSafely,
  getInbox,
  getPreferences,
  updatePreferences,
  markRead,
  markAllRead,
  deleteNotification,
  clearInbox,
  createHealthReminder,
  processDueHealthReminders,
  createAnnouncement,
  startReminderWorker,
  normalizePreferences,
  validateNotificationContent,
  parseInboxQuery,
}
