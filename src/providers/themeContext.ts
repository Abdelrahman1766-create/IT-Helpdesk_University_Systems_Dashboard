import { createContext } from 'react'
import type { useTheme } from '../hooks/useTheme'

export type ThemeStore = ReturnType<typeof useTheme>

export const ThemeContext = createContext<ThemeStore | null>(null)
