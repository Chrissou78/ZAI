export type NavId = 'home' | 'ski' | 'events' | 'about' | 'story' | 'experience'

/** Which nav link is active for a path. */
export function currentFor(pathname: string): NavId | null {
  if (pathname === '/') return 'home'
  if (pathname.startsWith('/collection')) return 'ski'
  if (pathname.startsWith('/events')) return 'events'
  if (pathname.startsWith('/about')) return 'about'
  if (pathname.startsWith('/journal')) return 'story'
  if (pathname.startsWith('/experience')) return 'experience'
  return null
}