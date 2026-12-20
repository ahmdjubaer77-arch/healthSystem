const mongoose = require('mongoose')

const privacySettingsSchema = new mongoose.Schema({
  showName: { type: Boolean, default: false },
  showBloodGroup: { type: Boolean, default: false },
  showAllergies: { type: Boolean, default: false },
  showExistingConditions: { type: Boolean, default: false },
  showCurrentMedications: { type: Boolean, default: false },
  showEmergencyContact: { type: Boolean, default: false },
  showEmergencyMedicalInfo: { type: Boolean, default: false },
}, { _id: false })

const healthQrSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  tokenHash: { type: String, required: true, unique: true, select: false },
  previousTokenHashes: { type: [String], default: [], select: false },
  status: { type: String, enum: ['ACTIVE', 'DISABLED', 'REVOKED'], default: 'ACTIVE', required: true },
  settings: { type: privacySettingsSchema, default: () => ({}) },
  generatedAt: { type: Date, required: true, default: Date.now },
  revokedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'healthQrs' })

module.exports = mongoose.model('HealthQr', healthQrSchema)
