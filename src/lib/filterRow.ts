import { createContext } from 'react'

/** On a phone a page with a filters' row offers a place in it for the area's menu; the shell, which draws that menu, provides the setter */
export const AreaMenuSlot = createContext<(slot: HTMLElement | null) => void>(() => {})
