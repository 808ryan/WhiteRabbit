import { useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { setTheme } from '@tauri-apps/api/app'
import { isTauriRuntime } from './runtime'

const themeKey = 'whiterabbit.theme'
type Theme = 'light' | 'dark'

export function readTheme(): Theme {
  try {
    return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function useTheme() {
  const [theme, setAppearance] = useState(readTheme)
  const [clockTurns, setClockTurns] = useState(0)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    if (isTauriRuntime() && !document.documentElement.classList.contains('quick-add-document')) {
      void setTheme(theme).catch(error => console.warn('Could not update the window appearance', error))
    }
  }, [theme])

  // Quick Entry runs in a separate webview with the same local storage.
  useLayoutEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) setAppearance(readTheme())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function toggleTheme(spinClock = false) {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const change = () => {
      const next = theme === 'light' ? 'dark' : 'light'
      setAppearance(next)
      try {
        localStorage.setItem(themeKey, next)
      } catch {
        // Keep the switch usable even when this webview cannot persist preferences.
      }
      if (spinClock && !reduceMotion) setClockTurns(turns => turns + 1)
    }

    if (!reduceMotion && document.startViewTransition) {
      document.startViewTransition(() => flushSync(change))
    } else {
      change()
    }
  }

  return {
    darkMode: theme === 'dark',
    clockTurns,
    toggleTheme,
    rabbitButton: {
      'aria-label': 'WhiteRabbit dark mode',
      'aria-pressed': theme === 'dark',
      title: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
      onClick: () => toggleTheme(true),
    },
  }
}
