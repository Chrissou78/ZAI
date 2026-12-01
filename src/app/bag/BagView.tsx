'use client'

import { BagCheckout, BagEmpty, BagList } from '@/components/bag/BagLines'
import { useBag } from '@/components/bag/BagProvider'

export default function BagView() {
  const { lines } = useBag()
  if (!lines.length) return <BagEmpty />
  return (
    <div className="page-bag__grid">
      <BagList />
      <div className="page-bag__sum">
        <BagCheckout />
      </div>
    </div>
  )
}
