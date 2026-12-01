'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Mensagem, Perfil } from '@/lib/supabase'
import { useLocale, tAtual } from '@/lib/i18n'
import { formatarData, formatarHora } from '@/lib/formatarData'
import {
  destinoFalarCom,
  listarMeusGruposComunidade,
  listarMinhasCooperativas,
  type GrupoMensagens,
} from '@/lib/mensagensGrupo'
import {
  PREFERENCIA_VAZIA,
  carregarPreferencias,
  chaveConversa,
  guardarPreferencia,
  type PreferenciaConversa,
  type TipoConversa,
} from '@/lib/conversasPreferencias'
import AvatarConversa from '@/components/AvatarConversa'
import MenuOpcoes from '@/components/MenuOpcoes'

type MensagemBusca = { texto: string; data: string; autor: string | null }

type Conversa = {
  /** "direta:<id>", "cooperativa:<id>" ou "comunidade:<id>": também é a chave em conversas_preferencias. */
  chave: string
  tipo: TipoConversa
  href: string
  nome: string
  foto: string | null
  naoLidas: number
  /** Da mais recente para a mais antiga. */
  mensagens: MensagemBusca[]
}

type Aba = 'todas' | 'naoLidas' | 'favoritas' | 'arquivadas'

type LinhaGrupo = { autor_id: string; conteudo: string; criado_em: string; anexo_nome?: string | null } & Record<string, string | null | undefined>

/** Minúsculas e sem acentos, para a pesquisa não depender de maiúsculas nem de acentos. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function dataLocal(iso: string): Date {
  return new Date(iso)
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Lê um "aaaa-mm-dd" (de um <input type="date">) como início ou fim desse dia, na hora local. */
function limiteDoDia(valor: string, fim: boolean): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null
  return new Date(`${valor}T${fim ? '23:59:59.999' : '00:00:00'}`)
}

/**
 * Para cada grupo (cooperativa/comunidade) devolve a conversa com as mensagens
 * carregadas (já com o nome de quem as escreveu). Grupos sem mensagens não aparecem.
 */
async function carregarConversasGrupo(
  supabase: ReturnType<typeof createClient>,
  grupos: GrupoMensagens[],
  tabela: 'mensagens_cooperativa' | 'mensagens_comunidade',
  colunaGrupo: 'cooperativa_id' | 'comunidade_id',
  userId: string,
  textoTu: string
): Promise<Conversa[]> {
  if (grupos.length === 0) return []

  const { data } = await supabase
    .from(tabela)
    .select('*')
    .in(colunaGrupo, grupos.map((g) => g.id))
    .order('criado_em', { ascending: false })
    .limit(500)

  const linhas = (data as unknown as LinhaGrupo[]) || []
  if (linhas.length === 0) return []

  const idsAutores = [...new Set(linhas.map((m) => m.autor_id))]
  const { data: perfis } = await supabase.from('perfis').select('user_id, nome_exibicao').in('user_id', idsAutores)
  const nomes = new Map(
    ((perfis ?? []) as Pick<Perfil, 'user_id' | 'nome_exibicao'>[]).map((p) => [p.user_id, p.nome_exibicao] as const)
  )

  const conversas: Conversa[] = []
  for (const g of grupos) {
    const doGrupo = linhas.filter((m) => m[colunaGrupo] === g.id)
    if (doGrupo.length === 0) continue
    conversas.push({
      chave: chaveConversa(g.tipo, g.id),
      tipo: g.tipo,
      href: g.href,
      nome: g.nome,
      foto: g.foto_url,
      naoLidas: 0,
      mensagens: doGrupo.map((m) => ({
        texto: m.conteudo || m.anexo_nome || '',
        data: m.criado_em,
        autor: m.autor_id === userId ? textoTu : nomes.get(m.autor_id) || tAtual('prod.utilizador'),
      })),
    })
  }
  return conversas
}

