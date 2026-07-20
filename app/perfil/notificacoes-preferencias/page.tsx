'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import BotaoNotificacoesPush from '@/components/BotaoNotificacoesPush'
import { useLocale } from '@/lib/i18n'

type Preferencias = Record<string, boolean>

const CHAVES_PRINCIPAIS = ['encomendas_mercado', 'pedidos_servicos', 'pedidos_biblioteca', 'pedidos_circular', 'forum', 'comentarios', 'mensagens'] as const
const CHAVES_NOVIDADES = ['novos_produtos', 'novos_servicos', 'novos_itens_biblioteca', 'novos_materiais_circulares'] as const

const PREFERENCIAS_OMISSAO: Preferencias = {
  ...Object.fromEntries(CHAVES_PRINCIPAIS.map((c) => [c, true])),
  ...Object.fromEntries(CHAVES_PRINCIPAIS.flatMap((c) => [[`${c}_email`, true], [`${c}_push`, true]])),
  ...Object.fromEntries(CHAVES_NOVIDADES.map((c) => [c, false])),
  ...Object.fromEntries(CHAVES_NOVIDADES.flatMap((c) => [[`${c}_email`, true], [`${c}_push`, true]])),
  email_ativado: false,
}

export default function PreferenciasNotificacoesPage() {
  const { t } = useLocale()
  const CATEGORIAS = [
    { chave: 'encomendas_mercado' as const, titulo: t('notif.mercadoTitulo'), descricao: t('notif.mercadoDesc') },
    { chave: 'pedidos_servicos' as const, titulo: t('notif.bancoTitulo'), descricao: t('notif.bancoDesc') },
    { chave: 'pedidos_biblioteca' as const, titulo: t('notif.bibliotecaTitulo'), descricao: t('notif.bibliotecaDesc') },
    { chave: 'pedidos_circular' as const, titulo: t('notif.roteiroTitulo'), descricao: t('notif.roteiroDesc') },
    { chave: 'forum' as const, titulo: t('notif.forumTitulo'), descricao: t('notif.forumDesc') },
    { chave: 'comentarios' as const, titulo: t('notif.comentariosTitulo'), descricao: t('notif.comentariosDesc') },
    { chave: 'mensagens' as const, titulo: t('notif.mensagensTitulo'), descricao: t('notif.mensagensDesc') },
  ]
  const CATEGORIAS_NOVIDADES = [
    { chave: 'novos_produtos' as const, titulo: t('notif.novosProdutosTitulo'), descricao: t('notif.novosProdutosDesc') },
    { chave: 'novos_servicos' as const, titulo: t('notif.novosServicosTitulo'), descricao: t('notif.novosServicosDesc') },
    { chave: 'novos_itens_biblioteca' as const, titulo: t('notif.novosItensTitulo'), descricao: t('notif.novosItensDesc') },
    { chave: 'novos_materiais_circulares' as const, titulo: t('notif.novosMateriaisTitulo'), descricao: t('notif.novosMateriaisDesc') },
  ]
  const [userId, setUserId] = useState<string | null>(null)
  const [preferencias, setPreferencias] = useState<Preferencias>(PREFERENCIAS_OMISSAO)
  const [loading, setLoading] = useState(true)
  const [aGuardar, setAGuardar] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const [erro, setErro] = useState('')
  const [aTestarEmail, setATestarEmail] = useState(false)
  const [resultadoTesteEmail, setResultadoTesteEmail] = useState('')
  const router = useRouter()

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      setUserId(userData.user.id)

      const { data } = await supabase
        .from('preferencias_notificacoes')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (data) {
        const carregadas: Preferencias = { ...PREFERENCIAS_OMISSAO }
        for (const chave of Object.keys(PREFERENCIAS_OMISSAO)) {
          if (data[chave] !== undefined && data[chave] !== null) {
            carregadas[chave] = data[chave]
          }
        }
        setPreferencias(carregadas)
      }
      setLoading(false)
    }
    carregar()
  }, [])

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardar(true)
    setGuardado(false)
    setErro('')
    const supabase = createClient()

    const { error: erroPreferencias } = await supabase
      .from('preferencias_notificacoes')
      .upsert({ user_id: userId, ...preferencias }, { onConflict: 'user_id' })

    if (erroPreferencias) {
      setErro('Não foi possível guardar: ' + erroPreferencias.message)
      setAGuardar(false)
      return
    }

    // Desativar uma categoria aqui esconde também o ícone correspondente
    // no cabeçalho do telemóvel (não volta a mostrá-lo sozinho se
    // reativares a categoria — isso continua a ser escolha da pessoa em
    // "Secções visíveis").
    const iconesParaEsconder: Record<string, boolean> = {}
    if (!preferencias.encomendas_mercado) iconesParaEsconder.mercado = false
    if (!preferencias.pedidos_servicos) iconesParaEsconder.banco_servicos = false
    if (!preferencias.pedidos_biblioteca) iconesParaEsconder.biblioteca = false
    if (!preferencias.pedidos_circular) iconesParaEsconder.cadeia_circular = false
    if (!preferencias.forum) iconesParaEsconder.forum = false
    if (!preferencias.mensagens) iconesParaEsconder.mensagens = false

    if (Object.keys(iconesParaEsconder).length > 0) {
      await supabase
        .from('preferencias_secoes')
        .upsert({ user_id: userId, ...iconesParaEsconder }, { onConflict: 'user_id' })
      window.dispatchEvent(new Event('preferencias-seccoes-atualizadas'))
    }

    setAGuardar(false)
    setGuardado(true)
  }

  if (loading) return <p>A carregar...</p>

  async function testarEmail() {
    if (!userId) return
    setATestarEmail(true)
    setResultadoTesteEmail('')

    try {
      const resposta = await fetch('/api/enviar-email-notificacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          titulo: 'Email de teste',
          mensagem: 'Se estás a ver isto na tua caixa de correio, o email está a funcionar!',
          link: '/',
        }),
      })
      const dados = await resposta.json()
      if (dados.enviado) {
        setResultadoTesteEmail('O servidor enviou o email com sucesso. Verifica a tua caixa de entrada (e a pasta de spam) em alguns minutos.')
      } else {
        setResultadoTesteEmail('O servidor NÃO enviou: ' + (dados.motivo || 'razão desconhecida') + '.')
      }
    } catch (e: any) {
      setResultadoTesteEmail('Erro ao contactar o servidor: ' + (e?.message || 'desconhecido'))
    } finally {
      setATestarEmail(false)
    }
  }

  return (
    <section className="form-page">
      <h1>{t('notif.titulo')}</h1>
      <p>{t('notif.subtitulo')}</p>

      <form onSubmit={handleGuardar} className="form">
        {CATEGORIAS.map((cat) => (
          <div key={cat.chave} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flex: '1 1 220px' }}>
              <input
                type="checkbox"
                checked={preferencias[cat.chave]}
                onChange={(e) => setPreferencias({ ...preferencias, [cat.chave]: e.target.checked })}
                style={{ marginTop: '0.3rem' }}
              />
              <span>
                <strong>{cat.titulo}</strong>
                <br />
                <small style={{ color: 'var(--texto-suave)' }}>{cat.descricao}</small>
              </span>
            </label>
            {preferencias[cat.chave] && (
              <div style={{ display: 'flex', gap: '0.75rem', flexShrink: 0, paddingTop: '0.3rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={preferencias[`${cat.chave}_email`]}
                    onChange={(e) => setPreferencias({ ...preferencias, [`${cat.chave}_email`]: e.target.checked })}
                  />
                  {t('notif.canalEmail')}
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={preferencias[`${cat.chave}_push`]}
                    onChange={(e) => setPreferencias({ ...preferencias, [`${cat.chave}_push`]: e.target.checked })}
                  />
                  {t('notif.canalPush')}
                </label>
              </div>
            )}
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
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flex: '1 1 220px' }}>
              <input
                type="checkbox"
                checked={preferencias[cat.chave]}
                onChange={(e) => setPreferencias({ ...preferencias, [cat.chave]: e.target.checked })}
                style={{ marginTop: '0.3rem' }}
              />
              <span>
                <strong>{cat.titulo}</strong>
                <br />
                <small style={{ color: 'var(--texto-suave)' }}>{cat.descricao}</small>
              </span>
            </label>
            {preferencias[cat.chave] && (
              <div style={{ display: 'flex', gap: '0.75rem', flexShrink: 0, paddingTop: '0.3rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={preferencias[`${cat.chave}_email`]}
                    onChange={(e) => setPreferencias({ ...preferencias, [`${cat.chave}_email`]: e.target.checked })}
                  />
                  {t('notif.canalEmail')}
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 'normal', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={preferencias[`${cat.chave}_push`]}
                    onChange={(e) => setPreferencias({ ...preferencias, [`${cat.chave}_push`]: e.target.checked })}
                  />
                  {t('notif.canalPush')}
                </label>
              </div>
            )}
          </div>
        ))}

        <hr style={{ border: 'none', borderTop: '1px solid var(--borda)', margin: '0.5rem 0' }} />

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
          <input
            type="checkbox"
            checked={preferencias.email_ativado}
            onChange={(e) => setPreferencias({ ...preferencias, email_ativado: e.target.checked })}
            style={{ marginTop: '0.3rem' }}
          />
          <span>
            <strong>{t('notif.receberEmail')}</strong>
            <br />
            <small style={{ color: 'var(--texto-suave)' }}>
              {t('notif.receberEmailDesc')}
            </small>
          </span>
        </label>

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? t('notif.aGuardar') : t('notif.guardarPreferencias')}
          </button>
          <a href="/perfil" className="btn btn-secondary">{t('notif.voltarPerfil')}</a>
        </div>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        {guardado && !erro && <p className="form-mensagem">{t('secc.guardado')}</p>}

        {preferencias.email_ativado && (
          <div style={{ marginTop: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={testarEmail} disabled={aTestarEmail}>
              {aTestarEmail ? t('notif.aEnviarTeste') : t('notif.enviarEmailTeste')}
            </button>
            {resultadoTesteEmail && (
              <p className="form-mensagem" style={{ marginTop: '0.5rem' }}>{resultadoTesteEmail}</p>
            )}
          </div>
        )}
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
