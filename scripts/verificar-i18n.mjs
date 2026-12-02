// Compara as chaves dos dicionários: avisa do que existe só num ficheiro.
// Uso: npm run verificar:i18n   (sai com erro se houver chaves em en/es que não existem em pt)
import fs from 'node:fs'

function chaves(ficheiro) {
  const texto = fs.readFileSync(new URL(`../lib/${ficheiro}`, import.meta.url), 'utf8')
  const encontradas = new Set()
  for (const m of texto.matchAll(/^\s*(?:'([^']+)'|"([^"]+)"):/gm)) encontradas.add(m[1] ?? m[2])
  return encontradas
}

const pt = chaves('i18n-pt.ts')
let erro = false
for (const [nome, ficheiro] of [['inglês', 'i18n-en.ts'], ['espanhol', 'i18n-es.ts']]) {
  const outras = chaves(ficheiro)
  const sobram = [...outras].filter((c) => !pt.has(c))
  const faltam = [...pt].filter((c) => !outras.has(c))
  if (sobram.length) {
    erro = true
    console.error(`${nome}: ${sobram.length} chave(s) que não existem em português:\n  ${sobram.slice(0, 20).join('\n  ')}`)
  }
  console.log(`${nome}: ${outras.size} chaves, faltam ${faltam.length} (aparecem em português)`)
}
console.log(`português: ${pt.size} chaves`)
process.exit(erro ? 1 : 0)
