const notificationService = require('../services/notification.service')

async function getInbox(req, res, next) {
  try {
    const inbox = await notificationService.getInbox(req.user.userId, req.query)
    res.status(200).json({ success: true, message: 'Notifications retrieved successfully.', data: inbox })
  } catch (error) {
    next(error)
  }
}

async function getPreferences(req, res, next) {
  try {
    const preferences = await notificationService.getPreferences(req.user.userId)
    res.status(200).json({ success: true, message: 'Notification preferences retrieved successfully.', data: { preferences } })
  } catch (error) {
    next(error)
  }
}

async function updatePreferences(req, res, next) {
  try {
    const preferences = await notificationService.updatePreferences(req.user.userId, req.body)
    res.status(200).json({ success: true, message: 'Notification preferences saved.', data: { preferences } })
  } catch (error) {
    next(error)
  }
}

async function createReminder(req, res, next) {
  try {
    const reminder = await notificationService.createHealthReminder(req.user.userId, req.body)
    res.status(201).json({ success: true, message: 'Health reminder scheduled.', data: { reminder } })
  } catch (error) {
    next(error)
  }
}

async function markRead(req, res, next) {
  try {
    const notification = await notificationService.markRead(req.user.userId, req.params.id)
    res.status(200).json({ success: true, message: 'Notification marked as read.', data: { notification } })
  } catch (error) {
    next(error)
  }
}

async function markAllRead(req, res, next) {
  try {
    const result = await notificationService.markAllRead(req.user.userId)
    res.status(200).json({ success: true, message: 'Notifications marked as read.', data: result })
  } catch (error) {
    next(error)
  }
}

async function deleteNotification(req, res, next) {
  try {
    const result = await notificationService.deleteNotification(req.user.userId, req.params.id)
    res.status(200).json({ success: true, message: 'Notification deleted.', data: result })
  } catch (error) {
    next(error)
  }
}

async function clearInbox(req, res, next) {
  try {
    const result = await notificationService.clearInbox(req.user.userId)
    res.status(200).json({ success: true, message: 'Notification inbox cleared.', data: result })
  } catch (error) {
    next(error)
  }
}

async function createAnnouncement(req, res, next) {
  try {
    const result = await notificationService.createAnnouncement(req.user.userId, req.body)
    res.status(201).json({ success: true, message: 'Announcement delivered to notification inboxes.', data: result })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getInbox,
  getPreferences,
  updatePreferences,
  createReminder,
  markRead,
  markAllRead,
  deleteNotification,
  clearInbox,
  createAnnouncement,
}
