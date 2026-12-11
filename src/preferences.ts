import { createContext, useContext, useLayoutEffect, useState } from 'react'
import { colorLabel, translate, type Language, type Message } from './messages'

function read(key: string) {
  try {
    return localStorage.getItem('paint-mixer:' + key)
  } catch {
    return null
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem('paint-mixer:' + key, value)
  } catch {
    /* Keep session settings in memory. */
  }
}
function language() {
  const saved = read('language')
  if (saved === 'ko' || saved === 'ja' || saved === 'en') return saved
  const lang = navigator.language.toLowerCase().split('-')[0]
  return lang === 'ko' || lang === 'ja' ? lang : 'en'
}
export const Locale = createContext<Language>('en')
export function useMessages() {
  const lang = useContext(Locale)
  return {
    t: (key: Message, n?: string) => translate(lang, key, n),
    labelFor: (name: { en: string; ko: string }) => colorLabel(lang, name),
  }
}
export function usePreferences() {
  const [lang, setLang] = useState<Language>(language)
  const [dark, setDark] = useState(() => read('theme') === 'dark')
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(document.documentElement).backgroundColor)
  }, [dark, lang])
  return {
    lang,
    dark,
    chooseLanguage: (value: Language) => {
      setLang(value)
      save('language', value)
    },
    toggleTheme: () => {
      setDark(!dark)
      save('theme', dark ? 'light' : 'dark')
    },
  }
}
