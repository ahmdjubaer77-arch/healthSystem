const { test } = require('node:test')
const assert = require('node:assert/strict')
const { isAllowedClientOrigin } = require('../src/utils/client-origin')
const app = require('../src/app')

test('accepts the configured client origin exactly', () => {
  assert.equal(
    isAllowedClientOrigin('http://localhost:5173', 'http://localhost:5173', 'development'),
    true,
  )
})

test('accepts the configured Vercel production origin exactly', () => {
  assert.equal(
    isAllowedClientOrigin(
      'https://health-system-iota.vercel.app',
      'https://health-system-iota.vercel.app',
      'production',
    ),
    true,
  )
  assert.equal(
    isAllowedClientOrigin(
      'https://another-site.vercel.app',
      'https://health-system-iota.vercel.app',
      'production',
    ),
    false,
  )
})

test('allows the deployed public health app origin without allowing arbitrary Vercel origins', () => {
  const configuredOrigins = [
    'https://health-system-2p76.vercel.app',
    'https://health-system-jubaer-ahmed-s-projects.vercel.app',
  ].join(',')

  assert.equal(
    isAllowedClientOrigin(
      'https://health-system-2p76.vercel.app',
      configuredOrigins,
      'production',
    ),
    true,
  )
  assert.equal(
    isAllowedClientOrigin('https://unrelated-app.vercel.app', configuredOrigins, 'production'),
    false,
  )
})

test('accepts explicitly configured comma-separated production origins only', () => {
  const configuredOrigins = [
    'https://health-system-iota.vercel.app',
    'https://health-system-kylcpdqp-jubaer-ahmed-s-projects.vercel.app',
  ].join(',')

  assert.equal(
    isAllowedClientOrigin(
      'https://health-system-kylcpdqp-jubaer-ahmed-s-projects.vercel.app',
      configuredOrigins,
      'production',
    ),
    true,
  )
  assert.equal(
    isAllowedClientOrigin('https://another-site.vercel.app', configuredOrigins, 'production'),
    false,
  )
})

test('accepts localhost aliases only in development when protocol and port match', () => {
  assert.equal(
    isAllowedClientOrigin('http://127.0.0.1:5173', 'http://localhost:5173', 'development'),
    true,
  )
  assert.equal(
    isAllowedClientOrigin('http://localhost:5174', 'http://127.0.0.1:5173', 'development'),
    false,
  )
  assert.equal(
    isAllowedClientOrigin('https://localhost:5173', 'http://127.0.0.1:5173', 'development'),
    false,
  )
})

test('never permits localhost aliases in production', () => {
  assert.equal(
    isAllowedClientOrigin('http://127.0.0.1:5173', 'http://localhost:5173', 'production'),
    false,
  )
})

test('responds to the primary Vercel frontend CORS preflight', async () => {
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://health-system-2p76.vercel.app',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    })
    assert.equal(response.status, 204)
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://health-system-2p76.vercel.app')
    assert.match(response.headers.get('access-control-allow-methods') || '', /POST/)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
  }
})