/** Texto com as ocorrências de `termo` (sem distinguir acentos nem maiúsculas) realçadas. */
function comRealce(texto: string, termo: string) {
  if (!termo) return texto
  const baixo = normalizar(texto)
  // A normalização NFD pode mudar o tamanho do texto; sem correspondência segura, não se realça.
  if (baixo.length !== texto.length) return texto
  const partes: React.ReactNode[] = []
  let desde = 0
  let i = baixo.indexOf(termo, desde)
  let n = 0
  while (i !== -1 && n < 20) {
    if (i > desde) partes.push(texto.slice(desde, i))
    partes.push(<mark key={i}>{texto.slice(i, i + termo.length)}</mark>)
    desde = i + termo.length
    i = baixo.indexOf(termo, desde)
    n++
  }
  partes.push(texto.slice(desde))
  return partes
}

export default function MensagensPage() {
  const router = useRouter()
  const { t, idioma } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [conversas, setConversas] = useState<Conversa[]>([])
  const [prefs, setPrefs] = useState<Map<string, PreferenciaConversa>>(new Map())
  const [cooperativas, setCooperativas] = useState<GrupoMensagens[]>([])
  const [comunidades, setComunidades] = useState<GrupoMensagens[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  const [consulta, setConsulta] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [aba, setAba] = useState<Aba>('todas')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        router.push('/login')
        return
      }
      const meuId = userData.user.id
      setUserId(meuId)

      const [minhasCooperativas, minhasComunidades, preferencias] = await Promise.all([
        listarMinhasCooperativas(supabase, meuId),
        listarMeusGruposComunidade(supabase, meuId),
        carregarPreferencias(supabase, meuId),
      ])
      setCooperativas(minhasCooperativas)
      setComunidades(minhasComunidades)
      setPrefs(preferencias)

      const { data } = await supabase
        .from('mensagens')
        .select('*')
        .or(`remetente_id.eq.${meuId},destinatario_id.eq.${meuId}`)
        .order('criado_em', { ascending: false })

      const mensagens = (data as unknown as Mensagem[]) || []

      // Agrupa por "outro utilizador". A lista vem da mais recente para a mais antiga.
      const porOutroUser = new Map<string, Conversa>()
      for (const m of mensagens) {
        const outroUserId = m.remetente_id === meuId ? m.destinatario_id : m.remetente_id
        let conversa = porOutroUser.get(outroUserId)
        if (!conversa) {
          conversa = {
            chave: chaveConversa('direta', outroUserId),
            tipo: 'direta',
            href: `/mensagens/${outroUserId}`,
            nome: t('prod.utilizador'),
            foto: null,
            naoLidas: 0,
            mensagens: [],
          }
          porOutroUser.set(outroUserId, conversa)
        }
        if (m.destinatario_id === meuId && !m.lida) conversa.naoLidas++
        conversa.mensagens.push({
          texto: m.conteudo || m.anexo_nome || '',
          data: m.criado_em,
          autor: m.remetente_id === meuId ? t('msg.tu') : null,
        })
      }

      const idsOutros = [...porOutroUser.keys()]
      if (idsOutros.length > 0) {
        const { data: perfis } = await supabase
          .from('perfis')
          .select('user_id, nome_exibicao, foto_url')
          .in('user_id', idsOutros)
        const porId = new Map(((perfis ?? []) as Pick<Perfil, 'user_id' | 'nome_exibicao' | 'foto_url'>[]).map((p) => [p.user_id, p]))
        for (const [id, conversa] of porOutroUser) {
          const perfil = porId.get(id)
          conversa.nome = perfil?.nome_exibicao || t('prod.utilizador')
          conversa.foto = perfil?.foto_url || null
        }
      }

      const [conversasCooperativa, conversasComunidade] = await Promise.all([
        carregarConversasGrupo(supabase, minhasCooperativas, 'mensagens_cooperativa', 'cooperativa_id', meuId, t('msg.tu')),
        carregarConversasGrupo(supabase, minhasComunidades, 'mensagens_comunidade', 'comunidade_id', meuId, t('msg.tu')),
      ])

      setConversas([...porOutroUser.values(), ...conversasCooperativa, ...conversasComunidade])
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const prefDe = useCallback((chave: string) => prefs.get(chave) ?? PREFERENCIA_VAZIA, [prefs])

  async function alterarPref(chave: string, alteracao: Partial<PreferenciaConversa>) {
    if (!userId) return
    const antes = prefDe(chave)
    const depois = { ...antes, ...alteracao }
    setErro('')
    setPrefs((m) => new Map(m).set(chave, depois))
    const ok = await guardarPreferencia(createClient(), userId, chave, depois)
    if (!ok) {
      setPrefs((m) => new Map(m).set(chave, antes))
      setErro(t('msg.erroGuardar'))
    }
  }

  async function marcarLida(c: Conversa) {
    if (!userId) return
    if (c.tipo === 'direta' && c.naoLidas > 0) {
      const outroId = c.chave.slice('direta:'.length)
      const { error } = await createClient()
        .from('mensagens')
        .update({ lida: true })
        .eq('remetente_id', outroId)
        .eq('destinatario_id', userId)
        .eq('lida', false)
      if (error) {
        setErro(t('msg.erroGuardar'))
        return
      }
      setConversas((lista) => lista.map((x) => (x.chave === c.chave ? { ...x, naoLidas: 0 } : x)))
    }
    if (prefDe(c.chave).nao_lida) await alterarPref(c.chave, { nao_lida: false })
  }

  async function apagarConversa(c: Conversa) {
    if (!window.confirm(t('msg.confirmarApagar'))) return
    await marcarLida(c) // sem isto, as mensagens por ler continuariam a contar no cabeçalho
    await alterarPref(c.chave, { limpa_ate: new Date().toISOString(), arquivada: false, nao_lida: false, favorita: false })
  }

  const termo = useMemo(() => normalizar(consulta.trim()), [consulta])
  const inicio = useMemo(() => limiteDoDia(de, false), [de])
  const fim = useMemo(() => limiteDoDia(ate, true), [ate])
  const comFiltros = !!termo || !!inicio || !!fim

  type Linha = { conversa: Conversa; pref: PreferenciaConversa; ultima: MensagemBusca; porLer: boolean }

  // Conversas visíveis (sem as apagadas) com a mensagem que as representa na lista.
  const linhas = useMemo(() => {
    const resultado: Linha[] = []
    for (const conversa of conversas) {
      const pref = prefs.get(conversa.chave) ?? PREFERENCIA_VAZIA
      const limpa = pref.limpa_ate ? dataLocal(pref.limpa_ate).getTime() : 0
      const validas = conversa.mensagens.filter((m) => dataLocal(m.data).getTime() > limpa)
      if (validas.length === 0) continue

      const naData = (m: MensagemBusca) => {
        const d = dataLocal(m.data)
        return (!inicio || d >= inicio) && (!fim || d <= fim)
      }
      let ultima = validas[0]
      if (comFiltros) {
        const candidatas = validas.filter(naData)
        if (termo) {
          const achada = candidatas.find((m) => normalizar(m.texto).includes(termo))
          const nomeOk = normalizar(conversa.nome).includes(termo) && candidatas.length > 0
          if (!achada && !nomeOk) continue
          ultima = achada ?? candidatas[0]
        } else {
          if (candidatas.length === 0) continue
          ultima = candidatas[0]
        }
      }
      resultado.push({ conversa, pref, ultima, porLer: conversa.naoLidas > 0 || pref.nao_lida })
    }
    return resultado
  }, [conversas, prefs, termo, inicio, fim, comFiltros])

  const contagens = useMemo(
    () => ({
      todas: linhas.filter((l) => !l.pref.arquivada).length,
      naoLidas: linhas.filter((l) => !l.pref.arquivada && l.porLer).length,
      favoritas: linhas.filter((l) => !l.pref.arquivada && l.pref.favorita).length,
      arquivadas: linhas.filter((l) => l.pref.arquivada).length,
    }),
    [linhas]
  )

  const visiveis = useMemo(() => {
    const dasAbas = linhas.filter((l) => {
      if (aba === 'arquivadas') return l.pref.arquivada
      if (l.pref.arquivada) return false
      if (aba === 'naoLidas') return l.porLer
      if (aba === 'favoritas') return l.pref.favorita
      return true
    })
    // Favoritas primeiro; dentro de cada grupo, a mais recente primeiro.
    return dasAbas.sort(
      (a, b) =>
        Number(b.pref.favorita) - Number(a.pref.favorita) ||
        dataLocal(b.ultima.data).getTime() - dataLocal(a.ultima.data).getTime()
    )
  }, [linhas, aba])

  function atalhoDatas(dias: number) {
    const hoje = new Date()
    const inicioIntervalo = new Date(hoje)
    inicioIntervalo.setDate(hoje.getDate() - (dias - 1))
    setDe(ymd(inicioIntervalo))
    setAte(ymd(hoje))
  }

  function limparFiltros() {
    setConsulta('')
    setDe('')
    setAte('')
  }

  function quando(iso: string): string {
    const d = dataLocal(iso)
    const hoje = new Date()
    const ontem = new Date()
    ontem.setDate(hoje.getDate() - 1)
    if (ymd(d) === ymd(hoje)) return formatarHora(d, idioma)
    if (ymd(d) === ymd(ontem)) return t('msg.ontem')
    return formatarData(d)
  }

  if (loading) return <p>{t('msg.aCarregar')}</p>

  const destinoCooperativa = destinoFalarCom('cooperativa', cooperativas)
  const destinoComunidade = destinoFalarCom('comunidade', comunidades)
  const abas: { id: Aba; rotulo: string; n: number }[] = [
    { id: 'todas', rotulo: t('msg.abaTodas'), n: contagens.todas },
    { id: 'naoLidas', rotulo: t('msg.abaNaoLidas'), n: contagens.naoLidas },
    { id: 'favoritas', rotulo: t('msg.abaFavoritas'), n: contagens.favoritas },
    { id: 'arquivadas', rotulo: t('msg.abaArquivadas'), n: contagens.arquivadas },
  ]
  const semConversasNenhumas = conversas.length === 0
  const vazioTexto = comFiltros
    ? t('msg.semResultados')
    : aba === 'naoLidas'
      ? t('msg.semNaoLidas')
      : aba === 'favoritas'
        ? t('msg.semFavoritas')
        : aba === 'arquivadas'
          ? t('msg.semArquivadas')
          : t('msg.semConversas')

  return (
    <section className="msg-pagina">
      <header className="msg-cabecalho">
        <h1>{t('msg.titulo')}</h1>
        <p>{t('msg.subtitulo')}</p>
      </header>

      {(destinoCooperativa || destinoComunidade) && (
        <div className="msg-atalhos">
          {destinoCooperativa && (
            <Link href={destinoCooperativa} className="btn btn-secondary">
              {t('msg.falarComCooperativa')}
            </Link>
          )}
          {destinoComunidade && (
            <Link href={destinoComunidade} className="btn btn-secondary">
              {t('msg.falarComComunidade')}
            </Link>
          )}
        </div>
      )}

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {!semConversasNenhumas && (
        <div className="msg-filtros">
          <div className="msg-pesquisa">
            <svg viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m20 20-4-4" />
            </svg>
            <input
              type="search"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              placeholder={t('msg.pesquisar')}
              aria-label={t('msg.pesquisarAria')}
              maxLength={100}
            />
          </div>

          <div className="msg-datas" role="group" aria-label={t('msg.filtrarDatas')}>
            <label>
              <span>{t('msg.de')}</span>
              <input type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} />
            </label>
            <label>
              <span>{t('msg.ate')}</span>
              <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} />
            </label>
            <div className="msg-atalhos-datas">
              <button type="button" onClick={() => atalhoDatas(1)}>{t('msg.hoje')}</button>
              <button type="button" onClick={() => atalhoDatas(7)}>{t('msg.ultimos7')}</button>
              <button type="button" onClick={() => atalhoDatas(30)}>{t('msg.ultimos30')}</button>
            </div>
          </div>

          {comFiltros && (
            <div className="msg-filtros-estado">
              <span>{t('msg.nConversas', { n: visiveis.length })}</span>
              <button type="button" onClick={limparFiltros}>{t('msg.limparFiltros')}</button>
            </div>
          )}
        </div>
      )}

      {!semConversasNenhumas && (
        <div className="msg-abas" role="tablist">
          {abas.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={aba === a.id}
              className={aba === a.id ? 'ativa' : undefined}
              onClick={() => setAba(a.id)}
            >
              {a.rotulo}
              {a.n > 0 && <span className="msg-aba-n">{a.n}</span>}
            </button>
          ))}
        </div>
      )}

      {visiveis.length === 0 && <p className="empty-state">{vazioTexto}</p>}

      <ul className="msg-lista">
        {visiveis.map(({ conversa, pref, ultima, porLer }) => {
          const grupo = conversa.tipo !== 'direta'
          const opcoes = [
            porLer
              ? { rotulo: t('msg.marcarLida'), onClick: () => marcarLida(conversa) }
              : { rotulo: t('msg.marcarNaoLida'), onClick: () => alterarPref(conversa.chave, { nao_lida: true }) },
            pref.favorita
              ? { rotulo: t('msg.desfavoritar'), onClick: () => alterarPref(conversa.chave, { favorita: false }) }
              : { rotulo: t('msg.favoritar'), onClick: () => alterarPref(conversa.chave, { favorita: true }) },
            pref.arquivada
              ? { rotulo: t('msg.desarquivar'), onClick: () => alterarPref(conversa.chave, { arquivada: false }) }
              : { rotulo: t('msg.arquivar'), onClick: () => alterarPref(conversa.chave, { arquivada: true }) },
            ...(grupo ? [] : [{ rotulo: t('msg.apagarConversa'), onClick: () => apagarConversa(conversa), perigo: true }]),
          ]
          return (
            <li key={conversa.chave} className={`msg-item${porLer ? ' msg-item--por-ler' : ''}`}>
              <Link href={conversa.href} className="msg-item-link">
                <AvatarConversa nome={conversa.nome} fotoUrl={conversa.foto} grupo={grupo} />
                <span className="msg-item-corpo">
                  <span className="msg-item-topo">
                    <strong className="msg-item-nome">
                      {comRealce(conversa.nome, termo)}
                      {grupo && (
                        <span className="forum-categoria-badge msg-item-tipo">
                          {conversa.tipo === 'cooperativa' ? t('msg.tipoCooperativa') : t('msg.tipoComunidade')}
                        </span>
                      )}
                    </strong>
                    <span className="msg-item-hora">{quando(ultima.data)}</span>
                  </span>
                  <span className="msg-item-baixo">
                    <span className="msg-item-previa">
                      {ultima.autor ? `${ultima.autor}: ` : ''}
                      {ultima.texto ? comRealce(ultima.texto.length > 90 ? ultima.texto.slice(0, 90) + '…' : ultima.texto, termo) : t('msg.anexo')}
                    </span>
                    <span className="msg-item-marcas">
                      {pref.favorita && (
                        <svg className="msg-estrela" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" role="img" aria-label={t('msg.favorita')}>
                          <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.6l6.1-.8z" />
                        </svg>
                      )}
                      {porLer && (
                        <span className="msg-badge-por-ler" aria-label={t('msg.porLer')}>
                          {conversa.naoLidas > 0 ? (conversa.naoLidas > 99 ? '99+' : conversa.naoLidas) : ''}
                        </span>
                      )}
                    </span>
                  </span>
                </span>
              </Link>
              <MenuOpcoes opcoes={opcoes} rotuloAria={t('msg.opcoes')} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
