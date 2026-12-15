const medicineCatalogueService = require('../services/medicine-catalogue.service')

async function list(req, res, next) {
  try {
    const result = await medicineCatalogueService.listMedicines(req.query)
    res.status(200).json({ success: true, message: 'Medicine catalogue retrieved successfully', data: result })
  } catch (error) {
    next(error)
  }
}

async function getById(req, res, next) {
  try {
    const medicine = await medicineCatalogueService.getMedicineById(req.params.id)
    res.status(200).json({ success: true, message: 'Medicine details retrieved successfully', data: medicine })
  } catch (error) {
    next(error)
  }
}

async function categories(req, res, next) {
  try {
    const result = await medicineCatalogueService.listCategories()
    res.status(200).json({ success: true, message: 'Medicine categories retrieved successfully', data: result })
  } catch (error) {
    next(error)
  }
}

module.exports = { list, getById, categories }
