'use client'
import { createContext, useContext, useEffect, useState, ReactNode } from 'react'

type Theme = 'light' | 'dark' | 'system'
interface Ctx { theme: Theme; setTheme: (t: Theme) => void; isDark: boolean }
const ThemeContext = createContext<Ctx | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system')
  const [isDark, setIsDark] = useState(true)
  useEffect(() => {
    const stored = (localStorage.getItem('evalforge-theme') as Theme) || 'system'
    setThemeState(stored)
  }, [])
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const resolve = () => (theme === 'system' ? mq.matches : theme === 'dark')
    const apply = () => {
      const dark = resolve()
      setIsDark(dark)
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    const handler = () => apply()
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [theme])
  const setTheme = (t: Theme) => {
    setThemeState(t)
    localStorage.setItem('evalforge-theme', t)
  }
  return <ThemeContext.Provider value={{ theme, setTheme, isDark }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

export function ThemeToggle() {
  const { isDark, setTheme, theme } = useTheme()
  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="px-2 py-1 text-sm rounded-md border border-border hover:bg-surface-2"
      aria-label="Toggle theme"
    >
      {isDark ? 'Light' : 'Dark'}
    </button>
  )
}