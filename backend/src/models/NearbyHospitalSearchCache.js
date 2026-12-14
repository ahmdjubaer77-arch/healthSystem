const mongoose = require('mongoose')

const nearbyHospitalSearchCacheSchema = new mongoose.Schema({
  cacheKey: { type: String, required: true, unique: true, maxlength: 120 },
  center: {
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
  },
  radiusKm: { type: Number, required: true, min: 1, max: 50 },
  sourceStatus: { type: String, enum: ['OK', 'UNAVAILABLE', 'RATE_LIMITED'], required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true, collection: 'nearbyHospitalSearchCache' })

nearbyHospitalSearchCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

module.exports = mongoose.model('NearbyHospitalSearchCache', nearbyHospitalSearchCacheSchema)
