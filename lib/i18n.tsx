'use client'

import { PT } from '@/lib/i18n-pt'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Idioma = 'pt' | 'en' | 'es'

/** Valores a substituir nos marcadores {nome} de uma tradução. */
export type ParametrosT = Record<string, string | number>

const CHAVE_IDIOMA = 'eco-op-idioma'

/** Locale BCP-47 usado em datas, números e moeda para cada idioma da app. */
const LOCALES: Record<Idioma, string> = { pt: 'pt-PT', en: 'en-US', es: 'es-ES' }

type Dicionario = Record<string, string>

/**
 * Dicionários. O português (lib/i18n-pt.ts) vai no bundle de todas as páginas,
 * porque é o idioma por omissão e o do primeiro render. O inglês e o espanhol são
 * ficheiros à parte (lib/i18n-en.ts, lib/i18n-es.ts), descarregados só quando
 * alguém escolhe esse idioma. Em espanhol, o que ainda não está traduzido aparece
 * em português; o mesmo acontece em inglês/espanhol enquanto o ficheiro não chega.
 */
let dicionarioEn: Dicionario | null = null
let dicionarioEs: Dicionario | null = null
let pedidoEn: Promise<Dicionario> | null = null
let pedidoEs: Promise<Dicionario> | null = null

function carregarDicionario(idioma: 'en' | 'es'): Promise<Dicionario> {
  if (idioma === 'en') {
    if (dicionarioEn) return Promise.resolve(dicionarioEn)
    pedidoEn ??= import('@/lib/i18n-en').then(
      (m) => (dicionarioEn = m.EN),
      (erro) => {
        pedidoEn = null // permite tentar de novo (ex.: ligação em baixo)
        throw erro
      }
    )
    return pedidoEn
  }
  if (dicionarioEs) return Promise.resolve(dicionarioEs)
  pedidoEs ??= import('@/lib/i18n-es').then(
    (m) => (dicionarioEs = m.ES),
    (erro) => {
      pedidoEs = null
      throw erro
    }
  )
  return pedidoEs
}

/** Texto de uma chave no idioma pedido (ou em português, se ainda não existir nesse idioma). */
function textoDe(chave: string, idioma: Idioma, en: Dicionario | null, es: Dicionario | null): string | undefined {
  const dicionario = idioma === 'en' ? en : idioma === 'es' ? es : null
  return dicionario?.[chave] ?? PT[chave]
}

type LocaleContextType = {
  idioma: Idioma
  setIdioma: (idioma: Idioma) => void
  /** Traduz uma chave. Aceita parâmetros opcionais: t('adminneg.total', { n: 3 }). */
  t: (chave: string, params?: ParametrosT) => string
  /** Locale BCP-47 do idioma ativo ('pt-PT' | 'en-US'), para toLocaleDateString, Intl, etc. */
  locale: string
  /**
   * Traduz um texto em português que já conhecemos (ex.: nome de uma categoria
   * guardado na base de dados). Se não houver tradução, devolve o texto tal e qual.
   */
  tt: (textoPt: string) => string
}

function interpolar(texto: string, params?: ParametrosT): string {
  if (!params) return texto
  return texto.replace(/\{(\w+)\}/g, (marcador, nome: string) =>
    Object.prototype.hasOwnProperty.call(params, nome) ? String(params[nome]) : marcador
  )
}

const chavesEmFalta = new Set<string>()

/** Mapa texto-em-português → inglês, para traduzir texto que vem de constantes ou da base de dados. */
function construirPtParaEn(en: Dicionario): Map<string, string> {
  const mapa = new Map<string, string>()
  for (const [chave, textoPt] of Object.entries(PT)) {
    const textoEn = en[chave]
    if (textoEn !== undefined && !mapa.has(textoPt)) mapa.set(textoPt, textoEn)
  }
  return mapa
}

/**
 * Tradução fora de componentes React (funções de módulo, onde não dá para
 * usar o hook useLocale): lê o idioma guardado no browser. Só no cliente.
 * Usa o dicionário desse idioma se já tiver sido carregado (o LocaleProvider
 * carrega-o logo que a página abre); se não, devolve o português.
 */
export function tAtual(chave: string, params?: ParametrosT): string {
  let idioma: Idioma = 'pt'
  try {
    const guardado = typeof window !== 'undefined' ? window.localStorage.getItem(CHAVE_IDIOMA) : null
    if (guardado === 'en' || guardado === 'es') idioma = guardado
  } catch {
    // localStorage indisponível: português
  }
  return interpolar(textoDe(chave, idioma, dicionarioEn, dicionarioEs) ?? chave, params)
}

const LocaleContext = createContext<LocaleContextType>({
  idioma: 'pt',
  setIdioma: () => {},
  t: (chave, params) => interpolar(chave, params),
  locale: LOCALES.pt,
  tt: (textoPt) => textoPt,
})

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdiomaState] = useState<Idioma>('pt')
  // Dicionários já carregados (começam com o que estiver em cache no módulo).
  const [dicEn, setDicEn] = useState<Dicionario | null>(dicionarioEn)
  const [dicEs, setDicEs] = useState<Dicionario | null>(dicionarioEs)

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(CHAVE_IDIOMA)
      if (guardado === 'pt' || guardado === 'en' || guardado === 'es') {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- só no cliente, depois da hidratação
        setIdiomaState(guardado)
      }
    } catch {
      // localStorage indisponível (modo privado, cookies bloqueados): fica em português
    }
  }, [])

  // Descarrega o dicionário do idioma escolhido (inglês/espanhol) quando for preciso.
  useEffect(() => {
    if (idioma === 'pt') return
    let cancelado = false
    carregarDicionario(idioma).then(
      (dicionario) => {
        if (cancelado) return
        if (idioma === 'en') setDicEn(dicionario)
        else setDicEs(dicionario)
      },
      () => {
        // Sem rede: fica em português até haver ligação.
      }
    )
    return () => {
      cancelado = true
    }
  }, [idioma])

  // Mantém <html lang> alinhado com o idioma ativo (acessibilidade, tradução automática, ortografia)
  useEffect(() => {
    document.documentElement.lang = idioma
  }, [idioma])

  const setIdioma = useCallback((novoIdioma: Idioma) => {
    setIdiomaState(novoIdioma)
    try {
      window.localStorage.setItem(CHAVE_IDIOMA, novoIdioma)
    } catch {
      // ignorar: a escolha vale só para esta sessão
    }
  }, [])

  const t = useCallback(
    (chave: string, params?: ParametrosT): string => {
      const texto = textoDe(chave, idioma, dicEn, dicEs)
      if (texto === undefined) {
        if (process.env.NODE_ENV !== 'production' && !chavesEmFalta.has(chave)) {
          chavesEmFalta.add(chave)
          console.warn(`[i18n] Chave de tradução em falta: "${chave}"`)
        }
        return chave
      }
      return interpolar(texto, params)
    },
    [idioma, dicEn, dicEs]
  )

  const ptParaEn = useMemo(() => (dicEn ? construirPtParaEn(dicEn) : null), [dicEn])

  const value = useMemo(
    () => ({
      idioma,
      setIdioma,
      t,
      locale: LOCALES[idioma],
      tt: (textoPt: string) => (idioma === 'en' ? ptParaEn?.get(textoPt) ?? textoPt : textoPt),
    }),
    [idioma, setIdioma, t, ptParaEn]
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  return useContext(LocaleContext)
}
