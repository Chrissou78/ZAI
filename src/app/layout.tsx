import type { Metadata } from 'next'
import { Montserrat } from 'next/font/google'
import BagProvider from '@/components/bag/BagProvider'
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
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" data-type="default" className={montserrat.variable}>
      <body>
        <BagProvider>{children}</BagProvider>
      </body>
    </html>
  )
}
