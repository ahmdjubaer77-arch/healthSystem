const express = require('express')
const notificationController = require('../controllers/notification.controller')
const { authenticate } = require('../middleware/auth.middleware')

const router = express.Router()

router.get('/notifications', authenticate, notificationController.getInbox)
router.get('/notifications/preferences', authenticate, notificationController.getPreferences)
router.patch('/notifications/preferences', authenticate, notificationController.updatePreferences)
router.post('/notifications/reminders', authenticate, notificationController.createReminder)
router.patch('/notifications/read-all', authenticate, notificationController.markAllRead)
router.delete('/notifications', authenticate, notificationController.clearInbox)
router.patch('/notifications/:id/read', authenticate, notificationController.markRead)
router.delete('/notifications/:id', authenticate, notificationController.deleteNotification)

module.exports = router
