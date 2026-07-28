'use client'

import type { Comunidade } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

type Props = {
  comunidades: Comunidade[]
  partilhaMundo: boolean
  onChangePartilhaMundo: (valor: boolean) => void
  partilhaComunidades: string[]
  onChangePartilhaComunidades: (valor: string[]) => void
}

export default function SeletorPartilhaComunidade({
  comunidades,
  partilhaMundo,
  onChangePartilhaMundo,
  partilhaComunidades,
  onChangePartilhaComunidades,
}: Props) {
  const { t } = useLocale()

  function alternarComunidade(id: string, marcado: boolean) {
    if (marcado) {
      onChangePartilhaComunidades([...partilhaComunidades, id])
    } else {
      onChangePartilhaComunidades(partilhaComunidades.filter((c) => c !== id))
    }
  }

  if (comunidades.length === 0) {
    return (
      <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
        {t('comu.semComunidadesForm')} <a href="/comunidades">{t('comu.criarOuEntrar')}</a>
      </p>
    )
  }

  return (
    <fieldset style={{ border: '1px solid var(--borda)', borderRadius: '6px', padding: '0.75rem 1rem' }}>
      <legend style={{ padding: '0 0.4rem', fontWeight: 600 }}>{t('comu.queroPartilhar')}</legend>
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal', marginBottom: '0.4rem' }}>
        <input
          type="checkbox"
          checked={partilhaMundo}
          onChange={(e) => onChangePartilhaMundo(e.target.checked)}
          style={{ width: 'auto' }}
        />
        🌐 {t('comu.comOMundo')}
      </label>
      {comunidades.map((c) => (
        <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal', marginBottom: '0.4rem' }}>
          <input
            type="checkbox"
            checked={partilhaComunidades.includes(c.id)}
            onChange={(e) => alternarComunidade(c.id, e.target.checked)}
            style={{ width: 'auto' }}
          />
          👥 {t('comu.comANossaComunidade')} {c.nome}
        </label>
      ))}
      {!partilhaMundo && partilhaComunidades.length === 0 && (
        <p className="form-mensagem form-mensagem--erro" style={{ margin: '0.3rem 0 0' }}>
          {t('comu.escolheUmaOpcao')}
        </p>
      )}
    </fieldset>
  )
}
