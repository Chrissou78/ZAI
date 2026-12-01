'use client'

import { useState } from 'react'

/** The footer's newsletter sign-up (local only for now: see the phase-1 follow-ups). */
export default function Newsletter() {
  const [done, setDone] = useState(false)
  return done ? (
    <p role="status" style={{ margin: 0, fontSize: 'var(--step-0)' }}>Thank you — you are on the list.</p>
  ) : (
    <form
      className="footer__form"
      onSubmit={(e) => {
        e.preventDefault()
        setDone(true)
      }}
    >
      <input type="email" placeholder="your@address" required />
      <button className="btn btn--accent" type="submit">Subscribe →</button>
    </form>
  )
}
