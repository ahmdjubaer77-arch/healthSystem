export function getSafeAroggaProductUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return ''

  try {
    const url = new URL(value.trim())
    const allowedHosts = new Set(['arogga.com', 'www.arogga.com'])
    if (
      url.protocol !== 'https:'
      || !allowedHosts.has(url.hostname)
      || !url.pathname.startsWith('/product/')
      || url.search
      || url.hash
      || url.username
      || url.password
      || url.port
    ) {
      return ''
    }
    return url.toString().replace(/\/$/, '')
  } catch {
    return ''
  }
}
