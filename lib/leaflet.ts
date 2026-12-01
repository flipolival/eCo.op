// O Leaflet é carregado por <script> (CDN) e o projeto não instala @types/leaflet.
// Este alias concentra num só sítio o único `any` necessário para o usar.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LeafletObjeto = any

/** `window` depois de o script do Leaflet ter definido `window.L`. */
export type JanelaComLeaflet = Window & { L?: LeafletObjeto }
