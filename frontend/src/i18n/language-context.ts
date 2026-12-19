import { createContext, useContext } from 'react'

/** Which name of an account to show first. The rest of the UI stays in English. */
export type Lang = 'en' | 'ka'

export type LanguageValue = {
  lang: Lang
  setLang: (lang: Lang) => void
  /** The account name in the chosen language. */
  name: (nameEn: string, nameKa: string) => string
  /** The account name in the other language, shown smaller next to it. */
  otherName: (nameEn: string, nameKa: string) => string
}

export const LanguageContext = createContext<LanguageValue | null>(null)

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext)
  if (!value) throw new Error('useLanguage must be used inside <LanguageProvider>')
  return value
}
