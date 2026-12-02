import { createClient } from '@/lib/supabase'

/**
 * Envia um ficheiro (imagem ou anexo pequeno) para o bucket
 * "forum-anexos" e devolve o URL público, nome original e tipo MIME,
 * prontos a gravar nas colunas anexo_url/anexo_nome/anexo_tipo de
 * forum_topicos ou forum_respostas.
 */
export async function enviarAnexoForum(
  ficheiro: File,
  autorId: string
): Promise<{ url: string; nome: string; tipo: string } | { erro: string }> {
  const supabase = createClient()
  const extensao = (ficheiro.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin'
  const caminho = `${autorId}/${Date.now()}.${extensao}`

  const { error } = await supabase.storage.from('forum-anexos').upload(caminho, ficheiro)

  if (error) {
    if (/maximum allowed size|too large|payload/i.test(error.message)) {
      return { erro: 'O anexo é demasiado grande (máximo 5 MB).' }
    }
    if (/mime type|not supported/i.test(error.message)) {
      return { erro: 'Este tipo de ficheiro não é permitido. Usa uma imagem, PDF, texto ou documento Word/Excel/LibreOffice.' }
    }
    return { erro: 'Não foi possível enviar o anexo: ' + error.message }
  }

  const { data: urlPublica } = supabase.storage.from('forum-anexos').getPublicUrl(caminho)

  return {
    url: urlPublica.publicUrl,
    nome: ficheiro.name,
    tipo: ficheiro.type || 'application/octet-stream',
  }
}
