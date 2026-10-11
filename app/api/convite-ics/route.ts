import { NextResponse } from 'next/server'
import { gerarConteudoICS } from '@/lib/calendario'

/**
 * Serve o mesmo evento do email de convite (ver /api/enviar-convite-calendario)
 * como um ficheiro .ics acessível por link — usado pelo botão "Adicionar ao
 * Nextcloud" no email, já que o Nextcloud (ao contrário do Google Calendar)
 * não tem um endereço universal de "criar evento": o utilizador abre este
 * link e o browser entrega o .ics à app de calendário (Nextcloud, Outlook,
 * Apple Calendar, etc.) configurada no dispositivo, ou pode importá-lo
 * manualmente em Calendário → Definições → Importar calendário.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const titulo = searchParams.get('titulo')
  const dataInicio = searchParams.get('dataInicio')
  const descricao = searchParams.get('descricao') || ''
  const dataFim = searchParams.get('dataFim')
  const horaInicio = searchParams.get('horaInicio')
  const horaFim = searchParams.get('horaFim')
  const link = searchParams.get('link') || undefined
  const uid = searchParams.get('uid') || titulo

  if (!titulo || !dataInicio) {
    return NextResponse.json({ erro: 'Dados em falta.' }, { status: 400 })
  }

  const conteudoIcs = gerarConteudoICS(titulo, descricao, dataInicio, uid || titulo, link, dataFim, horaInicio, horaFim)

  return new NextResponse(conteudoIcs, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="convite.ics"',
    },
  })
}
