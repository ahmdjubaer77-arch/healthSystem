const path = require('path')
const multer = require('multer')

const MAX_MEDICINE_IMAGE_SIZE = 5 * 1024 * 1024
const allowedImageTypes = {
  'image/jpeg': new Set(['.jpg', '.jpeg']),
  'image/png': new Set(['.png']),
  'image/webp': new Set(['.webp']),
}

const parser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_MEDICINE_IMAGE_SIZE,
    files: 1,
  },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase()
    if (!allowedImageTypes[file.mimetype] || !allowedImageTypes[file.mimetype].has(extension)) {
      return callback(new Error('Medicine image must be JPG, JPEG, PNG, or WEBP'))
    }
    callback(null, true)
  },
})

function uploadMedicineImage(req, res, next) {
  parser.single('image')(req, res, (error) => {
    if (error) {
      const uploadError = new Error(error.code === 'LIMIT_FILE_SIZE'
        ? 'Medicine image must be 5 MB or smaller'
        : 'Medicine image must be JPG, JPEG, PNG, or WEBP')
      uploadError.statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      return next(uploadError)
    }
    if (!req.file) {
      const missingFileError = new Error('A medicine image file is required')
      missingFileError.statusCode = 400
      return next(missingFileError)
    }
    next()
  })
}

module.exports = { uploadMedicineImage, MAX_MEDICINE_IMAGE_SIZE }
