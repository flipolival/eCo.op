import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocosDeProdutores, estadoDaSubscricao } from '../../lib/subscricao.ts'

test('estadoDaSubscricao mapeia os estados do Stripe', () => {
  assert.equal(estadoDaSubscricao('active'), 'ativa')
  assert.equal(estadoDaSubscricao('trialing'), 'ativa')
  assert.equal(estadoDaSubscricao('past_due'), 'atrasada')
  assert.equal(estadoDaSubscricao('unpaid'), 'atrasada')
  assert.equal(estadoDaSubscricao('canceled'), 'cancelada')
  assert.equal(estadoDaSubscricao('incomplete_expired'), 'cancelada')
})

test('estadoDaSubscricao devolve null (sem alteração) para incomplete e paused', () => {
  assert.equal(estadoDaSubscricao('incomplete'), null)
  assert.equal(estadoDaSubscricao('paused'), null)
})

test('blocosDeProdutores: um bloco por cada 5 produtores, arredondado para cima', () => {
  assert.equal(blocosDeProdutores(0), 0)
  assert.equal(blocosDeProdutores(1), 1)
  assert.equal(blocosDeProdutores(5), 1)
  assert.equal(blocosDeProdutores(6), 2)
  assert.equal(blocosDeProdutores(10), 2)
  assert.equal(blocosDeProdutores(11), 3)
  assert.equal(blocosDeProdutores(100), 20)
})
