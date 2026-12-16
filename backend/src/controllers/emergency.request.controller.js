const emergencyRequestService = require('../services/emergency.request.service')

async function create(req, res, next) {
  try {
    const request = await emergencyRequestService.createEmergencyRequest(req.user.userId, req.body)
    res.status(201).json({
      success: true,
      message: 'Your request was submitted for administrator review',
      data: request,
    })
  } catch (error) {
    next(error)
  }
}

async function listMine(req, res, next) {
  try {
    const result = await emergencyRequestService.getMyEmergencyRequests(req.user.userId)
    res.status(200).json({
      success: true,
      message: 'Your emergency support requests were retrieved successfully',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

module.exports = { create, listMine }
