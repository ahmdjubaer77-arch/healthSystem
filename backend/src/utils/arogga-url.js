function createUrlError(message) {
  const error = new Error(message)
  error.statusCode = 400
  return error
}

function parseHttpsUrl(value, fieldName, maxLength = 500) {
  if (typeof value !== 'string' || !value.trim()) {
    throw createUrlError(`${fieldName} must be a valid HTTPS URL`)
  }

  const normalized = value.trim()
  if (normalized.length > maxLength) {
    throw createUrlError(`${fieldName} is too long`)
  }

  let parsed
  try {
    parsed = new URL(normalized)
  } catch {
    throw createUrlError(`${fieldName} must be a valid HTTPS URL`)
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
    throw createUrlError(`${fieldName} must be a valid HTTPS URL`)
  }

  return parsed
}

function validateAroggaProductUrl(value) {
  if (value === undefined || value === null || value === '') return ''

  const parsed = parseHttpsUrl(value, 'Arogga product URL')
  const allowedHosts = new Set(['arogga.com', 'www.arogga.com'])
  if (!allowedHosts.has(parsed.hostname) || !parsed.pathname.startsWith('/product/')) {
    throw createUrlError('Arogga product URL must point to an Arogga product page')
  }

  if (parsed.search || parsed.hash) {
    throw createUrlError('Arogga product URL must not contain query parameters or fragments')
  }

  return parsed.toString().replace(/\/$/, '')
}

function validateImageUrl(value) {
  if (value === undefined || value === null || value === '') return ''

  const parsed = parseHttpsUrl(value, 'Medicine image URL', 1000)
  const allowedHosts = new Set([
    'res.cloudinary.com',
    'cdn2.arogga.com',
    'arogga.com',
    'www.arogga.com',
  ])

  if (!allowedHosts.has(parsed.hostname)) {
    throw createUrlError('Medicine image URL uses an unsupported host')
  }

  return parsed.toString()
}

module.exports = {
  validateAroggaProductUrl,
  validateImageUrl,
}
