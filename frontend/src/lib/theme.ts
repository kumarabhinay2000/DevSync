export type Theme = 'light' | 'dark'

const key = 'devsync-theme'

export function getTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  try {
    localStorage.setItem(key, theme)
  } catch {
    // Theme remains usable when storage is unavailable.
  }
  window.dispatchEvent(new CustomEvent<Theme>('devsync-theme-change', { detail: theme }))
}
