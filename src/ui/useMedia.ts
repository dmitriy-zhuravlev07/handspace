import { useSyncExternalStore } from 'react'

/** Phones and tablets: the interface switches to a top bar and a bottom sheet. Keep in sync with styles.css. */
export const PHONE_QUERY = '(max-width: 900px)'

/** Live result of a CSS media query. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
