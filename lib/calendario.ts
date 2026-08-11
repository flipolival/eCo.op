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

function escaparTextoICS(texto: string): string {
  return texto.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
}

export function linkGoogleCalendar(titulo: string, descricao: string, dataISO: string, url?: string, dataFimISO?: string | null): string {
  const inicio = paraDataICS(dataISO)
  const fim = paraDataSeguinteICS(dataFimISO || dataISO)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: titulo,
    dates: `${inicio}/${fim}`,
    details: url ? `${descricao}\n\n${url}` : descricao,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function gerarConteudoICS(titulo: string, descricao: string, dataISO: string, uid: string, url?: string, dataFimISO?: string | null): string {
  const inicio = paraDataICS(dataISO)
  const fim = paraDataSeguinteICS(dataFimISO || dataISO)
  const agora = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//eCo.op//Ajudadas//PT',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${agora}`,
    `DTSTART;VALUE=DATE:${inicio}`,
    `DTEND;VALUE=DATE:${fim}`,
    `SUMMARY:${escaparTextoICS(titulo)}`,
    `DESCRIPTION:${escaparTextoICS(url ? `${descricao}\n\n${url}` : descricao)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return linhas.join('\r\n')
}
