function createPublicHealthRateLimiter({ limit = 30, windowMs = 60_000, now = Date.now } = {}) {
  const requestsByAddress = new Map()

  return function publicHealthRateLimit(req, res, next) {
    const address = req.ip || req.socket?.remoteAddress || 'unknown'
    const currentTime = now()
    const requests = (requestsByAddress.get(address) || [])
      .filter((timestamp) => currentTime - timestamp < windowMs)

    if (requests.length >= limit) {
      return res.status(429).json({
        success: false,
        message: 'Too many health overview requests. Please try again later.',
        data: null,
        code: 'PUBLIC_HEALTH_RATE_LIMITED',
      })
    }

    requests.push(currentTime)
    requestsByAddress.set(address, requests)

    for (const [key, timestamps] of requestsByAddress) {
      if (!timestamps.some((timestamp) => currentTime - timestamp < windowMs)) {
        requestsByAddress.delete(key)
      }
    }
    if (requestsByAddress.size > 5000) {
      requestsByAddress.delete(requestsByAddress.keys().next().value)
    }

    return next()
  }
}

module.exports = { createPublicHealthRateLimiter }
