'use client'

import { useEffect, useState } from 'react'
import type { Produto, PontoMapa } from '@/lib/supabase'
import { createClient } from '@/lib/supabase'
import { geocodificarLocalidade, pontoDentroDoPoligono } from '@/lib/geografia'
import type { TipoProduto } from '@/lib/categorias'
import DesenharRegiaoMapa from './DesenharRegiaoMapa'
import ProdutosGrid from './ProdutosGrid'
import AbasMercado from './AbasMercado'

type Props = {
  produtos: Produto[]
  temFiltros: boolean
  termoPesquisa?: string
  tipo?: TipoProduto
  categoriaId?: string
  localidade?: string
  precoMax?: string
}

// Envolve a grelha de produtos com um filtro opcional por região desenhada
// no mapa: o utilizador desenha uma área e só ficam visíveis os produtos
// cujo produtor esteja localizado dentro dessa área. O filtro é aplicado
// no browser (geocodifica a localidade de cada produtor e testa se cai
// dentro do polígono), por cima dos restantes filtros já aplicados no servidor.
export default function FiltroRegiaoProdutos({
  produtos,
  temFiltros,
  termoPesquisa,
  tipo = 'produtos',
  categoriaId = '',
  localidade = '',
  precoMax = '',
}: Props) {
  const [mapaAberto, setMapaAberto] = useState(false)
  const [pontos, setPontos] = useState<PontoMapa[]>([])
  const [regiaoAtiva, setRegiaoAtiva] = useState<PontoMapa[] | null>(null)
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[] | null>(null)
  const [aFiltrar, setAFiltrar] = useState(false)
  const [semLocalizacao, setSemLocalizacao] = useState(0)
  const [erro, setErro] = useState('')

  // Região guardada no perfil do utilizador (definida em /registo ou
  // /perfil/editar), para poder ser usada aqui sem ter de a desenhar outra vez.
  const [minhaRegiao, setMinhaRegiao] = useState<PontoMapa[] | null>(null)
  const [aCarregarPerfil, setACarregarPerfil] = useState(true)
  const [ehProdutor, setEhProdutor] = useState(false)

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
        setACarregarPerfil(false)
        return
      }

      // Se o utilizador for produtor, a região pode estar guardada na
      // tabela produtores (definida no painel do produtor) em vez de perfis.
      const { data: produtor } = await supabase
        .from('produtores')
        .select('regiao')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (produtor?.regiao && Array.isArray(produtor.regiao) && produtor.regiao.length >= 3) {
        setMinhaRegiao(produtor.regiao)
      }
      if (produtor) {
        setEhProdutor(true)
      }
      setACarregarPerfil(false)
    }
    carregarRegiaoDoPerfil()
  }, [])

  async function aplicarFiltroRegiao(regiao?: PontoMapa[]) {
    const regiaoAUsar = regiao || pontos
    if (regiaoAUsar.length < 3) {
      setErro('Desenha pelo menos 3 pontos no mapa para definires a região.')
      return
    }

    setErro('')
    setAFiltrar(true)

    const cache = new Map<string, { lat: number; lon: number } | null>()
    let semLoc = 0
    const resultado: Produto[] = []

    for (const produto of produtos) {
      const produtor = produto.produtores
      const termoBusca = [produtor?.localidade, produtor?.concelho, 'Portugal'].filter(Boolean).join(', ')

      if (!produtor || !termoBusca || termoBusca === 'Portugal') {
        semLoc++
        continue
      }

      let coordenadas = cache.get(termoBusca)
      if (coordenadas === undefined) {
        coordenadas = await geocodificarLocalidade(termoBusca)
        cache.set(termoBusca, coordenadas)
        // Respeita o limite de utilização razoável do serviço gratuito do Nominatim.
        await new Promise((r) => setTimeout(r, 1000))
      }

      if (!coordenadas) {
        semLoc++
        continue
      }

      const dentro = pontoDentroDoPoligono({ lat: coordenadas.lat, lng: coordenadas.lon }, regiaoAUsar)
      if (dentro) resultado.push(produto)
    }

    setProdutosFiltrados(resultado)
    setRegiaoAtiva(regiaoAUsar)
    setSemLocalizacao(semLoc)
    setAFiltrar(false)
    setMapaAberto(false)
  }

  function usarMinhaRegiao() {
    if (!minhaRegiao) return
    setPontos(minhaRegiao)
    aplicarFiltroRegiao(minhaRegiao)
  }

  function limparFiltroRegiao() {
    setProdutosFiltrados(null)
    setRegiaoAtiva(null)
    setPontos([])
    setSemLocalizacao(0)
    setErro('')
  }

  const listaAMostrar = regiaoAtiva ? produtosFiltrados || [] : produtos

  return (
    <div>
      <div className="form-row" style={{ margin: '1rem 0' }}>
        {!aCarregarPerfil && minhaRegiao && !regiaoAtiva && (
          <button type="button" className="btn btn-primary" onClick={usarMinhaRegiao} disabled={aFiltrar}>
            {aFiltrar ? 'A aplicar filtro...' : 'Ver apenas na minha região'}
          </button>
        )}
        {!aCarregarPerfil && !minhaRegiao && (
          <a
            href="/perfil/editar"
            className="btn btn-primary"
            style={{ fontSize: '0.95rem', textAlign: 'center', color: 'white', fontWeight: 700 }}
            title="Define a tua região para poderes usar este atalho"
          >
            {ehProdutor ? 'Definir a minha região no painel' : 'Definir a minha região no perfil'}
          </a>
        )}
        <button type="button" className="btn btn-secondary" onClick={() => setMapaAberto((v) => !v)}>
          {mapaAberto ? 'Fechar mapa' : 'Filtrar por outra região no mapa'}
        </button>
        {regiaoAtiva && (
          <button type="button" className="btn btn-secondary" onClick={limparFiltroRegiao}>
            Limpar filtro de região
          </button>
        )}
      </div>

      <AbasMercado
        tipo={tipo}
        ehProdutor={ehProdutor}
        categoriaId={categoriaId}
        localidade={localidade}
        pesquisa={termoPesquisa || ''}
        precoMax={precoMax}
      />

      {mapaAberto && (
        <div style={{ marginBottom: '1rem' }}>
          <DesenharRegiaoMapa valorInicial={pontos} onChange={setPontos} />
          <div className="form-row" style={{ marginTop: '0.5rem' }}>
            <button type="button" className="btn btn-primary" onClick={() => aplicarFiltroRegiao()} disabled={aFiltrar}>
              {aFiltrar ? 'A aplicar filtro...' : 'Aplicar filtro de região'}
            </button>
          </div>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </div>
      )}

      {regiaoAtiva && (
        <p className="form-mensagem">
          A mostrar apenas produtos de produtores dentro da região desenhada ({listaAMostrar.length} produto(s)).
          {semLocalizacao > 0 && ` Não foi possível localizar ${semLocalizacao} produtor(es) no mapa, por isso não entram neste filtro.`}
          {' '}
          <a href="/perfil/editar">Editar a minha região</a>
        </p>
      )}

      <ProdutosGrid
        produtos={listaAMostrar}
        temFiltros={temFiltros || !!regiaoAtiva}
        termoPesquisa={termoPesquisa}
      />
    </div>
  )
}
