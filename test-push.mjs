// Diagnostico de push. Guardar na RAIZ do projeto, correr e depois APAGAR.
//   node test-push.mjs <user_id>
// Le o .env.local. Nao imprime chaves nem endpoints completos.
import fs from 'node:fs'
import crypto from 'node:crypto'
import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'

const userId = process.argv[2]
if (!userId) {
  console.error('Uso: node test-push.mjs <user_id>')
  process.exit(1)
}

const env = {}
for (const linha of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = linha.match(/^([A-Z0-9_]+)=(.*)$/)
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
}

const url = env.NEXT_PUBLIC_SUPABASE_URL
const service = env.SUPABASE_SERVICE_ROLE_KEY
const pub = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
const priv = env.VAPID_PRIVATE_KEY
const ok = (b) => (b ? 'OK' : 'FALHA')

console.log('--- 1. Variaveis presentes ---')
console.log('SUPABASE_URL          :', ok(url))
console.log('SERVICE_ROLE_KEY      :', ok(service))
console.log('VAPID publica         :', ok(pub))
console.log('VAPID privada         :', ok(priv))
if (!url || !service || !pub || !priv) process.exit(1)

console.log('\n--- 2. Chaves VAPID sao um par? ---')
try {
  const ecdh = crypto.createECDH('prime256v1')
  ecdh.setPrivateKey(Buffer.from(priv, 'base64url'))
  const derivada = ecdh.getPublicKey().toString('base64url')
  console.log('publica tem 65 bytes  :', ok(Buffer.from(pub, 'base64url').length === 65))
  console.log('publica corresponde a privada:', ok(derivada === pub))
} catch (e) {
  console.log('Erro a validar o par  :', e.message)
}

const supabase = createClient(url, service)

console.log('\n--- 3. Preferencias do utilizador ---')
const { data: pref, error: ePref } = await supabase
  .from('preferencias_notificacoes')
  .select('push_ativado')
  .eq('user_id', userId)
  .maybeSingle()
if (ePref) console.log('Erro:', ePref.message)
else console.log('push_ativado          :', pref ? pref.push_ativado : '(sem registo)')

console.log('\n--- 4. Subscricoes e envio de teste ---')
const { data: subs, error: eSubs } = await supabase.from('push_subscriptions').select('*').eq('user_id', userId)
if (eSubs) {
  console.log('Erro:', eSubs.message)
  process.exit(1)
}
console.log('subscricoes           :', subs.length)
if (subs.length === 0) process.exit(0)

webpush.setVapidDetails(env.VAPID_SUBJECT || 'mailto:apoio@ecoop-app.com', pub, priv)
const payload = JSON.stringify({ titulo: 'eCo.op', mensagem: 'Teste de push', link: '/' })

for (const s of subs) {
  const host = new URL(s.endpoint).host
  try {
    const r = await webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.chave_p256dh, auth: s.chave_auth } },
      payload
    )
    console.log(`[${host}] enviado, estado ${r.statusCode}`)
  } catch (e) {
    console.log(`[${host}] FALHOU, estado ${e.statusCode}:`, String(e.body || e.message).slice(0, 200))
  }
}
