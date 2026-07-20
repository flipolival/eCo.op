'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Categoria } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function PreferenciasNegocioPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [naoAutorizado, setNaoAutorizado] = useState(false)

  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState<string[]>([])
  const [frequenciaPreferida, setFrequenciaPreferida] = useState('')
  const [tamanhoTipico, setTamanhoTipico] = useState('')
  const [tamanhoTipicoUnidade, setTamanhoTipicoUnidade] = useState('kg')
  const [observacoes, setObservacoes] = useState('')

  const [aGuardar, setAGuardar] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      const { data: perfil } = await supabase
        .from('perfis')
        .select('tipo')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (perfil?.tipo !== 'negocio') {
        setNaoAutorizado(true)
        setLoading(false)
        return
      }

      setUserId(userData.user.id)

      const { data: listaCategorias } = await supabase.from('categorias').select('*').order('nome')
      setCategorias((listaCategorias as Categoria[]) || [])

      const { data: preferencias } = await supabase
        .from('preferencias_negocio')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (preferencias) {
        setFrequenciaPreferida(preferencias.frequencia_preferida || '')
        setTamanhoTipico(preferencias.tamanho_tipico_kg != null ? String(preferencias.tamanho_tipico_kg) : '')
        setTamanhoTipicoUnidade(preferencias.tamanho_tipico_unidade || 'kg')
        setObservacoes(preferencias.observacoes || '')
      }

      const { data: categoriasPreferidas } = await supabase
        .from('preferencias_negocio_categorias')
        .select('categoria_id')
        .eq('user_id', userData.user.id)

      setCategoriasSelecionadas((categoriasPreferidas || []).map((c: any) => c.categoria_id))
      setLoading(false)
    }
    carregar()
  }, [])

  function alternarCategoria(categoriaId: string) {
    setCategoriasSelecionadas((atuais) =>
      atuais.includes(categoriaId) ? atuais.filter((id) => id !== categoriaId) : [...atuais, categoriaId]
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardar(true)
    setMensagem(null)
    setErro(null)
    const supabase = createClient()

    // upsert: cria as preferências se ainda não existirem, ou atualiza-as
    const { error } = await supabase.from('preferencias_negocio').upsert({
      user_id: userId,
      frequencia_preferida: frequenciaPreferida || null,
      tamanho_tipico_kg: tamanhoTipico ? parseFloat(tamanhoTipico) : null,
      tamanho_tipico_unidade: tamanhoTipicoUnidade,
      observacoes: observacoes || null,
      atualizado_em: new Date().toISOString(),
    })

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    // Substitui as categorias preferidas: apaga as antigas e insere as novas
    await supabase.from('preferencias_negocio_categorias').delete().eq('user_id', userId)
    if (categoriasSelecionadas.length > 0) {
      const linhas = categoriasSelecionadas.map((categoriaId) => ({ user_id: userId, categoria_id: categoriaId }))
      const { error: erroCategorias } = await supabase.from('preferencias_negocio_categorias').insert(linhas)
      if (erroCategorias) {
        setErro(t('negp.erroCategorias') + erroCategorias.message)
        setAGuardar(false)
        return
      }
    }

    setMensagem(t('negp.guardadoSucesso'))
    setAGuardar(false)
  }

  if (loading) return <p>{t('negp.aCarregar')}</p>

  if (naoAutorizado) {
    return (
      <section className="form-page">
        <h1>{t('negp.titulo')}</h1>
        <p>{t('negp.naoAutorizado')}</p>
        <a href="/perfil" className="btn btn-secondary">{t('negp.voltarPerfil')}</a>
      </section>
    )
  }

  return (
    <section className="form-page">
      <h1>{t('negp.titulo')}</h1>
      <p>
        {t('negp.subtitulo')}
      </p>

      <form onSubmit={handleSubmit} className="form">
        <label>
          {t('negp.frequenciaEsperada')}
          <select value={frequenciaPreferida} onChange={(e) => setFrequenciaPreferida(e.target.value)}>
            <option value="">{t('negp.naoEspecificada')}</option>
            <option value="pontual">{t('negp.pontual')}</option>
            <option value="semanal">{t('negp.semanal')}</option>
            <option value="quinzenal">{t('negp.quinzenal')}</option>
            <option value="mensal">{t('negp.mensal')}</option>
            <option value="sazonal">{t('negp.sazonal')}</option>
          </select>
        </label>

        <label>
          {t('negp.volumeTipico')}
          <input
            type="number"
            step="0.1"
            min="0"
            placeholder="Ex: 25"
            value={tamanhoTipico}
            onChange={(e) => setTamanhoTipico(e.target.value)}
          />
        </label>

        <label>
          {t('negp.tipoMedida')}
          <select value={tamanhoTipicoUnidade} onChange={(e) => setTamanhoTipicoUnidade(e.target.value)}>
            <option value="kg">{t('negp.quilos')}</option>
            <option value="litro">{t('negp.litros')}</option>
            <option value="unidade">{t('negp.unidades')}</option>
          </select>
        </label>

        <label>
          {t('negp.categoriasPreferidas')}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.4rem' }}>
            {categorias.map((cat) => (
              <label key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                <input
                  type="checkbox"
                  checked={categoriasSelecionadas.includes(cat.id)}
                  onChange={() => alternarCategoria(cat.id)}
                />
                {cat.nome}
              </label>
            ))}
          </div>
          {categorias.length === 0 && <p className="form-mensagem">{t('negp.semCategorias')}</p>}
        </label>

        <label>
          {t('negp.produtosPreferidos')}
          <textarea
            rows={3}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder={t('negp.placeholderNotas')}
          />
        </label>

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? t('negp.aGuardar') : t('negp.guardarPreferencias')}
          </button>
          <a href="/perfil" className="btn btn-secondary">{t('negp.voltarPerfil')}</a>
        </div>
        {mensagem && <p className="form-mensagem">{mensagem}</p>}
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
    </section>
  )
}
