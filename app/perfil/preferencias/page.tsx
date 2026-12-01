'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import BotaoNotificacoesPush from '@/components/BotaoNotificacoesPush'
import { useLocale } from '@/lib/i18n'
import { useRouter } from 'next/navigation'

type PreferenciasSeccoes = {
  mercado: boolean
  banco_servicos: boolean
  biblioteca: boolean
  cadeia_circular: boolean
  ajudadas: boolean
  forum: boolean
  mensagens: boolean
  notificacoes: boolean
}

const SECCOES_OMISSAO: PreferenciasSeccoes = {
  mercado: true,
  banco_servicos: true,
  biblioteca: true,
  cadeia_circular: true,
  ajudadas: true,
  forum: true,
  mensagens: true,
  notificacoes: true,
}

type PreferenciasNotif = Record<string, boolean>

const CHAVES_PRINCIPAIS = ['encomendas_mercado', 'pedidos_servicos', 'pedidos_biblioteca', 'pedidos_circular', 'forum', 'comentarios', 'mensagens', 'boletos'] as const
const CHAVES_NOVIDADES = ['novos_produtos', 'novos_servicos', 'novos_itens_biblioteca', 'novos_materiais_circulares'] as const

const NOTIF_OMISSAO: PreferenciasNotif = {
  ...Object.fromEntries(CHAVES_PRINCIPAIS.map((c) => [c, true])),
  ...Object.fromEntries(CHAVES_PRINCIPAIS.flatMap((c) => [[`${c}_email`, true], [`${c}_push`, true]])),
  ...Object.fromEntries(CHAVES_NOVIDADES.map((c) => [c, false])),
  ...Object.fromEntries(CHAVES_NOVIDADES.flatMap((c) => [[`${c}_email`, false], [`${c}_push`, false]])),
}

