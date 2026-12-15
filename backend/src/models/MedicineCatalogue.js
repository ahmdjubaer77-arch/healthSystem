const mongoose = require('mongoose')

const medicineCatalogueSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160, index: true },
  genericName: { type: String, trim: true, maxlength: 160, default: '' },
  brand: { type: String, trim: true, maxlength: 160, default: '' },
  manufacturer: { type: String, trim: true, maxlength: 160, default: '' },
  category: { type: String, required: true, trim: true, maxlength: 120, index: true },
  strength: { type: String, trim: true, maxlength: 80, default: '' },
  dosageForm: { type: String, trim: true, maxlength: 80, default: '' },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  imageUrl: { type: String, trim: true, maxlength: 1000, default: '' },
  imagePublicId: { type: String, trim: true, maxlength: 300, default: '' },
  imageZoom: { type: Number, min: 1, max: 3, default: 1 },
  imagePositionX: { type: Number, min: -50, max: 50, default: 0 },
  imagePositionY: { type: Number, min: -50, max: 50, default: 0 },
  aroggaProductUrl: { type: String, trim: true, maxlength: 500, default: '' },
  externalProductId: { type: String, trim: true, maxlength: 160, default: '' },
  displayedPrice: { type: Number, min: 0, default: null },
  originalPrice: { type: Number, min: 0, default: null },
  availabilityStatus: {
    type: String,
    enum: ['AVAILABLE', 'UNAVAILABLE', 'UNKNOWN'],
    default: 'UNKNOWN',
    index: true,
  },
  prescriptionRequired: { type: Boolean, default: false },
  dataSource: {
    type: String,
    enum: ['ADMIN_MANAGED', 'AROGGA_FEED'],
    default: 'ADMIN_MANAGED',
    index: true,
  },
  dataVerifiedAt: { type: Date, default: null },
  lastSyncedAt: { type: Date, default: null },
  isActive: { type: Boolean, default: true, index: true },
}, {
  timestamps: true,
  collection: 'medicineCatalogues',
})

medicineCatalogueSchema.index({ isActive: 1, category: 1, name: 1 })
medicineCatalogueSchema.index({ isActive: 1, brand: 1, manufacturer: 1 })
medicineCatalogueSchema.index({ name: 'text', genericName: 'text', brand: 'text', manufacturer: 'text', category: 'text' })
medicineCatalogueSchema.index(
  { externalProductId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalProductId: { $gt: '' } },
  },
)
medicineCatalogueSchema.index(
  { aroggaProductUrl: 1 },
  {
    unique: true,
    partialFilterExpression: { aroggaProductUrl: { $gt: '' } },
  },
)

module.exports = mongoose.model('MedicineCatalogue', medicineCatalogueSchema)
