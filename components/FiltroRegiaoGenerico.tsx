'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/lib/i18n'
import type { PontoMapa } from '@/lib/supabase'
import { createClient } from '@/lib/supabase'
import { pontoDentroDoPoligono } from '@/lib/geografia'
import DesenharRegiaoMapa from './DesenharRegiaoMapa'
import Paginacao from './Paginacao'

const ITENS_POR_PAGINA = 10

function centroide(pontos: PontoMapa[]): PontoMapa {
  const lat = pontos.reduce((soma, p) => soma + p.lat, 0) / pontos.length
  const lng = pontos.reduce((soma, p) => soma + p.lng, 0) / pontos.length
  return { lat, lng }
}

type Props<T> = {
  itens: T[]
  obterRegiaoDoItem: (item: T) => PontoMapa[] | null | undefined
  obterUserIdDoItem: (item: T) => string
  renderLista: (itens: T[], semLocalizacao: number) => React.ReactNode
  // Chamado sempre que a região ativa muda — permite ao componente-pai
  // aplicar o mesmo filtro de região a outras listas (ex: pedidos da
  // comunidade), além da lista principal que este componente já filtra.
  onRegiaoAtivaChange?: (regiao: PontoMapa[] | null) => void
}

export default function FiltroRegiaoGenerico<T>({
  itens,
  obterRegiaoDoItem,
  obterUserIdDoItem,
  renderLista,
  onRegiaoAtivaChange,
}: Props<T>) {
  const { t } = useLocale()
  const [mapaAberto, setMapaAberto] = useState(false)
  const [pontos, setPontos] = useState<PontoMapa[]>([])
  const [regiaoAtiva, setRegiaoAtiva] = useState<PontoMapa[] | null>(null)
  const [itensFiltrados, setItensFiltrados] = useState<T[] | null>(null)
  const [aFiltrar, setAFiltrar] = useState(false)
  const [semLocalizacao, setSemLocalizacao] = useState(0)
  const [erro, setErro] = useState('')

  const [minhaRegiao, setMinhaRegiao] = useState<PontoMapa[] | null>(null)
  const [aCarregarPerfil, setACarregarPerfil] = useState(true)
  const [paginaAtual, setPaginaAtual] = useState(1)

  useEffect(() => {
    async function carregarRegiaoDoPerfil() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        setACarregarPerfil(false)
        return
      }

      const { data: perfil } = await supabase
        .from('perfis')
        .select('regiao')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (perfil?.regiao && Array.isArray(perfil.regiao) && perfil.regiao.length >= 3) {
        setMinhaRegiao(perfil.regiao)
      }
      setACarregarPerfil(false)
    }
    carregarRegiaoDoPerfil()
  }, [])

  async function aplicarFiltroRegiao(regiao?: PontoMapa[]) {
    const regiaoAUsar = regiao || pontos
    if (regiaoAUsar.length < 3) {
      setErro(t('filtro.desenha3'))
      return
    }

    setErro('')
    setAFiltrar(true)

    const supabase = createClient()
    const cacheRegiaoPerfil = new Map<string, PontoMapa[] | null>()
    let semLoc = 0
    const resultado: T[] = []

    for (const item of itens) {
      let regiaoItem = obterRegiaoDoItem(item)

      if (!regiaoItem || regiaoItem.length < 3) {
        const userId = obterUserIdDoItem(item)
        let regiaoPerfil = cacheRegiaoPerfil.get(userId)
        if (regiaoPerfil === undefined) {
          const { data: perfil } = await supabase
            .from('perfis')
            .select('regiao')
            .eq('user_id', userId)
            .maybeSingle()
          regiaoPerfil =
            perfil?.regiao && Array.isArray(perfil.regiao) && perfil.regiao.length >= 3
              ? perfil.regiao
              : null
          cacheRegiaoPerfil.set(userId, regiaoPerfil)
        }
        regiaoItem = regiaoPerfil
      }

      if (!regiaoItem || regiaoItem.length < 3) {
        semLoc++
        continue
      }

      const centro = centroide(regiaoItem)
      if (pontoDentroDoPoligono(centro, regiaoAUsar)) {
        resultado.push(item)
      }
    }

    setItensFiltrados(resultado)
    setRegiaoAtiva(regiaoAUsar)
    setSemLocalizacao(semLoc)
    setAFiltrar(false)
    setMapaAberto(false)
    onRegiaoAtivaChange?.(regiaoAUsar)
  }

  function usarMinhaRegiao() {
    if (!minhaRegiao) return
    setPontos(minhaRegiao)
    aplicarFiltroRegiao(minhaRegiao)
  }

  function limparFiltroRegiao() {
    setItensFiltrados(null)
    setRegiaoAtiva(null)
    setPontos([])
    setSemLocalizacao(0)
    setErro('')
    onRegiaoAtivaChange?.(null)
  }

  const listaAMostrar = regiaoAtiva ? itensFiltrados || [] : itens

  const totalPaginas = Math.max(1, Math.ceil(listaAMostrar.length / ITENS_POR_PAGINA))

  // Volta à página 1 sempre que o tamanho da lista muda (ex: novo filtro
  // aplicado). Ajustado durante o render, em vez de num efeito, para
  // evitar um render extra desnecessário.
  const [tamanhoAnterior, setTamanhoAnterior] = useState(listaAMostrar.length)
  if (listaAMostrar.length !== tamanhoAnterior) {
    setTamanhoAnterior(listaAMostrar.length)
    setPaginaAtual(1)
  }

  const paginaSegura = Math.min(paginaAtual, totalPaginas)

  const listaPaginada = listaAMostrar.slice((paginaSegura - 1) * ITENS_POR_PAGINA, paginaSegura * ITENS_POR_PAGINA)

  return (
    <div>
      <div className="form-row" style={{ margin: '1rem 0' }}>
        {!aCarregarPerfil && minhaRegiao && !regiaoAtiva && (
          <button type="button" className="btn btn-primary" onClick={usarMinhaRegiao} disabled={aFiltrar}>
            {aFiltrar ? t('filtro.aAplicar') : t('filtro.verMinhaRegiao')}
          </button>
        )}
        {!aCarregarPerfil && !minhaRegiao && (
          <a href="/perfil/editar" className="btn btn-secondary" style={{ fontSize: '0.95rem' }} title={t('filtro.defineRegiaoTitulo')}>
            {t('filtro.definirPerfil')}
          </a>
        )}
        <button type="button" className="btn btn-secondary" onClick={() => setMapaAberto((v) => !v)}>
          {mapaAberto ? t('filtro.fecharMapa') : t('filtro.outraRegiao')}
        </button>
        {regiaoAtiva && (
          <button type="button" className="btn btn-secondary" onClick={limparFiltroRegiao}>
            {t('filtro.limpar')}
          </button>
        )}
      </div>

      {mapaAberto && (
        <div style={{ marginBottom: '1rem' }}>
          <DesenharRegiaoMapa valorInicial={pontos} onChange={setPontos} />
          <div className="botoes-linha-centrada" style={{ margin: '0.5rem 0 0' }}>
            <button type="button" className="btn btn-primary" onClick={() => aplicarFiltroRegiao()} disabled={aFiltrar}>
              {aFiltrar ? t('filtro.aAplicar') : t('filtro.aplicar')}
            </button>
          </div>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </div>
      )}

      {regiaoAtiva && (
        <p className="form-mensagem">
          {t('filtro.mostrandoGenerico', { n: listaAMostrar.length })}
          {semLocalizacao > 0 && ' ' + t('filtro.semLocGenerico', { n: semLocalizacao })}
          {' '}
          <a href="/perfil/editar">{t('filtro.editarRegiao')}</a>
        </p>
      )}

      {renderLista(listaPaginada, semLocalizacao)}
      <Paginacao paginaAtual={paginaSegura} totalPaginas={totalPaginas} onChange={setPaginaAtual} />
    </div>
  )
}
