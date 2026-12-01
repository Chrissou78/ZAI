'use client'

import { useReveal } from './useReveal'

/** Mounts the scroll-reveal loop on a server-rendered page. */
export default function Reveal() {
  useReveal()
  return null
}
