const healthQrService = require('../services/health-qr.service')

function setPrivateHealthHeaders(res) {
  res.set({
    'Cache-Control': 'private, no-store, max-age=0',
    Pragma: 'no-cache',
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  })
}

async function getQr(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      message: 'Personal health QR settings retrieved',
      data: { qr: await healthQrService.getQrSettings(req.user.userId) },
    })
  } catch (error) {
    next(error)
  }
}

async function generateQr(req, res, next) {
  try {
    res.status(201).json({
      success: true,
      message: 'Personal health QR code generated',
      data: { qr: await healthQrService.generateQr(req.user.userId) },
    })
  } catch (error) {
    next(error)
  }
}

async function updateQrSettings(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      message: 'QR privacy settings saved',
      data: { qr: await healthQrService.updateQrSettings(req.user.userId, req.body) },
    })
  } catch (error) {
    next(error)
  }
}

async function revokeQr(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      message: 'Personal health QR access revoked',
      data: { qr: await healthQrService.revokeQr(req.user.userId) },
    })
  } catch (error) {
    next(error)
  }
}

async function getPublicQr(req, res, next) {
  setPrivateHealthHeaders(res)
  try {
    const data = await healthQrService.getPublicQrOverview(req.params.token)
    res.status(200).json({ success: true, message: 'Emergency health overview retrieved', data })
  } catch (error) {
    next(error)
  }
}

async function createTemporaryShare(req, res, next) {
  try {
    res.status(201).json({
      success: true,
      message: 'Temporary health link created',
      data: { share: await healthQrService.createTemporaryShare(req.user.userId, req.body) },
    })
  } catch (error) {
    next(error)
  }
}

async function listTemporaryShares(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      message: 'Temporary health links retrieved',
      data: { shares: await healthQrService.listTemporaryShares(req.user.userId) },
    })
  } catch (error) {
    next(error)
  }
}

async function revokeTemporaryShare(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      message: 'Temporary health link revoked',
      data: { share: await healthQrService.revokeTemporaryShare(req.user.userId, req.params.id) },
    })
  } catch (error) {
    next(error)
  }
}

async function getPublicTemporaryShare(req, res, next) {
  setPrivateHealthHeaders(res)
  try {
    const data = await healthQrService.getPublicTemporaryOverview(req.params.token)
    res.status(200).json({ success: true, message: 'Shared health overview retrieved', data })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  createTemporaryShare,
  generateQr,
  getPublicQr,
  getPublicTemporaryShare,
  getQr,
  listTemporaryShares,
  revokeQr,
  revokeTemporaryShare,
  updateQrSettings,
}
