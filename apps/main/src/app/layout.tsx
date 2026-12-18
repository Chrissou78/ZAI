import type { Metadata } from 'next'
import { Montserrat } from 'next/font/google'
import AccountProvider from '@/components/account/AccountProvider'
import BagProvider from '@/components/bag/BagProvider'
import Footer from '@/components/site/Footer'
import Nav from '@/components/site/Nav'
import './globals.css'

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-montserrat',
  display: 'swap',
})

export const metadata: Metadata = {
  title: "zai — the world's finest ski",
  robots: { index: false, follow: false }, // temporary domain
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" data-type="default" className={montserrat.variable}>
      <body>
        <BagProvider>
          <AccountProvider>
            <Nav />
            {children}
            <Footer />
          </AccountProvider>
        </BagProvider>
      </body>
    </html>
  )
}
