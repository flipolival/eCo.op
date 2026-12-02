import { test } from 'node:test'
import assert from 'node:assert/strict'
import { percentagemPerdida, TAXA_DEPRECIACAO_DIARIA } from '../../lib/depreciacao.ts'

const perto = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`)

test('a taxa diária é de 1%', () => {
  assert.equal(TAXA_DEPRECIACAO_DIARIA, 0.01)
})

test('sem dias de desuso não se perde nada', () => {
  assert.equal(percentagemPerdida(0), 0)
})

test('um dia perde 1%; a perda é composta (não linear)', () => {
  perto(percentagemPerdida(1), 0.01)
  perto(percentagemPerdida(2), 1 - 0.99 ** 2)
  assert.ok(percentagemPerdida(30) < 0.3, 'composta: 30 dias perdem menos de 30%')
})

test('marcos usados pelos avisos do cron (10%, 25%, 50%, 75%, 90%)', () => {
  // Primeiro dia inteiro em que cada limiar é atingido, com a taxa de 1%.
  const dia = (limiar: number) => Math.ceil(Math.log(1 - limiar) / Math.log(1 - TAXA_DEPRECIACAO_DIARIA))
  assert.equal(dia(0.1), 11)
  assert.equal(dia(0.25), 29)
  assert.equal(dia(0.5), 69)
  assert.equal(dia(0.75), 138)
  assert.equal(dia(0.9), 230)
  for (const limiar of [0.1, 0.25, 0.5, 0.75, 0.9]) {
    assert.ok(percentagemPerdida(dia(limiar)) >= limiar, `no dia ${dia(limiar)} atinge ${limiar}`)
    assert.ok(percentagemPerdida(dia(limiar) - 1) < limiar, `no dia anterior ainda não atinge ${limiar}`)
  }
})

test('é monótona crescente, aceita frações de dia e nunca chega a 100%', () => {
  let anterior = 0
  for (let d = 0.5; d <= 1000; d += 25) {
    const atual = percentagemPerdida(d)
    assert.ok(atual > anterior)
    assert.ok(atual < 1)
    anterior = atual
  }
  perto(percentagemPerdida(0.5), 1 - 0.99 ** 0.5)
})

test('aceita uma taxa diferente', () => {
  perto(percentagemPerdida(10, 0.1), 1 - 0.9 ** 10)
})
