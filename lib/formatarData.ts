// Formatação de datas e horas usada em toda a aplicação.
//
// Datas: sempre no formato dd-mm-aaaa.
// Horas: formato 24h (HH:mm) em português e espanhol; em inglês mantém-se o
// formato 12h com AM/PM, mais comum para falantes dessa língua.

export type IdiomaData = 'pt' | 'en' | 'es'

function paraDate(valor: string | Date): Date {
  return typeof valor === 'string' ? new Date(valor) : valor
}

/** Formata apenas a data, no formato dd-mm-aaaa. */
export function formatarData(valor: string | Date): string {
  const d = paraDate(valor)
  const dia = String(d.getDate()).padStart(2, '0')
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const ano = d.getFullYear()
  return `${dia}-${mes}-${ano}`
}

/** Formata apenas a hora: 24h em português e espanhol, 12h (AM/PM) em inglês. */
export function formatarHora(valor: string | Date, idioma: IdiomaData = 'pt'): string {
  const d = paraDate(valor)
  if (idioma === 'en') {
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  }
  const horas = String(d.getHours()).padStart(2, '0')
  const minutos = String(d.getMinutes()).padStart(2, '0')
  return `${horas}:${minutos}`
}

/** Formata data e hora juntas: "dd-mm-aaaa HH:mm" (ou com AM/PM em inglês). */
export function formatarDataHora(valor: string | Date, idioma: IdiomaData = 'pt'): string {
  return `${formatarData(valor)} ${formatarHora(valor, idioma)}`
}
