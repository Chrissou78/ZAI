import type { Metadata } from 'next'
import { connection } from 'next/server'
import CheckoutView from './CheckoutView'
import './checkout.css'

export const metadata: Metadata = { title: 'Checkout — zai', robots: { index: false } }

export default async function CheckoutPage() {
  // Same variable as the club (one Stripe setup for both sites). Read per
  // request here, so on the main site it is a runtime value, not a build one.
  await connection()
  return (
    <main className="page-co">
      <div className="container">
        <div className="page-co__head">
          <span className="eyebrow">zai</span>
          <h1 className="display page-co__title">Checkout</h1>
        </div>
        <CheckoutView publishableKey={process.env.VITE_STRIPE_PUBLIC_KEY ?? ''} />
      </div>
    </main>
  )
}
