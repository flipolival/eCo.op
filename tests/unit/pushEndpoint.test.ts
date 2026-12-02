import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chavesPushValidas, endpointPushValido } from '../../lib/pushEndpoint.ts'

test('endpointPushValido aceita os serviços de push dos browsers', () => {
  assert.equal(endpointPushValido('https://fcm.googleapis.com/fcm/send/abc:123'), true)
  assert.equal(endpointPushValido('https://updates.push.services.mozilla.com/wpush/v2/abc'), true)
  assert.equal(endpointPushValido('https://updates-autopush.stage.mozaws.net/x'), false)
  assert.equal(endpointPushValido('https://wns2-par02p.notify.windows.com/w/?token=abc'), true)
  assert.equal(endpointPushValido('https://web.push.apple.com/QWxhZGRpbg'), true)
})

test('endpointPushValido rejeita http, hosts desconhecidos e truques com o URL', () => {
  assert.equal(endpointPushValido('http://fcm.googleapis.com/fcm/send/abc'), false)
  assert.equal(endpointPushValido('https://169.254.169.254/latest/meta-data'), false)
  assert.equal(endpointPushValido('https://localhost/x'), false)
  assert.equal(endpointPushValido('https://fcm.googleapis.com.evil.com/x'), false)
  assert.equal(endpointPushValido('https://evilnotify.windows.com/x'), false)
  assert.equal(endpointPushValido('https://evil.com/.notify.windows.com'), false)
  assert.equal(endpointPushValido('https://fcm.googleapis.com@evil.com/x'), false)
  assert.equal(endpointPushValido('https://user:pw@fcm.googleapis.com/x'), false)
  assert.equal(endpointPushValido('https://fcm.googleapis.com:8443/x'), false)
  assert.equal(endpointPushValido('file:///etc/passwd'), false)
  assert.equal(endpointPushValido('https://fcm.googleapis.com/' + 'a'.repeat(3000)), false)
  assert.equal(endpointPushValido(''), false)
  assert.equal(endpointPushValido(undefined), false)
  assert.equal(endpointPushValido({ toString: () => 'https://fcm.googleapis.com/x' }), false)
})

const p256dh = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url')
const auth = Buffer.alloc(16, 9).toString('base64url')

test('chavesPushValidas aceita chaves no formato do Web Push', () => {
  assert.deepEqual(chavesPushValidas({ p256dh, auth }), { p256dh, auth })
})

test('chavesPushValidas rejeita chaves em falta ou mal formadas (em vez de rebentar)', () => {
  assert.equal(chavesPushValidas(undefined), null)
  assert.equal(chavesPushValidas(null), null)
  assert.equal(chavesPushValidas({}), null)
  assert.equal(chavesPushValidas({ p256dh }), null)
  assert.equal(chavesPushValidas({ auth }), null)
  assert.equal(chavesPushValidas({ p256dh: 'abc', auth }), null)
  assert.equal(chavesPushValidas({ p256dh, auth: 'abc' }), null)
  assert.equal(chavesPushValidas({ p256dh: 123, auth }), null)
  assert.equal(chavesPushValidas({ p256dh: p256dh + '!!', auth }), null)
  assert.equal(chavesPushValidas({ p256dh: Buffer.alloc(65, 7).toString('base64url'), auth }), null)
})
