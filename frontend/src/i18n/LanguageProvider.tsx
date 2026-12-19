import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { LanguageContext, type Lang } from './language-context'

const STORAGE_KEY = 'accountNameLanguage'

function storedLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'ka' ? 'ka' : 'en'
  } catch {
    return 'en'
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(storedLang)

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // not saved; the choice still works until the page is reloaded
    }
  }, [])

  const value = useMemo(
    () => ({
      lang,
      setLang,
      name: (nameEn: string, nameKa: string) => (lang === 'ka' ? nameKa : nameEn),
      otherName: (nameEn: string, nameKa: string) => (lang === 'ka' ? nameEn : nameKa),
    }),
    [lang, setLang],
  )
  return <LanguageContext value={value}>{children}</LanguageContext>
}
