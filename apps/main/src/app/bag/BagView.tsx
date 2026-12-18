'use client'

import { BagCheckout, BagEmpty, BagList } from '@/components/bag/BagLines'
import { useBag, useRefreshLines } from '@/components/bag/BagProvider'

export default function BagView() {
  const { lines, ready } = useBag()
  useRefreshLines(ready)
  if (!ready) return null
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
