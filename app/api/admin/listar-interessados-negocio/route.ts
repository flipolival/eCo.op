import { NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'

/** Só administradores, identificados pela sessão (cookies). */
export async function GET() {
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { data, error } = await supabase
    .from('interessados_negocio')
    .select('email, criado_em')
    .order('criado_em', { ascending: false })

  if (error) return erroServidor('admin/listar-interessados-negocio', error, 'Não foi possível carregar os interessados.', 500)

  return NextResponse.json({ interessados: data || [] })
}
