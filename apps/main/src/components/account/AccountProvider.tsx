'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export type AccountState = 'loading' | 'out' | 'in' | 'unavailable'
export type Member = { name: string; email: string; points: number | null; tier: string | null }

interface AccountContextValue {
  state: AccountState
  member: Member | null
  /** Called after the club accepted a sign-in: shows the member at once, then loads the full profile. */
  signedIn: (m: Member) => void
  signedOut: () => void
  /** The account panel (sign in / create account), opened from the header icon or from an event window. */
  panelOpen: boolean
  openPanel: () => void
  closePanel: () => void
}

const AccountContext = createContext<AccountContextValue | null>(null)

export function useAccount(): AccountContextValue {
  const ctx = useContext(AccountContext)
  if (!ctx) throw new Error('useAccount must be used inside <AccountProvider>')
  return ctx
}

export default function AccountProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AccountState>('loading')
  const [member, setMember] = useState<Member | null>(null)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/member/me', { cache: 'no-store' })
      if (res.ok) {
        setMember(await res.json())
        setState('in')
      } else if (res.status === 401) {
        setMember(null)
        setState('out')
      } else {
        setState('unavailable')
      }
    } catch {
      setState('unavailable')
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const signedIn = useCallback(
    (m: Member) => {
      setMember(m)
      setState('in')
      refresh()
    },
    [refresh],
  )
  const signedOut = useCallback(() => {
    setMember(null)
    setState('out')
  }, [])

  const [panelOpen, setPanelOpen] = useState(false)
  const openPanel = useCallback(() => setPanelOpen(true), [])
  const closePanel = useCallback(() => setPanelOpen(false), [])

  const value = useMemo(
    () => ({ state, member, signedIn, signedOut, panelOpen, openPanel, closePanel }),
    [state, member, signedIn, signedOut, panelOpen, openPanel, closePanel],
  )
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}
