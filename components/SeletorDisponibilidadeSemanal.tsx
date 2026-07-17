'use client'

export type SlotDia = {
  ativo: boolean
  horaInicio: string
  horaFim: string
}

export type SlotsSemana = Record<number, SlotDia>

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export function slotsSemanaVazios(): SlotsSemana {
  const slots: SlotsSemana = {}
  for (let i = 0; i < 7; i++) {
    slots[i] = { ativo: false, horaInicio: '09:00', horaFim: '18:00' }
  }
  return slots
}

export default function SeletorDisponibilidadeSemanal({
  slots,
  onChange,
}: {
  slots: SlotsSemana
  onChange: (novosSlots: SlotsSemana) => void
}) {
  function atualizarDia(dia: number, alteracoes: Partial<SlotDia>) {
    onChange({ ...slots, [dia]: { ...slots[dia], ...alteracoes } })
  }

  return (
    <div>
      <label style={{ display: 'block', marginBottom: '0.5rem' }}>Disponibilidade semanal</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        {DIAS.map((nomeDia, dia) => (
          <div key={dia} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.4rem', minWidth: '110px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 'normal' }}>
              <input
                type="checkbox"
                checked={slots[dia]?.ativo || false}
                onChange={(e) => atualizarDia(dia, { ativo: e.target.checked })}
              />
              {nomeDia}
            </label>
            {slots[dia]?.ativo && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <input
                  type="time"
                  value={slots[dia]?.horaInicio || '09:00'}
                  onChange={(e) => atualizarDia(dia, { horaInicio: e.target.value })}
                  style={{ width: '110px' }}
                />
                <span style={{ fontSize: '0.8rem', color: 'var(--texto-suave)' }}>até</span>
                <input
                  type="time"
                  value={slots[dia]?.horaFim || '18:00'}
                  onChange={(e) => atualizarDia(dia, { horaFim: e.target.value })}
                  style={{ width: '110px' }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
