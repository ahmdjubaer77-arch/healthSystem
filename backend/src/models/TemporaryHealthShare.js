const mongoose = require('mongoose')

const temporaryHealthShareSchema = new mongoose.Schema({
  ownerUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  tokenHash: { type: String, required: true, unique: true, select: false },
  categories: {
    type: [{ type: String, enum: [
      'NAME',
      'BLOOD_GROUP',
      'ALLERGIES',
      'EXISTING_CONDITIONS',
      'CURRENT_MEDICATIONS',
      'EMERGENCY_CONTACT',
      'EMERGENCY_MEDICAL_INFO',
    ] }],
    required: true,
    validate: {
      validator: (categories) => Array.isArray(categories) && categories.length > 0,
      message: 'At least one information category is required',
    },
  },
  status: { type: String, enum: ['ACTIVE', 'REVOKED'], default: 'ACTIVE', required: true, index: true },
  expiresAt: { type: Date, required: true, index: true },
  revokedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'temporaryHealthShares' })

temporaryHealthShareSchema.index({ ownerUserId: 1, createdAt: -1 })

module.exports = mongoose.model('TemporaryHealthShare', temporaryHealthShareSchema)
