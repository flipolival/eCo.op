'use client'

import { useState } from 'react'
import type { MaterialCircular, Produto } from '@/lib/supabase'
import FiltroRegiaoProdutos from './FiltroRegiaoProdutos'
import GrelhaMateriaisRoteiro from './GrelhaMateriaisRoteiro'

type Props = {
  produtos: Produto[]
  temFiltros: boolean
  termoPesquisa?: string
  materiais: MaterialCircular[]
}

export default function SeparadorMercadoRoteiro({ produtos, temFiltros, termoPesquisa, materiais }: Props) {
  const [aba, setAba] = useState<'produtos' | 'materiais'>('produtos')

  return (
    <div>
      <div style={{ display: 'flex', gap: '0.5rem', margin: '1.5rem 0 1rem', borderBottom: '1px solid var(--borda)' }}>
        <button
          type="button"
          onClick={() => setAba('produtos')}
          style={{
            background: 'none',
            border: 'none',
            borderBottom: aba === 'produtos' ? '2px solid var(--terra)' : '2px solid transparent',
            padding: '0.6rem 0.9rem',
            fontWeight: 600,
            color: aba === 'produtos' ? 'var(--terra)' : 'var(--texto-suave)',
            cursor: 'pointer',
          }}
        >
          Produtos
        </button>
        <button
          type="button"
          onClick={() => setAba('materiais')}
          style={{
            background: 'none',
            border: 'none',
            borderBottom: aba === 'materiais' ? '2px solid var(--verde-oliva)' : '2px solid transparent',
            padding: '0.6rem 0.9rem',
            fontWeight: 600,
            color: aba === 'materiais' ? 'var(--verde-oliva)' : 'var(--texto-suave)',
            cursor: 'pointer',
          }}
        >
          Ver também: Materiais em circulação
        </button>
      </div>

      {aba === 'produtos' ? (
        <FiltroRegiaoProdutos produtos={produtos} temFiltros={temFiltros} termoPesquisa={termoPesquisa} />
      ) : (
        <div>
          <p style={{ color: 'var(--texto-suave)', margin: '0 0 1rem' }}>
            Materiais em circulação no Roteiro de Materiais — matérias-primas, transformação e reaproveitamento de
            resíduos. Dados e regras completamente separados do Mercado.{' '}
            <a href="/cadeia-circular">Ver o Roteiro de Materiais completo →</a>
          </p>
          <GrelhaMateriaisRoteiro materiais={materiais} />
        </div>
      )}
    </div>
  )
}
