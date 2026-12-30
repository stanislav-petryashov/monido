import { createContext, useContext, useEffect } from 'react'

/** Replaces the title row's text while a screen is open; the shell provides it */
export const PageTitle = createContext<(title: string | null) => void>(() => {})

/** The page's title from its own data ("Close June"); null leaves the route's */
export function usePageTitle(title: string | null) {
  const set = useContext(PageTitle)
  useEffect(() => { set(title); return () => set(null) }, [set, title])
}
