'use client'

import type { Comunidade } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import Link from 'next/link'

type Props = {
  comunidades: Comunidade[]
  partilhaMundo: boolean
  onChangePartilhaMundo: (valor: boolean) => void
  partilhaComunidades: string[]
  onChangePartilhaComunidades: (valor: string[]) => void
  nomeCooperativa?: string | null
  partilhaCooperativa?: boolean
  onChangePartilhaCooperativa?: (valor: boolean) => void
}

export default function SeletorPartilhaComunidade({
  comunidades,
  partilhaMundo,
  onChangePartilhaMundo,
  partilhaComunidades,
  onChangePartilhaComunidades,
  nomeCooperativa,
  partilhaCooperativa = false,
  onChangePartilhaCooperativa,
}: Props) {
  const { t } = useLocale()

  // "Com o mundo" e as restantes opções anulam-se mutuamente: marcar
  // uma desmarca sempre a outra — já que partilhar com o mundo implica
  // que toda a gente, incluindo a cooperativa e as comunidades, consegue
  // ver, não faz sentido teres as duas coisas marcadas ao mesmo tempo.
  function alternarComunidade(id: string, marcado: boolean) {
    if (marcado) {
      onChangePartilhaComunidades([...partilhaComunidades, id])
      onChangePartilhaMundo(false)
    } else {
      onChangePartilhaComunidades(partilhaComunidades.filter((c) => c !== id))
    }
  }

  function alternarCooperativa(marcado: boolean) {
    onChangePartilhaCooperativa?.(marcado)
    if (marcado) onChangePartilhaMundo(false)
  }

  function alternarMundo(marcado: boolean) {
    onChangePartilhaMundo(marcado)
    if (marcado) {
      onChangePartilhaComunidades([])
      onChangePartilhaCooperativa?.(false)
    }
  }

  return (
    <fieldset style={{ border: '1px solid var(--borda)', borderRadius: '6px', padding: '0.75rem 1rem' }}>
      <legend style={{ padding: '0 0.4rem', fontWeight: 600 }}>{t('comu.queroPartilhar')}</legend>
      <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal', marginBottom: '0.4rem' }}>
        <input
          type="checkbox"
          checked={partilhaMundo}
          onChange={(e) => alternarMundo(e.target.checked)}
          style={{ width: 'auto' }}
        />
        🌐 {t('comu.comOMundo')}
      </label>
      {nomeCooperativa && (
        <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal', marginBottom: '0.4rem' }}>
          <input
            type="checkbox"
            checked={partilhaCooperativa}
            onChange={(e) => alternarCooperativa(e.target.checked)}
            style={{ width: 'auto' }}
          />
          🤝 {t('comu.comAMinhaCooperativa')} {nomeCooperativa}
        </label>
      )}
      {comunidades.map((c) => (
        <label key={c.id} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal', marginBottom: '0.4rem' }}>
          <input
            type="checkbox"
            checked={partilhaComunidades.includes(c.id)}
            onChange={(e) => alternarComunidade(c.id, e.target.checked)}
            style={{ width: 'auto' }}
          />
          👥 {t('comu.comANossaComunidade')} {c.nome}
        </label>
      ))}
      {comunidades.length === 0 && (
        <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', margin: '0 0 0.4rem' }}>
          {t('comu.semComunidadesForm')} <Link href="/comunidades">{t('comu.criarOuEntrar')}</Link>
        </p>
      )}
      {!partilhaMundo && !partilhaCooperativa && partilhaComunidades.length === 0 && (
        <p className="form-mensagem form-mensagem--erro" style={{ margin: '0.3rem 0 0' }}>
          {t('comu.escolheUmaOpcao')}
        </p>
      )}
    </fieldset>
  )
}
