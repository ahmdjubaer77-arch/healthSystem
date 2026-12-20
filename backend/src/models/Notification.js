const mongoose = require('mongoose')
const { NOTIFICATION_CATEGORIES } = require('../constants/notifications')

const notificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  category: {
    type: String,
    enum: NOTIFICATION_CATEGORIES,
    required: true,
  },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  link: { type: String, trim: true, maxlength: 200, default: '' },
  scheduledFor: { type: Date, default: null },
  deliveredAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true, collection: 'notifications' })

notificationSchema.index({ user: 1, deliveredAt: 1, createdAt: -1 })
notificationSchema.index({ category: 1, scheduledFor: 1, deliveredAt: 1 })

module.exports = mongoose.model('Notification', notificationSchema)
