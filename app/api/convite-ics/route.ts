import { NextResponse } from 'next/server'
import { gerarConteudoICS } from '@/lib/calendario'
import { chaveCliente, dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { criarClienteServico } from '@/lib/sessao'
import { assinaturaConviteValida } from '@/lib/assinaturaIcs'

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
  const servico = criarClienteServico()
  if (!(await dentroDoLimite(servico, `convite-ics:ip:${chaveCliente(request)}`, 60, 3600))) return respostaLimite()

  const { searchParams } = new URL(request.url)
  const titulo = searchParams.get('titulo')
  const dataInicio = searchParams.get('dataInicio')
  const descricao = searchParams.get('descricao') || ''
  const dataFim = searchParams.get('dataFim')
  const horaInicio = searchParams.get('horaInicio')
  const horaFim = searchParams.get('horaFim')
  const link = searchParams.get('link') || undefined
  const uidParam = searchParams.get('uid')
  const uid = uidParam || 'evento-ecoop'

  if (!titulo || !dataInicio) {
    return NextResponse.json({ erro: 'Dados em falta.' }, { status: 400 })
  }

  // Só serve eventos que nós gerámos (link do email): sem assinatura válida, ninguém
  // consegue fabricar um .ics com título/descrição/link à escolha a partir do nosso domínio.
  // Falha fechado: sem chave configurada também devolve 403.
  const assinatura = searchParams.get('sig')
  if (!assinaturaConviteValida({ titulo, dataInicio, descricao, dataFim, horaInicio, horaFim, link, uid }, assinatura)) {
    return NextResponse.json({ erro: 'Assinatura inválida.' }, { status: 403 })
  }

  // Tudo o que vem do URL é validado: o .ics é servido a partir do nosso domínio.
  const dataOk = (d: string | null) => !d || /^\d{4}-\d{2}-\d{2}$/.test(d)
  const horaOk = (h: string | null) => !h || /^\d{2}:\d{2}$/.test(h)
  if (
    titulo.length > 200 ||
    descricao.length > 2000 ||
    !dataOk(dataInicio) ||
    !dataOk(dataFim) ||
    !horaOk(horaInicio) ||
    !horaOk(horaFim) ||
    (link !== undefined && !/^https?:\/\/[^\s]{1,500}$/.test(link)) ||
    (uidParam !== null && !/^[A-Za-z0-9_-]{1,100}$/.test(uidParam))
  ) {
    return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 })
  }

  const conteudoIcs = gerarConteudoICS(titulo, descricao, dataInicio, uid, link, dataFim, horaInicio, horaFim)

  return new NextResponse(conteudoIcs, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="convite.ics"',
    },
  })
}
