/**
 * A Push API do browser exige a chave pública VAPID como um Uint8Array,
 * mas nós guardamo-la como uma string base64url (mais fácil de pôr numa
 * variável de ambiente). Esta função faz a conversão.
 */
export function base64UrlParaUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4)
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/')
  const bruto = window.atob(base64)
  const saida = new Uint8Array(bruto.length)
  for (let i = 0; i < bruto.length; i++) {
    saida[i] = bruto.charCodeAt(i)
  }
  return saida
}

/** Diz se a subscrição foi criada com esta chave pública VAPID (true se o browser não o revela). */
export function subscricaoUsaChave(subscricao: PushSubscription, chave: Uint8Array): boolean {
  const atual = subscricao.options?.applicationServerKey
  if (!atual) return true
  const bytes = new Uint8Array(atual)
  return bytes.length === chave.length && bytes.every((b, i) => b === chave[i])
}

type ResultadoAtivacao =
  | { ok: true }
  | { ok: false; motivo: string }

/**
 * Faz toda a subscrição de notificações push: pede permissão, subscreve
 * no browser, e guarda a subscrição no servidor + marca a preferência
 * como ativada. Usado tanto pelo botão manual como pela ativação
 * automática ao abrir a app pela primeira vez.
 */
export async function ativarPushNotifications(userId: string): Promise<ResultadoAtivacao> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, motivo: 'Não suportado neste navegador/dispositivo.' }
  }

  const vapidPublica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim().replace(/^["']|["']$/g, '')
  if (!vapidPublica) {
    return { ok: false, motivo: 'VAPID não configurado no servidor.' }
  }

  let chaveConvertida: Uint8Array
  try {
    chaveConvertida = base64UrlParaUint8Array(vapidPublica)
  } catch {
    return { ok: false, motivo: 'A chave VAPID configurada não é um base64url válido — verifica se não ficaram espaços, quebras de linha ou aspas a mais no valor gravado no Vercel.' }
  }
  if (chaveConvertida.length !== 65 || chaveConvertida[0] !== 4) {
    return { ok: false, motivo: 'A chave VAPID configurada não tem o formato esperado (chave pública P-256) — confirma o valor gravado no Vercel, sem espaços/aspas a mais.' }
  }

  const permissao = await Notification.requestPermission()
  if (permissao !== 'granted') {
    return { ok: false, motivo: 'Permissão recusada.' }
  }

  const { createClient } = await import('@/lib/supabase')
  const supabase = createClient()

  const registo = await navigator.serviceWorker.ready
  let subscricao = await registo.pushManager.getSubscription()
  // Uma subscrição criada com outra chave VAPID (por exemplo antes de a chave
  // ser trocada) é recusada pelo serviço de push com "VAPID public key
  // mismatch". Nesse caso descarta-se e cria-se uma nova com a chave atual.
  if (subscricao && !subscricaoUsaChave(subscricao, chaveConvertida)) {
    await subscricao.unsubscribe()
    subscricao = null
  }
  if (!subscricao) {
    subscricao = await registo.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: chaveConvertida as BufferSource,
    })
  }

  const { data: sessao } = await supabase.auth.getSession()
  const accessToken = sessao.session?.access_token
  if (!accessToken) {
    return { ok: false, motivo: 'Sessão inválida.' }
  }

  const resposta = await fetch('/api/push-subscricao', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, accessToken, subscription: subscricao.toJSON() }),
  })

  if (!resposta.ok) {
    return { ok: false, motivo: 'Não foi possível guardar a subscrição no servidor.' }
  }

  await supabase
    .from('preferencias_notificacoes')
    .upsert({ user_id: userId, push_ativado: true }, { onConflict: 'user_id' })

  return { ok: true }
}