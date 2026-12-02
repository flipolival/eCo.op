import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ipPrivado } from '../../lib/ipPrivado.ts'

test('IPv4 privados, locais e reservados são recusados', () => {
  for (const ip of [
    '0.0.0.0', '10.0.0.1', '127.0.0.1', '100.64.0.1', '100.127.255.255',
    '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.168.1.1',
    '192.0.0.1', '192.0.2.1', '198.18.0.1', '198.51.100.1', '203.0.113.1',
    '224.0.0.1', '255.255.255.255',
  ]) {
    assert.equal(ipPrivado(ip), true, ip)
  }
})

test('IPv4 públicos são aceites (incluindo os vizinhos dos intervalos privados)', () => {
  for (const ip of ['8.8.8.8', '1.1.1.1', '93.184.216.34', '100.63.255.255', '100.128.0.1', '172.15.255.255', '172.32.0.1', '192.167.1.1', '192.169.0.1', '198.17.0.1', '198.20.0.1']) {
    assert.equal(ipPrivado(ip), false, ip)
  }
})

test('IPv6 loopback, não especificado, local único, link-local e multicast são recusados', () => {
  for (const ip of ['::', '::1', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'fe80::1%eth0', 'febf::1', 'fec0::1', 'ff02::1']) {
    assert.equal(ipPrivado(ip), true, ip)
  }
})

test('IPv6 com IPv4 embutido segue o IPv4, em todas as grafias', () => {
  for (const ip of ['::ffff:127.0.0.1', '::ffff:7f00:1', '0:0:0:0:0:ffff:7f00:1', '::ffff:10.0.0.1', '::127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2002:a00:1::']) {
    assert.equal(ipPrivado(ip), true, ip)
  }
  assert.equal(ipPrivado('::ffff:8.8.8.8'), false)
  assert.equal(ipPrivado('64:ff9b::808:808'), false)
  assert.equal(ipPrivado('2002:808:808::'), false)
})

test('Teredo e documentação IPv6 são recusados; IPv6 público é aceite', () => {
  assert.equal(ipPrivado('2001::1'), true)
  assert.equal(ipPrivado('2001:db8::1'), true)
  assert.equal(ipPrivado('2606:4700:4700::1111'), false)
  assert.equal(ipPrivado('2001:4860:4860::8888'), false)
})

test('o que não se consegue interpretar é recusado', () => {
  for (const ip of ['', 'localhost', 'exemplo.pt', '1.2.3', '1.2.3.4.5', '256.1.1.1', 'gggg::1', '1::2::3', '12345::1']) {
    assert.equal(ipPrivado(ip), true, ip)
  }
})
