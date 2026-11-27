'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { listarMinhasComunidades } from '@/lib/comunidades'
import { listarCooperativasDoMembro } from '@/lib/cooperativasMembro'
import { useLocale } from '@/lib/i18n'

type Opcao = { valor: string; rotulo: string }

// Filtro "Mostrar" presente em cada secção (Mercado, Banco de Serviços,
// Biblioteca, Roteiro, Ajudadas, Fórum): deixa escolher entre ver tudo ou só
// o que foi partilhado exclusivamente com uma das minhas comunidades ou
// cooperativas. Só aparece a quem pertence a pelo menos uma.
// Tem o mesmo aspeto do filtro "Categoria" (label + select) e deve ser
// colocado dentro do mesmo formulário/linha de filtros, logo a seguir a ele.
export default function FiltroExclusivo() {
  const { t } = useLocale()
  const [opcoes, setOpcoes] = useState<Opcao[]>([])
  const [atual, setAtual] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const comunidade = params.get('comunidade')
    const cooperativa = params.get('cooperativa')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o endereço do browser, só existe depois de montar
    setAtual(comunidade ? `c:${comunidade}` : cooperativa ? `k:${cooperativa}` : '')

    async function carregar() {
      const supabase = createClient()
      const { data } = await supabase.auth.getUser()
      if (!data.user) return
      const [comunidades, cooperativas] = await Promise.all([
        listarMinhasComunidades(supabase, data.user.id),
        listarCooperativasDoMembro(supabase, data.user.id),
      ])
      setOpcoes([
        ...comunidades.map((c) => ({ valor: `c:${c.id}`, rotulo: t('filtroexcl.comunidade', { nome: c.nome }) })),
        ...cooperativas.map((c) => ({ valor: `k:${c.id}`, rotulo: t('filtroexcl.cooperativa', { nome: c.nome }) })),
      ])
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- corre uma vez ao montar
  }, [])

  if (opcoes.length === 0) return null

  function mudar(valor: string) {
    // Mantém os outros filtros do endereço (separador, pesquisa, ramo...), só troca este.
    const params = new URLSearchParams(window.location.search)
    params.delete('comunidade')
    params.delete('cooperativa')
    if (valor.startsWith('c:')) params.set('comunidade', valor.slice(2))
    if (valor.startsWith('k:')) params.set('cooperativa', valor.slice(2))
    const query = params.toString()
    window.location.assign(query ? `${window.location.pathname}?${query}` : window.location.pathname)
  }

  return (
    <label style={{ flex: '1 1 200px' }}>
      {t('filtroexcl.rotulo')}
      <select value={atual} onChange={(e) => mudar(e.target.value)}>
        <option value="">{t('filtroexcl.todas')}</option>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>{o.rotulo}</option>
        ))}
      </select>
    </label>
  )
}