export default function PreferenciasPage() {
  const router = useRouter()
  const { t } = useLocale()
  const SECCOES = [
    { chave: 'mercado' as const, titulo: t('secc.mercadoTitulo') },
    { chave: 'banco_servicos' as const, titulo: t('secc.bancoTitulo') },
    { chave: 'biblioteca' as const, titulo: t('secc.bibliotecaTitulo') },
    { chave: 'cadeia_circular' as const, titulo: t('secc.roteiroTitulo') },
    { chave: 'ajudadas' as const, titulo: t('secc.ajudadasTitulo') },
    { chave: 'forum' as const, titulo: t('secc.forumTitulo') },
  ]
  const CATEGORIAS = [
    { chave: 'encomendas_mercado' as const, titulo: t('notif.mercadoTitulo'), descricao: t('notif.mercadoDesc') },
    { chave: 'pedidos_servicos' as const, titulo: t('notif.bancoTitulo'), descricao: t('notif.bancoDesc') },
    { chave: 'pedidos_biblioteca' as const, titulo: t('notif.bibliotecaTitulo'), descricao: t('notif.bibliotecaDesc') },
    { chave: 'pedidos_circular' as const, titulo: t('notif.roteiroTitulo'), descricao: t('notif.roteiroDesc') },
    { chave: 'forum' as const, titulo: t('notif.forumTitulo'), descricao: t('notif.forumDesc') },
    { chave: 'comentarios' as const, titulo: t('notif.comentariosTitulo'), descricao: t('notif.comentariosDesc') },
    { chave: 'mensagens' as const, titulo: t('notif.mensagensTitulo'), descricao: t('notif.mensagensDesc') },
    { chave: 'boletos' as const, titulo: t('notif.boletosTitulo'), descricao: t('notif.boletosDesc') },
  ]
  const CATEGORIAS_NOVIDADES = [
    { chave: 'novos_produtos' as const, titulo: t('notif.novosProdutosTitulo'), descricao: t('notif.novosProdutosDesc') },
    { chave: 'novos_servicos' as const, titulo: t('notif.novosServicosTitulo'), descricao: t('notif.novosServicosDesc') },
    { chave: 'novos_itens_biblioteca' as const, titulo: t('notif.novosItensTitulo'), descricao: t('notif.novosItensDesc') },
    { chave: 'novos_materiais_circulares' as const, titulo: t('notif.novosMateriaisTitulo'), descricao: t('notif.novosMateriaisDesc') },
  ]

  const [userId, setUserId] = useState<string | null>(null)
  const [produtorId, setProdutorId] = useState<string | null>(null)
  const [notificarProcura, setNotificarProcura] = useState(false)
  const [aGuardarNotificarProcura, setAGuardarNotificarProcura] = useState(false)
  const [seccoes, setSeccoes] = useState<PreferenciasSeccoes>(SECCOES_OMISSAO)
  const [notif, setNotif] = useState<PreferenciasNotif>(NOTIF_OMISSAO)
  const [loading, setLoading] = useState(true)

  const [aGuardarSeccoes, setAGuardarSeccoes] = useState(false)
  const [guardadoSeccoes, setGuardadoSeccoes] = useState(false)
  const [erroSeccoes, setErroSeccoes] = useState('')

  const [aGuardarNotif, setAGuardarNotif] = useState(false)
  const [guardadoNotif, setGuardadoNotif] = useState(false)
  const [erroNotif, setErroNotif] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        router.push('/login')
        return
      }
      setUserId(userData.user.id)

      const { data: produtor } = await supabase
        .from('produtores')
        .select('id, notificar_procura_sem_resultado')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      if (produtor) {
        setProdutorId(produtor.id)
        setNotificarProcura(!!produtor.notificar_procura_sem_resultado)
      }

      const { data: dataSeccoes } = await supabase
        .from('preferencias_secoes')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (dataSeccoes) {
        setSeccoes({
          mercado: dataSeccoes.mercado ?? true,
          banco_servicos: dataSeccoes.banco_servicos ?? true,
          biblioteca: dataSeccoes.biblioteca ?? true,
          cadeia_circular: dataSeccoes.cadeia_circular ?? true,
          ajudadas: dataSeccoes.ajudadas ?? true,
          forum: dataSeccoes.forum ?? true,
          mensagens: dataSeccoes.mensagens ?? true,
          notificacoes: dataSeccoes.notificacoes ?? true,
        })
      }

      const { data: dataNotif } = await supabase
        .from('preferencias_notificacoes')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (dataNotif) {
        const carregadas: PreferenciasNotif = { ...NOTIF_OMISSAO }
        for (const chave of Object.keys(NOTIF_OMISSAO)) {
          if (dataNotif[chave] !== undefined && dataNotif[chave] !== null) {
            carregadas[chave] = dataNotif[chave]
          }
        }
        setNotif(carregadas)
      }

      setLoading(false)
    }
    carregar()
  }, [router])

  async function handleAlternarNotificarProcura(valor: boolean) {
    if (!produtorId) return
    setAGuardarNotificarProcura(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('produtores')
      .update({ notificar_procura_sem_resultado: valor })
      .eq('id', produtorId)

    if (!error) {
      setNotificarProcura(valor)
    }
    setAGuardarNotificarProcura(false)
  }

  async function handleGuardarSeccoes(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardarSeccoes(true)
    setGuardadoSeccoes(false)
    setErroSeccoes('')
    const supabase = createClient()

    const { error } = await supabase
      .from('preferencias_secoes')
      .upsert({ user_id: userId, ...seccoes }, { onConflict: 'user_id' })

    if (error) {
      setErroSeccoes(t('erro.guardar') + ' ' + error.message)
      setAGuardarSeccoes(false)
      return
    }

    // Desativar uma secção desativa também as notificações correspondentes
    // (nunca as volta a ligar sozinho ao reativar a secção).
    const notificacoesParaDesligar: Record<string, boolean> = {}
    if (!seccoes.mercado) notificacoesParaDesligar.encomendas_mercado = false
    if (!seccoes.mercado) notificacoesParaDesligar.novos_produtos = false
    if (!seccoes.banco_servicos) notificacoesParaDesligar.pedidos_servicos = false
    if (!seccoes.banco_servicos) notificacoesParaDesligar.novos_servicos = false
    if (!seccoes.biblioteca) notificacoesParaDesligar.pedidos_biblioteca = false
    if (!seccoes.biblioteca) notificacoesParaDesligar.novos_itens_biblioteca = false
    if (!seccoes.cadeia_circular) notificacoesParaDesligar.novos_materiais_circulares = false
    if (!seccoes.cadeia_circular) notificacoesParaDesligar.pedidos_circular = false

    if (Object.keys(notificacoesParaDesligar).length > 0) {
      await supabase
        .from('preferencias_notificacoes')
        .upsert({ user_id: userId, ...notificacoesParaDesligar }, { onConflict: 'user_id' })
      setNotif((atual) => ({ ...atual, ...notificacoesParaDesligar }))
    }

    window.dispatchEvent(new Event('preferencias-seccoes-atualizadas'))

    setAGuardarSeccoes(false)
    setGuardadoSeccoes(true)
  }

  async function handleGuardarNotif(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardarNotif(true)
    setGuardadoNotif(false)
    setErroNotif('')
    const supabase = createClient()

    const { error } = await supabase
      .from('preferencias_notificacoes')
      .upsert({ user_id: userId, ...notif }, { onConflict: 'user_id' })

    if (error) {
      setErroNotif(t('erro.guardar') + ' ' + error.message)
      setAGuardarNotif(false)
      return
    }

    // Desativar uma categoria aqui esconde também a secção correspondente
    // (nunca a volta a mostrar sozinho — isso continua a ser escolha da
    // pessoa em "Secções visíveis").
    const seccoesParaEsconder: Record<string, boolean> = {}
    if (!notif.encomendas_mercado) seccoesParaEsconder.mercado = false
    if (!notif.pedidos_servicos) seccoesParaEsconder.banco_servicos = false
    if (!notif.pedidos_biblioteca) seccoesParaEsconder.biblioteca = false
    if (!notif.pedidos_circular) seccoesParaEsconder.cadeia_circular = false
    if (!notif.forum) seccoesParaEsconder.forum = false
    if (!notif.mensagens) seccoesParaEsconder.mensagens = false

    if (Object.keys(seccoesParaEsconder).length > 0) {
      await supabase
        .from('preferencias_secoes')
        .upsert({ user_id: userId, ...seccoesParaEsconder }, { onConflict: 'user_id' })
      setSeccoes((atual) => ({ ...atual, ...seccoesParaEsconder }))
      window.dispatchEvent(new Event('preferencias-seccoes-atualizadas'))
    }

    setAGuardarNotif(false)
    setGuardadoNotif(true)
  }

  if (loading) return <p>{t('secc.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('perfil.preferencias')}</h1>

      {produtorId && (
        <>
          <h2>{t('prod.notificacoes')}</h2>
          <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal' }}>
            <input
              type="checkbox"
              checked={notificarProcura}
              disabled={aGuardarNotificarProcura}
              onChange={(e) => handleAlternarNotificarProcura(e.target.checked)}
            />
            {t('prod.avisarProcuraIndisponivel')}
          </label>

          <hr style={{ border: 'none', borderTop: '1px solid var(--borda)', margin: '2rem 0' }} />
        </>
      )}

      <h2>{t('secc.titulo')}</h2>
      <p>{t('secc.subtitulo')}</p>

      <form onSubmit={handleGuardarSeccoes} className="form">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.75rem 1rem' }}>
          {SECCOES.map((sec) => (
            <label key={sec.chave} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 'normal' }}>
              <input
                type="checkbox"
                checked={seccoes[sec.chave]}
                onChange={(e) => setSeccoes({ ...seccoes, [sec.chave]: e.target.checked })}
              />
              {sec.titulo}
            </label>
          ))}
        </div>

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardarSeccoes}>
            {aGuardarSeccoes ? t('secc.aGuardar') : t('secc.guardar')}
          </button>
        </div>
        {erroSeccoes && <p className="form-mensagem form-mensagem--erro">{erroSeccoes}</p>}
        {guardadoSeccoes && !erroSeccoes && <p className="form-mensagem">{t('secc.guardado')}</p>}
      </form>

      <hr style={{ border: 'none', borderTop: '1px solid var(--borda)', margin: '2rem 0' }} />

      <h2>{t('notif.titulo')}</h2>
      <p>{t('notif.subtitulo')}</p>

      <form onSubmit={handleGuardarNotif} className="form">
        {CATEGORIAS.map((cat) => (
          <div key={cat.chave} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flex: '1 1 220px', fontWeight: 'normal' }}>
              <input
                type="checkbox"
                checked={notif[cat.chave]}
                onChange={(e) => setNotif({ ...notif, [cat.chave]: e.target.checked })}
                style={{ marginTop: '0.3rem' }}
              />
              <span>
                <strong>{cat.titulo}</strong>
                <br />
                <small style={{ color: 'var(--texto-suave)' }}>{cat.descricao}</small>
              </span>
            </label>
            <div style={{ display: 'flex', gap: '0.75rem', flexShrink: 0, paddingTop: '0.3rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={notif[`${cat.chave}_email`]}
                  onChange={(e) => setNotif({ ...notif, [`${cat.chave}_email`]: e.target.checked })}
                />
                {t('notif.canalEmail')}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={notif[`${cat.chave}_push`]}
                  onChange={(e) => setNotif({ ...notif, [`${cat.chave}_push`]: e.target.checked })}
                />
                {t('notif.canalPush')}
              </label>
            </div>
          </div>
        ))}

        <hr style={{ border: 'none', borderTop: '1px solid var(--borda)', margin: '0.5rem 0' }} />

        <p style={{ margin: '0 0 0.2rem', fontWeight: 600 }}>{t('notif.novidadesComunidade')}</p>
        <p style={{ margin: '0 0 0.4rem' }}>
          <small style={{ color: 'var(--texto-suave)' }}>
            {t('notif.novidadesDesc')}
          </small>
        </p>
        {CATEGORIAS_NOVIDADES.map((cat) => (
          <div key={cat.chave} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flex: '1 1 220px', fontWeight: 'normal' }}>
              <input
                type="checkbox"
                checked={notif[cat.chave]}
                onChange={(e) => setNotif({ ...notif, [cat.chave]: e.target.checked })}
                style={{ marginTop: '0.3rem' }}
              />
              <span>
                <strong>{cat.titulo}</strong>
                <br />
                <small style={{ color: 'var(--texto-suave)' }}>{cat.descricao}</small>
              </span>
            </label>
            <div style={{ display: 'flex', gap: '0.75rem', flexShrink: 0, paddingTop: '0.3rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={notif[`${cat.chave}_email`]}
                  onChange={(e) => setNotif({ ...notif, [`${cat.chave}_email`]: e.target.checked })}
                />
                {t('notif.canalEmail')}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={notif[`${cat.chave}_push`]}
                  onChange={(e) => setNotif({ ...notif, [`${cat.chave}_push`]: e.target.checked })}
                />
                {t('notif.canalPush')}
              </label>
            </div>
          </div>
        ))}

        <hr style={{ border: 'none', borderTop: '1px solid var(--borda)', margin: '0.5rem 0' }} />

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardarNotif}>
            {aGuardarNotif ? t('notif.aGuardar') : t('notif.guardarPreferencias')}
          </button>
        </div>
        {erroNotif && <p className="form-mensagem form-mensagem--erro">{erroNotif}</p>}
        {guardadoNotif && !erroNotif && <p className="form-mensagem">{t('secc.guardado')}</p>}
      </form>

      <hr style={{ border: 'none', borderTop: '1px solid var(--borda)', margin: '2rem 0' }} />

      <h2>{t('notif.notificacoesPush')}</h2>
      <p style={{ color: 'var(--texto-suave)' }}>
        Recebe notificações diretamente no telemóvel/computador, mesmo com a app fechada. Isto é
        uma permissão por dispositivo — se usares a eCo.op em mais do que um telemóvel ou browser,
        ativa em cada um separadamente.
      </p>
      <BotaoNotificacoesPush />
    </section>
  )
}
