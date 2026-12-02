import { test } from 'node:test'
import assert from 'node:assert/strict'
import { caminhoSeguro } from '../../lib/proximo.ts'

test('caminhoSeguro aceita caminhos relativos da app', () => {
  assert.equal(caminhoSeguro('/'), '/')
  assert.equal(caminhoSeguro('/produtos?x=1#a'), '/produtos?x=1#a')
  assert.equal(caminhoSeguro('/comunidades/abc/economia'), '/comunidades/abc/economia')
})

test('caminhoSeguro rejeita vazio e valores que não começam por /', () => {
  assert.equal(caminhoSeguro(null), null)
  assert.equal(caminhoSeguro(undefined), null)
  assert.equal(caminhoSeguro(''), null)
  assert.equal(caminhoSeguro('produtos'), null)
  assert.equal(caminhoSeguro('https://evil.com'), null)
  assert.equal(caminhoSeguro('javascript:alert(1)'), null)
})

test('caminhoSeguro rejeita URLs relativos ao protocolo e barras invertidas', () => {
  assert.equal(caminhoSeguro('//evil.com'), null)
  assert.equal(caminhoSeguro('/\\evil.com'), null)
  assert.equal(caminhoSeguro('\\\\evil.com'), null)
})

test('caminhoSeguro rejeita tabs, quebras de linha e outros caracteres de controlo', () => {
  assert.equal(caminhoSeguro('/\t/evil.com'), null)
  assert.equal(caminhoSeguro('/\n/evil.com'), null)
  assert.equal(caminhoSeguro('/\r/evil.com'), null)
  assert.equal(caminhoSeguro('/\u0000x'), null)
  assert.equal(caminhoSeguro('/\u007fx'), null)
})
