// Copia os ficheiros do Leaflet (instalado com `npm i leaflet`) para
// public/leaflet/, para os mapas serem servidos pelo próprio site em vez de
// https://unpkg.com. Corre sozinho depois de `npm install` (script "postinstall").
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const origem = join(raiz, 'node_modules', 'leaflet', 'dist')
const destino = join(raiz, 'public', 'leaflet')

if (!existsSync(origem)) {
  console.warn('[leaflet] node_modules/leaflet não encontrado — corre `npm install` para os mapas funcionarem.')
  process.exit(0)
}

mkdirSync(destino, { recursive: true })
for (const ficheiro of ['leaflet.js', 'leaflet.css']) {
  cpSync(join(origem, ficheiro), join(destino, ficheiro))
}
cpSync(join(origem, 'images'), join(destino, 'images'), { recursive: true })
console.log('[leaflet] ficheiros copiados para public/leaflet/')
