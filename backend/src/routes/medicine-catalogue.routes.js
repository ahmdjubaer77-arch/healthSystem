const express = require('express')
const medicineCatalogueController = require('../controllers/medicine-catalogue.controller')

const router = express.Router()

router.get('/medicine-catalogue', medicineCatalogueController.list)
router.get('/medicine-catalogue/categories', medicineCatalogueController.categories)
router.get('/medicine-catalogue/search', medicineCatalogueController.list)
router.get('/medicine-catalogue/:id', medicineCatalogueController.getById)

module.exports = router
