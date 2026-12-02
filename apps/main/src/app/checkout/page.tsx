import type { Metadata } from 'next'
import { connection } from 'next/server'
import CheckoutView from './CheckoutView'
import './checkout.css'

export const metadata: Metadata = { title: 'Checkout — zai', robots: { index: false } }

export default async function CheckoutPage() {
  await connection() // the publishable key is read per request, not baked in at build
  return (
    <main className="page-co">
      <div className="container">
        <div className="page-co__head">
          <span className="eyebrow">zai</span>
          <h1 className="display page-co__title">Checkout</h1>
        </div>
        <CheckoutView publishableKey={process.env.STRIPE_PUBLISHABLE_KEY ?? ''} />
      </div>
    </main>
  )
}
