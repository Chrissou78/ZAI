'use client'

import { useCallback, useState } from 'react'
import AccountPanel from './AccountPanel'
import { useAccount } from './AccountProvider'

export default function AccountButton() {
  const [open, setOpen] = useState(false)
  const { state, member, signedIn, signedOut } = useAccount()
  const close = useCallback(() => setOpen(false), [])

  return (
    <>
      <button className="nav__icon account-btn" aria-label="Account" aria-haspopup="dialog" onClick={() => setOpen(!open)}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <circle cx="8" cy="5.2" r="2.7" />
          <path d="M2.6 14c.5-2.6 2.6-4.1 5.4-4.1s4.9 1.5 5.4 4.1" />
        </svg>
        {state === 'in' && <span className="account-btn__dot" aria-hidden="true" />}
      </button>
      <AccountPanel isOpen={open} close={close} state={state} member={member} onSignedIn={signedIn} onSignedOut={signedOut} />
    </>
  )
}
