const medicineCatalogueService = require('../services/medicine-catalogue.service')

function getRequestContext(req) {
  return {
    userId: req.user.userId,
    role: req.user.role,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent') || null,
  }
}

async function list(req, res, next) {
  try {
    const result = await medicineCatalogueService.listAdminMedicines(req.query)
    res.status(200).json({ success: true, message: 'Admin medicine catalogue retrieved successfully', data: result })
  } catch (error) {
    next(error)
  }
}

async function getById(req, res, next) {
  try {
    const medicine = await medicineCatalogueService.getAdminMedicineById(req.params.id)
    res.status(200).json({ success: true, message: 'Admin medicine details retrieved successfully', data: medicine })
  } catch (error) {
    next(error)
  }
}

async function create(req, res, next) {
  try {
    const medicine = await medicineCatalogueService.createAdminMedicine(req.body, getRequestContext(req))
    res.status(201).json({ success: true, message: 'Medicine catalogue product created successfully', data: medicine })
  } catch (error) {
    next(error)
  }
}

async function update(req, res, next) {
  try {
    const medicine = await medicineCatalogueService.updateAdminMedicine(req.params.id, req.body, getRequestContext(req))
    res.status(200).json({ success: true, message: 'Medicine catalogue product updated successfully', data: medicine })
  } catch (error) {
    next(error)
  }
}

async function remove(req, res, next) {
  try {
    const result = await medicineCatalogueService.deleteAdminMedicine(req.params.id, getRequestContext(req))
    res.status(200).json({ success: true, message: 'Medicine catalogue product deleted successfully', data: result })
  } catch (error) {
    next(error)
  }
}

async function uploadImage(req, res, next) {
  try {
    const medicine = await medicineCatalogueService.uploadMedicineImage(
      req.params.id,
      req.file,
      getRequestContext(req),
    )
    res.status(200).json({ success: true, message: 'Medicine image uploaded successfully', data: medicine })
  } catch (error) {
    next(error)
  }
}

module.exports = { list, getById, create, update, remove, uploadImage }
