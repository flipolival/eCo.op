// Ajuda a gerar o conteúdo do email de convite de calendário de um evento
// (ex: prazo de uma Ajudada) — link direto para o Google Calendar e
// ficheiro .ics (Nextcloud, Outlook, Apple Calendar, etc.), usados pela
// rota /api/enviar-convite-calendario.

function paraDataICS(dataISO: string): string {
  return dataISO.replace(/-/g, '')
}

function paraDataSeguinteICS(dataISO: string): string {
  const data = new Date(dataISO + 'T00:00:00')
  data.setDate(data.getDate() + 1)
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  return `${ano}${mes}${dia}`
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0')
}

function paraDataHoraICS(dataISO: string, hora: string): string {
  return `${paraDataICS(dataISO)}T${hora.slice(0, 5).replace(':', '')}00`
}

function dataHoraMaisUmaHoraICS(dataISO: string, hora: string): string {
  const d = new Date(`${dataISO}T${hora.slice(0, 5)}:00`)
  d.setHours(d.getHours() + 1)
  return `${d.getFullYear()}${doisDigitos(d.getMonth() + 1)}${doisDigitos(d.getDate())}T${doisDigitos(d.getHours())}${doisDigitos(d.getMinutes())}00`
}

/**
 * Início e fim do evento. Sem hora de início é um evento de dia(s) inteiro(s);
 * com hora, usa horas "flutuantes" (sem fuso), que o calendário interpreta no
 * fuso de quem o abre. Sem hora de fim assume 1 hora (ou até às 23:59 se
 * durar vários dias).
 */
function intervaloEvento(
  dataISO: string,
  dataFimISO?: string | null,
  horaInicio?: string | null,
  horaFim?: string | null
): { inicio: string; fim: string; comHora: boolean } {
  if (!horaInicio) {
    return { inicio: paraDataICS(dataISO), fim: paraDataSeguinteICS(dataFimISO || dataISO), comHora: false }
  }
  const dataFinal = dataFimISO || dataISO
  const inicio = paraDataHoraICS(dataISO, horaInicio)
  let fim: string
  if (horaFim) fim = paraDataHoraICS(dataFinal, horaFim)
  else if (dataFinal !== dataISO) fim = paraDataHoraICS(dataFinal, '23:59')
  else fim = dataHoraMaisUmaHoraICS(dataISO, horaInicio)
  return { inicio, fim, comHora: true }
}

function escaparTextoICS(texto: string): string {
  return texto.replace(/\r/g, '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
}

// Valores que entram sem escape no .ics (uid) não podem ter quebras de linha,
// que permitiriam injetar propriedades noutras linhas do ficheiro.
function semQuebrasDeLinha(texto: string): string {
  return texto.replace(/[\r\n]+/g, ' ')
}

export function linkGoogleCalendar(titulo: string, descricao: string, dataISO: string, url?: string, dataFimISO?: string | null, horaInicio?: string | null, horaFim?: string | null): string {
  const { inicio, fim } = intervaloEvento(dataISO, dataFimISO, horaInicio, horaFim)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: titulo,
    dates: `${inicio}/${fim}`,
    details: url ? `${descricao}\n\n${url}` : descricao,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function gerarConteudoICS(titulo: string, descricao: string, dataISO: string, uid: string, url?: string, dataFimISO?: string | null, horaInicio?: string | null, horaFim?: string | null): string {
  const { inicio, fim, comHora } = intervaloEvento(dataISO, dataFimISO, horaInicio, horaFim)
  const agora = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//eCo.op//Ajudadas//PT',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${semQuebrasDeLinha(uid)}`,
    `DTSTAMP:${agora}`,
    comHora ? `DTSTART:${inicio}` : `DTSTART;VALUE=DATE:${inicio}`,
    comHora ? `DTEND:${fim}` : `DTEND;VALUE=DATE:${fim}`,
    `SUMMARY:${escaparTextoICS(titulo)}`,
    `DESCRIPTION:${escaparTextoICS(url ? `${descricao}\n\n${url}` : descricao)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return linhas.join('\r\n')
}
