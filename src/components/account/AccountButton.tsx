'use client'

import { useCallback, useEffect, useState } from 'react'
import AccountPanel, { type Member } from './AccountPanel'

export type AccountState = 'loading' | 'out' | 'in' | 'unavailable'

export default function AccountButton() {
  const [open, setOpen] = useState(false)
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

  const onSignedIn = useCallback(
    (m: Member) => {
      setMember(m)
      setState('in')
      refresh()
    },
    [refresh],
  )
  const onSignedOut = useCallback(() => {
    setMember(null)
    setState('out')
  }, [])
  const close = useCallback(() => setOpen(false), [])

  const toggle = () => {
    if (!open) refresh()
    setOpen(!open)
  }

  return (
    <>
      <button className="nav__icon account-btn" aria-label="Account" aria-haspopup="dialog" onClick={toggle}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <circle cx="8" cy="5.2" r="2.7" />
          <path d="M2.6 14c.5-2.6 2.6-4.1 5.4-4.1s4.9 1.5 5.4 4.1" />
        </svg>
        {state === 'in' && <span className="account-btn__dot" aria-hidden="true" />}
      </button>
      <AccountPanel
        isOpen={open}
        close={close}
        state={state}
        member={member}
        onSignedIn={onSignedIn}
        onSignedOut={onSignedOut}
      />
    </>
  )
}
