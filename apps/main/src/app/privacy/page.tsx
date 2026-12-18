import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import LegalPage from '@/components/legal/LegalPage'
import { readLegal } from '@/lib/legal'

export const metadata: Metadata = { title: 'Privacy policy — zai' }

export default async function PrivacyPage() {
  const blocks = await readLegal('privacy')
  if (!blocks) notFound()
  return <LegalPage title="Privacy policy" blocks={blocks} />
}
