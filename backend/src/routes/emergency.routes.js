const express = require('express')
const emergencyRequestController = require('../controllers/emergency.request.controller')
const { authenticate } = require('../middleware/auth.middleware')
const { requireRole } = require('../middleware/role.middleware')

const router = express.Router()

router.get('/emergency/requests/mine', authenticate, requireRole('PATIENT'), emergencyRequestController.listMine)
router.post('/emergency/requests', authenticate, requireRole('PATIENT'), emergencyRequestController.create)

module.exports = router
