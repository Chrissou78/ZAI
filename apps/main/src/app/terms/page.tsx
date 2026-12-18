import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import LegalPage from '@/components/legal/LegalPage'
import { readLegal } from '@/lib/legal'

export const metadata: Metadata = { title: 'Terms and conditions — zai' }

export default async function TermsPage() {
  const blocks = await readLegal('terms')
  if (!blocks) notFound()
  return <LegalPage title="Terms and conditions" blocks={blocks} />
}
