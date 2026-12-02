import { createClient } from '@/lib/supabase'

/**
 * Envia uma foto para o bucket partilhado "publicacoes-fotos" (usado ao
 * publicar um serviço, um item da Biblioteca de Coisas, ou um material do
 * Roteiro de Materiais) e devolve o URL público.
 */
export async function enviarFotoPublicacao(
  ficheiro: File,
  autorId: string
): Promise<{ url: string } | { erro: string }> {
  const supabase = createClient()

  // A política de storage exige sessão válida e que a pasta seja o id de quem
  // envia. Confirma-se a sessão aqui para dar uma mensagem clara em vez do
  // erro técnico de RLS, e usa-se o id da sessão (e não o recebido) no caminho.
  const { data: dadosUser } = await supabase.auth.getUser()
  if (!dadosUser.user) {
    return { erro: 'A tua sessão expirou. Entra novamente para enviar a foto.' }
  }
  if (dadosUser.user.id !== autorId) {
    console.warn('enviarFotoPublicacao: autorId difere do utilizador da sessão; a usar o da sessão.')
  }

  const extensao = (ficheiro.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'jpg'
  const caminho = `${dadosUser.user.id}/${Date.now()}.${extensao}`

  const { error } = await supabase.storage.from('publicacoes-fotos').upload(caminho, ficheiro)

  if (error) {
    console.error('Upload para publicacoes-fotos falhou:', error)
    if (/row-level security/i.test(error.message)) {
      return { erro: 'Não foi possível enviar a foto: sem permissão para guardar ficheiros. Tenta sair e entrar de novo; se continuar, avisa o apoio.' }
    }
    if (/maximum allowed size|too large|payload/i.test(error.message)) {
      return { erro: 'A foto é demasiado grande (máximo 10 MB).' }
    }
    if (/mime type|not supported/i.test(error.message)) {
      return { erro: 'Este tipo de ficheiro não é permitido. Usa fotos JPG, PNG, WebP ou GIF.' }
    }
    return { erro: 'Não foi possível enviar a foto: ' + error.message }
  }

  const { data: urlPublica } = supabase.storage.from('publicacoes-fotos').getPublicUrl(caminho)

  return { url: urlPublica.publicUrl }
}

/**
 * Igual a enviarFotoPublicacao, mas para várias fotos de uma vez —
 * usado ao publicar/editar um serviço, item da Biblioteca de Coisas,
 * ou material do Roteiro, que agora podem ter mais que uma foto.
 */
export async function enviarFotosPublicacao(
  ficheiros: File[],
  autorId: string
): Promise<{ urls: string[] } | { erro: string }> {
  const urls: string[] = []
  for (const ficheiro of ficheiros) {
    const resultado = await enviarFotoPublicacao(ficheiro, autorId)
    if ('erro' in resultado) return { erro: resultado.erro }
    urls.push(resultado.url)
  }
  return { urls }
}
